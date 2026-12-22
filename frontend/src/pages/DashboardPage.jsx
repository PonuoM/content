import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApi } from '../hooks/useApi'
import { useCompany } from '../contexts/CompanyContext'
import LineChart from '../components/ui/LineChart'
import { timeAgo, IdChip } from '../lib/yt'

const fmtB = n => `฿${new Intl.NumberFormat('th-TH', { maximumFractionDigits: 0 }).format(Math.round(n || 0))}`
const fmtN = n => new Intl.NumberFormat('th-TH').format(n || 0)
const f = v => parseFloat(v) || 0
const MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']
const TIER_TEXT = { S: 'ROAS 5 เท่าขึ้นไป', A: 'ROAS 3–5 เท่า', B: 'ROAS 2–3 เท่า', C: 'ROAS 1–2 เท่า', D: 'ROAS ต่ำกว่า 1 เท่า' }
const STATUS = { available: 'ว่าง', testing: 'กำลังทดสอบ', completed: 'ทดสอบเสร็จ' }
const thumbOf = item => item.thumbnail_path ? `/uploads/${item.thumbnail_path}` : null

function Thumb({ item, w = 88 }) {
  const [err, setErr] = useState(false)
  const src = thumbOf(item)
  return (
    <div className="dash-thumb" style={{ width: w }}>
      {src && !err ? <img src={src} alt="" loading="lazy" onError={() => setErr(true)} /> : <span>{item.work_type === 'video' ? 'วิดีโอ' : item.work_type === 'image' ? 'ภาพ' : 'ไฟล์'}</span>}
    </div>
  )
}

