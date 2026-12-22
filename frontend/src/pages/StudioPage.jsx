import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useApi } from '../hooks/useApi'
import { useAuth } from '../contexts/AuthContext'
import { useCompany } from '../contexts/CompanyContext'
import { compactNumber, timeAgo, STATUS_LABEL, WORK_TYPE_LABEL, IdChip } from '../lib/yt'

const VERDICT = {
  running: { text: 'กำลังทดสอบ', cls: 'is-run' },
  pending: { text: 'รอผล', cls: 'is-wait' },
  profit: { text: 'ทำกำไร', cls: 'is-up' },
  loss: { text: 'ไม่คุ้ม', cls: 'is-down' },
}
const baht = n => `฿${Number(n || 0).toLocaleString('th-TH', { maximumFractionDigits: 0 })}`
const thDate = d => d ? new Date(String(d).replace(' ', 'T')).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }) : '-'

const Icon = {
  views: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="6" y1="20" x2="6" y2="12"/><line x1="12" y1="20" x2="12" y2="6"/><line x1="18" y1="20" x2="18" y2="15"/><line x1="3" y1="20" x2="21" y2="20"/></svg>,
  test: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/></svg>,
  upload: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 16V4M6 10l6-6 6 6M4 20h16"/></svg>,
  grid: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>,
  prev: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>,
  next: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>,
}

function Delta({ now, before, money }) {
  const d = (now || 0) - (before || 0)
  if (!d) return <span className="studio-delta">—</span>
  return <span className={`studio-delta ${d > 0 ? 'is-up' : 'is-down'}`}>{d > 0 ? '▲' : '▼'} {money ? baht(Math.abs(d)) : Math.abs(d)}</span>
}

function Thumb({ item, w = 104 }) {
  const [err, setErr] = useState(false)
  return (
    <div className="studio-thumb" style={{ width: w }}>
      {item.thumbnail_url && !err
        ? <img src={item.thumbnail_url} alt="" loading="lazy" onError={() => setErr(true)} />
        : <span>{WORK_TYPE_LABEL[item.work_type] || ''}</span>}
    </div>
  )
}

