import { useState, useEffect, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import LineChart from '../components/ui/LineChart'
import { useApi } from '../hooks/useApi'
import { useCompany } from '../contexts/CompanyContext'
import { IdChip } from '../lib/yt'

const MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม']
const MONTHS_SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']

const ROLLING = [
  { key: 'd7', label: '7 วันที่ผ่านมา', q: 'days=7' },
  { key: 'd28', label: '28 วันที่ผ่านมา', q: 'days=28' },
  { key: 'd90', label: '90 วันที่ผ่านมา', q: 'days=90' },
  { key: 'd365', label: '365 วันที่ผ่านมา', q: 'days=365' },
]
function monthOptions() {
  const now = new Date()
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    return { key: 'm' + ym, label: `${MONTHS[d.getMonth()]} ${d.getFullYear() + 543}`, q: 'month=' + ym }
  })
}

const baht = v => '฿' + Number(v || 0).toLocaleString('th-TH', { maximumFractionDigits: 0 })
const num = v => Number(v || 0).toLocaleString('th-TH')
const parseDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
const shortDate = s => { const d = parseDate(s); return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}` }
const longDate = s => { const d = parseDate(s); return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear() + 543}` }

const METRICS = [
  { key: 'uploads', label: 'อัปโหลด', fmt: num, headline: (v, p) => `คุณอัปโหลดผลงาน ${num(v)} ชิ้นใน${p}` },
  { key: 'tests', label: 'ถูกนำไปทดสอบ', fmt: num, headline: (v, p) => `ผลงานของคุณถูกนำไปทดสอบ ${num(v)} ครั้งใน${p}` },
  { key: 'profitable', label: 'ทดสอบแล้วทำกำไร', fmt: num, headline: (v, p) => `ผลงานของคุณทำกำไร ${num(v)} ครั้งใน${p}` },
  { key: 'revenue', label: 'ยอดขายจากผลงาน', fmt: baht, headline: (v, p) => `ผลงานของคุณสร้างยอดขาย ${baht(v)} ใน${p}` },
]

function Delta({ cur, prev, money }) {
  const d = (cur || 0) - (prev || 0)
  if (!d) return <span className="ins-delta">เท่าเดิม</span>
  const pct = prev ? Math.round((Math.abs(d) / prev) * 100) : null
  return (
    <span className={`ins-delta ${d > 0 ? 'is-up' : 'is-down'}`}>
      <svg width="10" height="10" viewBox="0 0 10 10"><path d={d > 0 ? 'M5 1l4 6H1z' : 'M5 9L1 3h8z'} fill="currentColor" /></svg>
      {pct !== null ? `${pct}%` : (money ? baht(Math.abs(d)) : num(Math.abs(d)))}
    </span>
  )
}

function Thumb({ url, w = 120 }) {
  const [err, setErr] = useState(false)
  return <div className="ins-thumb" style={{ width: w }}>{url && !err && <img src={url} alt="" loading="lazy" onError={() => setErr(true)} />}</div>
}

const COLS = [
  { key: 'created_at', label: 'วันที่อัปโหลด', align: 'left' },
  { key: 'tests', label: 'ถูกนำไปทดสอบ', fmt: num },
  { key: 'with_result', label: 'มีผลแล้ว', fmt: num },
  { key: 'profitable', label: 'ทำกำไร', fmt: num },
  { key: 'ad_spend', label: 'ค่า Ads', fmt: baht },
  { key: 'revenue', label: 'ยอดขาย', fmt: baht },
  { key: 'roas', label: 'ROAS', fmt: v => v === null ? '—' : v.toFixed(2) },
]