export default function DashboardPage() {
  const api = useApi()
  const navigate = useNavigate()
  const { loading: companyLoading } = useCompany()
  const now = new Date()
  const [data, setData] = useState(null)
  const [daily, setDaily] = useState(null)
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [year, setYear] = useState(now.getFullYear())
  const [metric, setMetric] = useState('uploads')
  const [rankTab, setRankTab] = useState('revenue')
  const [tierOpen, setTierOpen] = useState(false)

  useEffect(() => {
    if (companyLoading) return
    api.get('/reports/dashboard.php').then(d => setData(d.data)).catch(() => setData({}))
  }, [companyLoading])

  useEffect(() => {
    if (companyLoading) return
    setDaily(null)
    api.get(`/reports/daily-stats.php?months=${month}&year=${year}`).then(d => setDaily(d.data)).catch(() => setDaily({ days: [] }))
  }, [month, year, companyLoading])

  const days = daily?.days || []
  const totals = useMemo(() => ({
    uploads: days.reduce((s, d) => s + (d.uploads || 0), 0),
    tests: days.reduce((s, d) => s + (d.tests || 0), 0),
  }), [days])
  const points = days.map(d => ({ label: String(d.day), sub: `${d.day} ${MONTHS[month - 1]} ${year + 543}`, value: d[metric] || 0 }))

  const stats = data?.stats || {}
  const rankings = {
    revenue: { label: 'ยอดขายสูงสุด', items: data?.top_revenue || [], key: 'total_revenue' },
    profit: { label: 'กำไรสูงสุด', items: data?.top_profit || [], key: 'profit' },
    spend: { label: 'ใช้ค่า Ads มากสุด', items: data?.top_spend || [], key: 'total_spend' },
  }
  const rank = rankings[rankTab]
  const tiers = data?.tier_list || []
  const tierCounts = ['S', 'A', 'B', 'C', 'D'].map(t => ({ t, n: tiers.filter(x => x.tier === t).length }))
  const isFuture = (m, y) => y > now.getFullYear() || (y === now.getFullYear() && m > now.getMonth() + 1)
  const monthLabel = `${MONTHS[month - 1]} ${year + 543}`

  return (
    <div className="dash">
      <div className="ins-head">
        <h1 className="page-header__title">แดชบอร์ดของทีม</h1>
      </div>

      {/* Library status — like the Studio channel summary strip */}
      <div className="dash-strip">
        {[
          ['ผลงานทั้งหมด', stats.total_contents, '/all-clips'],
          ['ว่าง (ยังไม่ถูกทดสอบ)', stats.available, '/all-clips'],
          ['กำลังทดสอบ', stats.active_tests, '/active-tests'],
          ['ทดสอบเสร็จแล้ว', stats.done_tests, '/results'],
        ].map(([label, v, to]) => (
          <button key={label} className="dash-strip__item" onClick={() => navigate(to)}>
            <span className="dash-strip__label">{label}</span>
            <span className="dash-strip__value">{data ? fmtN(v) : '–'}</span>
          </button>
        ))}
      </div>

      <div className="ins-overview">
        {/* Activity chart */}
        <div className="ins-card ins-main">
          <div className="dash-period">
            <div className="dash-period__title">กิจกรรมรายวัน · {monthLabel}</div>
            <div className="dash-period__nav">
              <button className="yt-icon-btn" aria-label="ปีก่อน" onClick={() => setYear(y => y - 1)}>«</button>
              <div className="dash-months">
                {MONTHS.map((m, i) => (
                  <button key={m} disabled={isFuture(i + 1, year)}
                    className={`dash-month${month === i + 1 ? ' is-on' : ''}`} onClick={() => setMonth(i + 1)}>{m}</button>
                ))}
              </div>
              <span className="dash-year">{year + 543}</span>
              <button className="yt-icon-btn" aria-label="ปีถัดไป" disabled={year >= now.getFullYear()} onClick={() => setYear(y => Math.min(now.getFullYear(), y + 1))}>»</button>
            </div>
          </div>
          <div className="ins-metrics" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
            {[['uploads', 'ผลงานที่อัปโหลด'], ['tests', 'ครั้งที่นำไปทดสอบ']].map(([k, label]) => (
              <button key={k} className={`ins-metric${metric === k ? ' is-on' : ''}`} onClick={() => setMetric(k)}>
                <span className="ins-metric__label">{label}</span>
                <span className="ins-metric__value">{daily ? fmtN(totals[k]) : '–'}</span>
              </button>
            ))}
          </div>
          <div className="ins-chart" style={{ opacity: daily ? 1 : .4 }}>
            {points.length > 0 && <LineChart points={points} format={v => `${fmtN(v)} ${metric === 'uploads' ? 'ชิ้น' : 'ครั้ง'}`} />}
          </div>
          <div className="ins-foot">
            <span className="ins-muted">แสดงรายวัน · กดที่เดือนด้านบนเพื่อเปลี่ยนช่วงเวลา</span>
            <button className="ins-pill" onClick={() => navigate('/reports')}>ดูรายงานเพิ่มเติม</button>
          </div>
        </div>

        {/* Rankings — like "Top content" */}
        <div className="ins-side">
          <div className="ins-card">
            <h2 className="dash-h">ผลงานยอดนิยม</h2>
            <div className="ins-muted">ตลอดเวลา · จากผลทดสอบทั้งหมด</div>
            <div className="dash-tabs">
              {Object.entries(rankings).map(([k, r]) => (
                <button key={k} className={`dash-tab${rankTab === k ? ' is-on' : ''}`} onClick={() => setRankTab(k)}>{r.label}</button>
              ))}
            </div>
            {!data ? <div className="ins-muted" style={{ padding: '12px 0' }}>กำลังโหลด...</div>
              : rank.items.length === 0 ? <div className="ins-muted" style={{ padding: '12px 0' }}>ยังไม่มีผลทดสอบ</div>
              : rank.items.map((item, i) => (
                <button key={item.id} className="dash-rank" onClick={() => navigate(`/watch/${item.id}`)}>
                  <span className="dash-rank__n">{i + 1}</span>
                  <Thumb item={item} w={72} />
                  <span className="dash-rank__text">
                    <span className="dash-rank__title"><IdChip id={item.id} /> {item.auto_name}</span>
                    <span className="ins-muted">{item.creator_name}</span>
                  </span>
                  <span className="dash-rank__val">{fmtB(item[rank.key])}</span>
                </button>
              ))}
          </div>
        </div>
      </div>

      {/* ROAS tiers */}
      <div className="ins-card" style={{ marginTop: 24, padding: 0 }}>
        <div className="dash-sec">
          <div>
            <h2 className="dash-h">ระดับผลงานตาม ROAS</h2>
            <div className="ins-muted">ผลงานที่มีผลทดสอบแล้ว {fmtN(tiers.length)} ชิ้น</div>
          </div>
          <div className="dash-tiers">
            {tierCounts.map(({ t, n }) => (
              <div key={t} className="dash-tier" title={TIER_TEXT[t]}>
                <span className="dash-tier__t">{t}</span>
                <span className="dash-tier__n">{fmtN(n)}</span>
              </div>
            ))}
          </div>
        </div>
        <table className="data-table">
          <thead>
            <tr><th>ผลงาน</th><th>ระดับ</th><th style={{ textAlign: 'right' }}>ROAS</th><th style={{ textAlign: 'right' }}>ค่า Ads</th><th style={{ textAlign: 'right' }}>ยอดขาย</th><th>สถานะ</th></tr>
          </thead>
          <tbody>
            {(tierOpen ? tiers : tiers.slice(0, 8)).map(item => (
              <tr key={item.id} className="dash-click" onClick={() => navigate(`/watch/${item.id}`)}>
                <td>
                  <div className="yt-who">
                    <Thumb item={item} w={96} />
                    <div style={{ minWidth: 0 }}>
                      <div className="yt-who__name dash-clamp"><IdChip id={item.id} /> {item.auto_name}</div>
                      <div className="yt-who__sub">{item.creator_name}</div>
                    </div>
                  </div>
                </td>
                <td><b>{item.tier}</b> <span className="ins-muted">{TIER_TEXT[item.tier]}</span></td>
                <td style={{ textAlign: 'right' }}>{f(item.roas).toFixed(2)}</td>
                <td style={{ textAlign: 'right' }}>{fmtB(item.total_spend)}</td>
                <td style={{ textAlign: 'right' }}>{fmtB(item.total_revenue)}</td>
                <td><span className={`yt-tag ${item.status === 'testing' ? 'yt-tag--warn' : item.status === 'available' ? 'yt-tag--on' : ''}`}>{STATUS[item.status] || item.status}</span></td>
              </tr>
            ))}
            {data && tiers.length === 0 && <tr><td colSpan={6} className="ins-muted" style={{ textAlign: 'center', padding: 32 }}>ยังไม่มีผลทดสอบ</td></tr>}
          </tbody>
        </table>
        {tiers.length > 8 && (
          <div className="ins-foot"><button className="ins-pill" onClick={() => setTierOpen(o => !o)}>{tierOpen ? 'แสดงน้อยลง' : `แสดงทั้งหมด ${fmtN(tiers.length)} รายการ`}</button></div>
        )}
      </div>

      {/* Latest uploads */}
      <div className="ins-card" style={{ marginTop: 24, padding: 0 }}>
        <div className="dash-sec">
          <h2 className="dash-h">อัปโหลดล่าสุด</h2>
          <button className="ins-pill" onClick={() => navigate('/all-clips')}>ดูผลงานทั้งหมด</button>
        </div>
        <table className="data-table">
          <thead><tr><th>ผลงาน</th><th>ประเภท</th><th>สถานะ</th><th>อัปโหลด</th></tr></thead>
          <tbody>
            {(data?.recent_uploads || []).map(item => (
              <tr key={item.id} className="dash-click" onClick={() => navigate(`/watch/${item.id}`)}>
                <td>
                  <div className="yt-who">
                    <Thumb item={item} w={96} />
                    <div style={{ minWidth: 0 }}>
                      <div className="yt-who__name dash-clamp"><IdChip id={item.id} /> {item.auto_name}</div>
                      <div className="yt-who__sub">{item.creator_name}</div>
                    </div>
                  </div>
                </td>
                <td>{item.content_type || '-'}</td>
                <td><span className={`yt-tag ${item.status === 'testing' ? 'yt-tag--warn' : item.status === 'available' ? 'yt-tag--on' : ''}`}>{STATUS[item.status] || item.status}</span></td>
                <td className="text-secondary" style={{ whiteSpace: 'nowrap' }}>{timeAgo(item.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