export default function StudioPage() {
  const api = useApi()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { loading: companyLoading } = useCompany()
  const [stats, setStats] = useState(null)
  const [recent, setRecent] = useState([])
  const [top, setTop] = useState([])
  const [testIdx, setTestIdx] = useState(0)

  useEffect(() => {
    if (companyLoading || !user) return
    api.get('/content/studio.php').then(d => setStats(d.data)).catch(() => {})
    api.get(`/content/list.php?creator_id=${user.id}&limit=6`).then(d => setRecent(d.data?.items || [])).catch(() => {})
    api.get(`/content/list.php?creator_id=${user.id}&limit=5&sort=views`).then(d => setTop(d.data?.items || [])).catch(() => {})
  }, [companyLoading, user?.id])

  const latest = recent[0]
  const tests = stats?.tests || []
  const test = tests[testIdx]
  const untested = stats ? stats.totals.uploads - stats.totals.tested : 0
  const l = stats?.last28, p = stats?.prev28

  return (
    <div className="studio-page">

      <div className="studio-main">
        <div className="studio-main__head">
          <h1>หน้าแดชบอร์ดของฉัน</h1>
          <div className="studio-main__icons">
            <button className="studio-iconbtn" title="อัปโหลดผลงาน" onClick={() => navigate('/studio/content?upload=1')}>{Icon.upload}</button>
            <button className="studio-iconbtn" title="ผลงานทั้งหมดของฉัน" onClick={() => navigate('/studio/content')}>{Icon.grid}</button>
          </div>
        </div>

        <div className="studio-grid">
          {/* Column 1 */}
          <div className="studio-col">
            <section className="studio-card">
              <h2>ผลงานล่าสุด</h2>
              {!latest ? (
                <p className="studio-muted">{recent.length === 0 && stats ? 'ยังไม่มีผลงาน' : 'กำลังโหลด...'}</p>
              ) : (
                <>
                  <button className="studio-hero" onClick={() => navigate(`/watch/${latest.id}`)}>
                    {latest.thumbnail_url ? <img src={latest.thumbnail_url} alt="" /> : <div className="studio-hero__blank" />}
                    <span className="studio-hero__title"><IdChip id={latest.id} /> {latest.auto_name}</span>
                  </button>
                  <div className="studio-statrow">
                    <span title="ยอดเข้าชม">{Icon.views} {compactNumber(latest.view_count)}</span>
                    <span title="ถูกนำไปทดสอบ">{Icon.test} {latest.download_count || 0}</span>
                    <span className={`studio-status studio-status--${latest.status}`}>{STATUS_LABEL[latest.status]}</span>
                    <span className="studio-muted">{timeAgo(latest.created_at)}</span>
                  </div>
                  <div className="studio-card__actions">
                    <button className="studio__pill" onClick={() => navigate(`/watch/${latest.id}`)}>ดูผลงานและประวัติการทดสอบ</button>
                  </div>
                </>
              )}
            </section>

            <section className="studio-card">
              <h2>ผลงานที่เผยแพร่</h2>
              <div className="studio-list">
                {recent.slice(0, 5).map(item => (
                  <button key={item.id} className="studio-list__row" onClick={() => navigate(`/watch/${item.id}`)}>
                    <Thumb item={item} />
                    <div className="studio-list__text">
                      <div className="studio-list__title"><IdChip id={item.id} /> {item.auto_name}</div>
                      <div className="studio-statrow studio-statrow--sm">
                        <span>{Icon.views} {compactNumber(item.view_count)}</span>
                        <span>{Icon.test} {item.download_count || 0}</span>
                        <span className="studio-muted">{timeAgo(item.created_at)}</span>
                      </div>
                    </div>
                  </button>
                ))}
                {recent.length === 0 && <p className="studio-muted">ยังไม่มีผลงาน</p>}
              </div>
              <div className="studio-card__actions">
                <Link to="/studio/content" className="studio__pill">ไปที่ผลงานของฉัน</Link>
              </div>
            </section>
          </div>

          {/* Column 2 */}
          <div className="studio-col">
            <section className="studio-card">
              <div className="studio-card__head">
                <h2>การทดสอบล่าสุด</h2>
                {tests.length > 1 && (
                  <div className="studio-pager">
                    <button onClick={() => setTestIdx(i => Math.max(0, i - 1))} disabled={testIdx === 0} aria-label="ก่อนหน้า">{Icon.prev}</button>
                    <span>{testIdx + 1} / {tests.length}</span>
                    <button onClick={() => setTestIdx(i => Math.min(tests.length - 1, i + 1))} disabled={testIdx >= tests.length - 1} aria-label="ถัดไป">{Icon.next}</button>
                  </div>
                )}
              </div>
              {!stats ? <p className="studio-muted">กำลังโหลด...</p> : !test ? (
                <p className="studio-muted">ยังไม่มีใครนำผลงานของคุณไปทดสอบ</p>
              ) : (
                <div className="studio-test">
                  <div className="studio-test__top">
                    <span className={`studio-verdict ${VERDICT[test.verdict].cls}`}>{VERDICT[test.verdict].text}</span>
                    <span className="studio-muted">{thDate(test.start_date)} – {thDate(test.end_date)}</span>
                  </div>
                  <h3><IdChip id={test.content_id} /> {test.auto_name}</h3>
                  <p className="studio-muted">
                    {test.tester_name || 'ไม่ระบุ'} นำไปใช้ที่เพจ {test.page_name || '-'}{test.platform ? ` (${test.platform})` : ''}
                  </p>
                  {test.revenue !== null && (
                    <div className="studio-test__nums">
                      <div><span>ค่า Ads</span><b>{baht(test.ad_spend)}</b></div>
                      <div><span>ยอดขาย</span><b>{baht(test.revenue)}</b></div>
                      <div><span>ออเดอร์</span><b>{test.orders ?? 0}</b></div>
                      <div><span>ROAS</span><b>{test.roas ?? '-'}</b></div>
                    </div>
                  )}
                  <div className="studio-card__actions">
                    <button className="studio__pill" onClick={() => navigate(`/watch/${test.content_id}`)}>ดูผลงานนี้</button>
                  </div>
                </div>
              )}
            </section>

            <section className="studio-card">
              <h2>ข้อมูลวิเคราะห์ของฉัน</h2>
              <div className="studio-muted">ผลงานทั้งหมด</div>
              <div className="studio-big">{stats ? stats.totals.uploads.toLocaleString() : '–'}</div>
              {l && <div className="studio-muted"><span className="studio-green">+{l.uploads}</span> ใน 28 วันที่ผ่านมา</div>}
              {stats && (
                <div className="studio-split">
                  <div><span>วิดีโอ</span><b>{stats.totals.videos}</b></div>
                  <div><span>ภาพ</span><b>{stats.totals.images}</b></div>
                  <div><span>เอกสาร</span><b>{stats.totals.documents}</b></div>
                  <div><span>ยอดเข้าชม</span><b>{compactNumber(stats.totals.views)}</b></div>
                </div>
              )}
              <hr className="studio-hr" />
              <h3 className="studio-sub">สรุป</h3>
              <div className="studio-muted" style={{ marginBottom: 8 }}>28 วันที่ผ่านมา เทียบกับ 28 วันก่อนหน้า</div>
              {l && p && (
                <div className="studio-sum">
                  <div><span>อัปโหลด</span><b>{l.uploads}</b><Delta now={l.uploads} before={p.uploads} /></div>
                  <div><span>ถูกนำไปทดสอบ</span><b>{l.tests}</b><Delta now={l.tests} before={p.tests} /></div>
                  <div><span>มีผลแล้ว</span><b>{l.with_result}</b><Delta now={l.with_result} before={p.with_result} /></div>
                  <div><span>ทำกำไร</span><b>{l.profitable}</b><Delta now={l.profitable} before={p.profitable} /></div>
                  <div><span>ยอดขายจากผลงาน</span><b>{baht(l.revenue)}</b><Delta now={l.revenue} before={p.revenue} money /></div>
                </div>
              )}
            </section>
          </div>

          {/* Column 3 */}
          <div className="studio-col">
            {stats && untested > 0 && (
              <section className="studio-card">
                <h2>แนวทางสำหรับคุณ</h2>
                <h3 className="studio-sub">ผลงานที่ยังไม่ถูกทดสอบ</h3>
                <p className="studio-muted" style={{ margin: '6px 0 14px' }}>
                  มีผลงาน {untested} ชิ้นที่ยังไม่มีใครนำไปทดสอบ ลองแจ้งทีมการตลาด หรือปรับชื่อ/ภาพปกให้น่าสนใจขึ้น
                </p>
                <button className="studio__pill" onClick={() => navigate('/studio/content')}>ดูผลงานของฉัน</button>
              </section>
            )}

            <section className="studio-card">
              <h2>ผลงานยอดนิยม</h2>
              <div className="studio-muted" style={{ marginTop: -8, marginBottom: 12 }}>เรียงตามยอดเข้าชม</div>
              <div className="studio-list">
                {top.map((item, i) => (
                  <button key={item.id} className="studio-list__row" onClick={() => navigate(`/watch/${item.id}`)}>
                    <span className="studio-rank">{i + 1}</span>
                    <Thumb item={item} w={88} />
                    <div className="studio-list__text">
                      <div className="studio-list__title"><IdChip id={item.id} /> {item.auto_name}</div>
                      <div className="studio-statrow studio-statrow--sm">
                        <span>{Icon.views} {compactNumber(item.view_count)}</span>
                        <span>{Icon.test} {item.download_count || 0}</span>
                      </div>
                    </div>
                  </button>
                ))}
                {top.length === 0 && <p className="studio-muted">ยังไม่มีผลงาน</p>}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  )
}