export default function StudioInsightsPage() {
  const api = useApi()
  const navigate = useNavigate()
  const { loading: companyLoading } = useCompany()
  const months = useMemo(monthOptions, [])
  const [period, setPeriod] = useState(ROLLING[1])
  const [menuOpen, setMenuOpen] = useState(false)
  const [tab, setTab] = useState('overview')
  const [metric, setMetric] = useState('uploads')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sort, setSort] = useState({ key: 'revenue', dir: -1 })
  const menuRef = useRef(null)

  useEffect(() => {
    if (companyLoading) return
    let alive = true
    setLoading(true)
    api.get(`/content/studio-insights.php?${period.q}`)
      .then(d => alive && setData(d.data)).catch(() => {})
      .finally(() => alive && setLoading(false))
    return () => { alive = false }
  }, [period.key, companyLoading])

  useEffect(() => {
    const close = e => { if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const isRolling = period.key.startsWith('d')
  const periodText = isRolling ? ` ${period.label}` : `เดือน${period.label}`
  const m = METRICS.find(x => x.key === metric)

  const points = useMemo(() => (data?.series || []).map(s => ({
    label: shortDate(s.date),
    sub: data.bucket === 'week' ? `สัปดาห์ที่เริ่ม ${longDate(s.date)}` : longDate(s.date),
    value: s[metric],
  })), [data, metric])

  const rows = useMemo(() => {
    const list = [...(data?.contents || [])]
    list.sort((a, b) => {
      const av = a[sort.key] ?? -1, bv = b[sort.key] ?? -1
      return (av > bv ? 1 : av < bv ? -1 : 0) * sort.dir
    })
    return list
  }, [data, sort])

  const totals = useMemo(() => {
    const t = { tests: 0, with_result: 0, profitable: 0, ad_spend: 0, revenue: 0 }
    for (const r of data?.contents || []) for (const k in t) t[k] += Number(r[k] || 0)
    t.roas = t.ad_spend > 0 ? t.revenue / t.ad_spend : null
    return t
  }, [data])

  const top = (data?.contents || []).filter(c => c.tests > 0).slice(0, 5)
  const cur = data?.current, prev = data?.previous

  return (
    <div className="ins">
      <div className="ins-head">
        <h1>ข้อมูลวิเคราะห์ของช่อง</h1>
        <div className="ins-period" ref={menuRef}>
          <button className="ins-period__btn" onClick={() => setMenuOpen(o => !o)}>
            <span className="ins-period__range">{data ? `${longDate(data.from)} – ${longDate(data.to)}` : ' '}</span>
            <span className="ins-period__label">{period.label}</span>
            <svg className="ins-period__caret" width="20" height="20" viewBox="0 0 24 24"><path d="M7 10l5 5 5-5z" fill="currentColor" /></svg>
          </button>
          {menuOpen && (
            <div className="ins-period__menu">
              {ROLLING.map(o => (
                <button key={o.key} className={o.key === period.key ? 'is-on' : ''} onClick={() => { setPeriod(o); setMenuOpen(false) }}>{o.label}</button>
              ))}
              <div className="ins-period__sep" />
              {months.map(o => (
                <button key={o.key} className={o.key === period.key ? 'is-on' : ''} onClick={() => { setPeriod(o); setMenuOpen(false) }}>{o.label}</button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="ins-tabs" role="tablist">
        {[['overview', 'ภาพรวม'], ['content', 'เนื้อหา']].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'is-on' : ''} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>

      {tab === 'overview' ? (
        <div className="ins-overview">
          <section className="ins-card ins-main">
            <h2 className="ins-headline">{cur ? m.headline(cur[metric], periodText) : ' '}</h2>
            <div className="ins-metrics" role="tablist">
              {METRICS.map(x => (
                <button key={x.key} role="tab" aria-selected={metric === x.key} className={`ins-metric${metric === x.key ? ' is-on' : ''}`} onClick={() => setMetric(x.key)}>
                  <span className="ins-metric__label">{x.label}</span>
                  <span className="ins-metric__value">{cur ? x.fmt(cur[x.key]) : '–'}</span>
                  {cur && <Delta cur={cur[x.key]} prev={prev[x.key]} money={x.key === 'revenue'} />}
                </button>
              ))}
            </div>
            <div className={`ins-chart${loading ? ' is-loading' : ''}`}>
              {points.length > 0 && <LineChart points={points} format={(v) => m.fmt(v)} />}
            </div>
            <div className="ins-foot">
              <span className="ins-muted">เทียบกับช่วงเวลาเท่ากันก่อนหน้า · {data?.bucket === 'week' ? 'แสดงรายสัปดาห์' : 'แสดงรายวัน'}</span>
              <button className="ins-pill" onClick={() => setTab('content')}>ดูเพิ่มเติม</button>
            </div>
          </section>

          <div className="ins-side">
            <section className="ins-card">
              <h3>ตอนนี้</h3>
              <div className="ins-now">
                <span className="ins-live" />
                <span className="ins-now__big">{data ? data.active_tests.length : '–'}</span>
              </div>
              <div className="ins-muted">ผลงานที่กำลังถูกทดสอบ</div>
              {data && data.awaiting_results > 0 && (
                <div className="ins-muted" style={{ marginTop: 4 }}>รอกรอกผลอีก {data.awaiting_results} ครั้ง</div>
              )}
              {data && data.active_tests.length > 0 && (
                <div className="ins-list">
                  {data.active_tests.slice(0, 4).map(t => {
                    const left = Math.ceil((new Date(String(t.end_date).replace(' ', 'T')) - Date.now()) / 86400000)
                    return (
                      <button key={t.id} className="ins-list__row" onClick={() => navigate(`/watch/${t.content_id}`)}>
                        <span className="ins-list__title"><IdChip id={t.content_id} /> {t.auto_name}</span>
                        <span className="ins-list__meta">{t.page_name || '-'} · {left > 0 ? `เหลือ ${left} วัน` : 'ครบกำหนดแล้ว'}</span>
                      </button>
                    )
                  })}
                </div>
              )}
            </section>

            <section className="ins-card">
              <h3>ผลงานยอดนิยมในช่วงนี้</h3>
              <div className="ins-muted" style={{ marginBottom: 12 }}>เรียงตามยอดขาย ·{periodText}</div>
              {top.length === 0 ? <p className="ins-muted">ยังไม่มีผลงานที่ถูกทดสอบในช่วงนี้</p> : (
                <div className="ins-top">
                  {top.map(c => (
                    <button key={c.id} className="ins-top__row" onClick={() => navigate(`/watch/${c.id}`)}>
                      <Thumb url={c.thumbnail_url} w={64} />
                      <span className="ins-top__title"><IdChip id={c.id} /> {c.auto_name}</span>
                      <span className="ins-top__val">{baht(c.revenue)}</span>
                    </button>
                  ))}
                </div>
              )}
              <button className="ins-pill" style={{ marginTop: 12 }} onClick={() => setTab('content')}>ดูเพิ่มเติม</button>
            </section>
          </div>
        </div>
      ) : (
        <section className="ins-card ins-tablecard">
          <div className="ins-muted" style={{ marginBottom: 12 }}>
            ผลงานที่อัปโหลดหรือถูกนำไปทดสอบใน{periodText} · ตัวเลขนับเฉพาะการทดสอบที่เริ่มในช่วงนี้ · กดหัวคอลัมน์เพื่อเรียง
          </div>
          <div className="ins-tablewrap">
            <table className="ins-table">
              <thead>
                <tr>
                  <th className="ins-table__content">ผลงาน</th>
                  {COLS.map(c => (
                    <th key={c.key} className={`${c.align === 'left' ? 'is-left' : ''}${sort.key === c.key ? ' is-sorted' : ''}`}
                      onClick={() => setSort(s => ({ key: c.key, dir: s.key === c.key ? -s.dir : -1 }))}>
                      {sort.key === c.key && <span className="ins-sort">{sort.dir < 0 ? '↓' : '↑'}</span>}{c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="ins-table__total">
                  <td>รวม ({rows.length} ชิ้น)</td>
                  <td className="is-left"></td>
                  <td>{num(totals.tests)}</td>
                  <td>{num(totals.with_result)}</td>
                  <td>{num(totals.profitable)}</td>
                  <td>{baht(totals.ad_spend)}</td>
                  <td>{baht(totals.revenue)}</td>
                  <td>{totals.roas === null ? '—' : totals.roas.toFixed(2)}</td>
                </tr>
                {rows.map(r => (
                  <tr key={r.id} onClick={() => navigate(`/watch/${r.id}`)}>
                    <td className="ins-table__content">
                      <div className="ins-cell">
                        <Thumb url={r.thumbnail_url} w={120} />
                        <span><IdChip id={r.id} /> {r.auto_name}</span>
                      </div>
                    </td>
                    <td className="is-left ins-muted">{longDate(String(r.created_at).slice(0, 10))}</td>
                    {COLS.slice(1).map(c => <td key={c.key}>{c.fmt(r[c.key])}</td>)}
                  </tr>
                ))}
                {!loading && rows.length === 0 && (
                  <tr><td colSpan={8} className="ins-empty">ไม่มีผลงานในช่วงนี้</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}
