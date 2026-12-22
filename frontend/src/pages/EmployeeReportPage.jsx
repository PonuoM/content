import Select from '../components/ui/Select'
import { useState, useEffect, Fragment } from 'react'
import { useApi } from '../hooks/useApi'
import { useAuth } from '../contexts/AuthContext'
import Modal from '../components/ui/Modal'
import { Avatar } from '../lib/yt'
import toast from 'react-hot-toast'

const MONTHS_TH = [
  'มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน',
  'กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'
]

// แผนก (อิงจาก user.role)
const DEPARTMENTS = [
  { role: 'creator', label: 'กราฟฟิค', icon: '', color: 'var(--link)' },
  { role: 'tester',  label: 'การตลาด', icon: '', color: 'var(--good)' },
  { role: 'admin',   label: 'Admin',    icon: '', color: '#7c3aed' },
]

const formatNum = (n) => new Intl.NumberFormat('th-TH').format(n || 0)
const formatMoney = (n) => `฿${new Intl.NumberFormat('th-TH').format(Math.round(n || 0))}`

function ProgressBar({ actual, target }) {
  if (!target || target <= 0) {
    return <span className="text-sm text-secondary">ยังไม่ตั้งเป้า</span>
  }
  const pct = Math.min(100, Math.round((actual / target) * 100))
  const hit = actual >= target
  const color = hit ? 'var(--good)' : pct >= 70 ? 'var(--warn)' : 'var(--bad)'
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{ flex: 1, height: 10, background: 'var(--bg-secondary)', borderRadius: 5, overflow: 'hidden', minWidth: 100 }}>
        <div style={{ height: '100%', width: `${pct}%`, background: color, transition: 'width 0.3s' }} />
      </div>
      <span style={{ fontSize: '0.85rem', fontWeight: 600, color, minWidth: 64, textAlign: 'right' }}>
        {actual}/{target} {hit ? '✓' : ''}
      </span>
    </div>
  )
}

const MONTHS_SHORT_TH = ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.']

// Month picker: ‹ year › plus 12 month buttons — one click to any month, no dropdowns
function MonthPicker({ year, month, onChange }) {
  const now = new Date()
  const curY = now.getFullYear(), curM = now.getMonth() + 1
  const isFuture = (y, m) => y > curY || (y === curY && m > curM)
  const shift = (delta) => {
    const d = new Date(year, month - 1 + delta, 1)
    onChange(d.getFullYear(), d.getMonth() + 1)
  }
  const nextIsFuture = month === 12 ? isFuture(year + 1, 1) : isFuture(year, month + 1)
  const arrow = { width: 32, height: 32, borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg-primary)', cursor: 'pointer', fontSize: '1rem', lineHeight: 1 }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" style={arrow} title="เดือนก่อน" onClick={() => shift(-1)}>‹</button>
        <strong style={{ fontSize: '1.05rem', minWidth: 150, textAlign: 'center' }}>{MONTHS_TH[month - 1]} {year + 543}</strong>
        <button type="button" style={{ ...arrow, opacity: nextIsFuture ? 0.35 : 1 }}
          title="เดือนถัดไป" disabled={nextIsFuture} onClick={() => shift(1)}>›</button>
        {(year !== curY || month !== curM) && (
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => onChange(curY, curM)}>เดือนนี้</button>
        )}
        <span style={{ flex: 1 }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button type="button" style={arrow} title="ปีก่อน" onClick={() => onChange(year - 1, month)}>«</button>
          <span style={{ fontWeight: 600, minWidth: 48, textAlign: 'center' }}>{year + 543}</span>
          <button type="button" style={{ ...arrow, opacity: year >= curY ? 0.35 : 1 }} title="ปีถัดไป" disabled={year >= curY}
            onClick={() => onChange(year + 1, year + 1 === curY ? Math.min(month, curM) : month)}>»</button>
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(64px, 1fr))', gap: 6 }}>
        {MONTHS_SHORT_TH.map((label, i) => {
          const m = i + 1
          const active = m === month
          const future = isFuture(year, m)
          return (
            <button key={m} type="button" disabled={future} onClick={() => onChange(year, m)}
              className={`filter-chip${active ? ' active' : ''}`}
              style={{ justifyContent: 'center', opacity: future ? 0.35 : 1, cursor: future ? 'default' : 'pointer', fontWeight: active ? 700 : 500 }}>
              {label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

const VERDICT = {
  profit:   { label: 'กำไร',          icon: '', color: 'var(--good)', bg: 'var(--raised)' },
  loss:     { label: 'ไม่คุ้ม',        icon: '', color: 'var(--bad)', bg: 'var(--raised)' },
  pending:  { label: 'รอผล',          icon: '', color: 'var(--warn)', bg: 'var(--raised)' },
  untested: { label: 'ยังไม่ถูกทดสอบ', icon: '', color: 'var(--ink-2)', bg: 'var(--raised)' },
}
const TEST_STATUS = { active: 'กำลังทดสอบ', completed: 'จบแล้ว', stopped: 'หยุด' }
const fmtDate = (d) => d ? new Date(d.replace(' ', 'T')).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }) : '-'

function VerdictBadge({ verdict }) {
  const v = VERDICT[verdict] || VERDICT.untested
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 10px', borderRadius: 999, fontSize: '0.75rem', fontWeight: 700, color: v.color, background: v.bg, border: `1px solid ${v.color}33`, whiteSpace: 'nowrap' }}>
      {v.icon} {v.label}
    </span>
  )
}

function Thumb({ url, workType, size = '100%', height = 150 }) {
  const [err, setErr] = useState(false)
  const icon = workType === 'video' ? '▶' : workType === 'document' ? 'PDF' : 'IMG'
  return (
    <div style={{ width: size, height, background: 'var(--ink)', borderRadius: 10, overflow: 'hidden', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
      {url && !err
        ? <img src={url} alt="" loading="lazy" onError={() => setErr(true)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        : <span style={{ fontSize: height > 80 ? '2.2rem' : '1.4rem', opacity: 0.6 }}>{icon}</span>}
    </div>
  )
}

function ResultLine({ result }) {
  if (!result) return <span className="text-sm text-secondary">ยังไม่กรอกผล</span>
  return (
    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', fontSize: '0.78rem' }}>
      <span>Ads {formatMoney(result.ad_spend)}</span>
      <span>ยอดขาย <strong>{formatMoney(result.revenue)}</strong></span>
      <span>ออเดอร์ {formatNum(result.orders)}</span>
      <span>ทัก {formatNum(result.leads)}</span>
      {result.roas !== null && <span style={{ fontWeight: 700, color: result.roas > 1 ? 'var(--good)' : 'var(--bad)' }}>ROAS {result.roas}</span>}
    </div>
  )
}

function Funnel({ steps }) {
  return (
    <div style={{ display: 'flex', alignItems: 'stretch', gap: 6, flexWrap: 'wrap', marginBottom: 'var(--space-6)' }}>
      {steps.map((st, i) => (
        <div key={st.label} style={{ display: 'flex', alignItems: 'center', gap: 6, flex: '1 1 160px' }}>
          <div style={{ flex: 1, padding: '14px 16px', borderRadius: 12, background: st.bg, border: `1px solid ${st.color}33` }}>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>{st.icon} {st.label}</div>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: st.color, lineHeight: 1.2 }}>{formatNum(st.value)}</div>
            {st.sub && <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{st.sub}</div>}
          </div>
          {i < steps.length - 1 && <span style={{ color: 'var(--text-secondary)', fontSize: '1.2rem' }}>→</span>}
        </div>
      ))}
    </div>
  )
}

function ClipCard({ clip }) {
  const [open, setOpen] = useState(false)
  const v = VERDICT[clip.verdict] || VERDICT.untested
  return (
    <div style={{ background: 'var(--bg-primary)', border: '1px solid var(--border)', borderTop: `4px solid ${v.color}`, borderRadius: 14, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
      <div style={{ position: 'relative' }}>
        <Thumb url={clip.thumbnail_url} workType={clip.work_type} height={160} />
        <div style={{ position: 'absolute', top: 8, left: 8 }}><VerdictBadge verdict={clip.verdict} /></div>
        <span style={{ position: 'absolute', top: 8, right: 8, background: 'rgba(0,0,0,0.6)', color: '#fff', fontSize: '0.7rem', padding: '2px 8px', borderRadius: 999 }}>#{clip.id}</span>
      </div>
      <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
        <div style={{ fontWeight: 700, fontSize: '0.88rem', lineHeight: 1.35, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }} title={clip.auto_name}>
          {clip.auto_name}
        </div>
        <div className="text-sm text-secondary" style={{ fontSize: '0.75rem' }}>
          {fmtDate(clip.created_at)} • {clip.content_type || '-'}{clip.product_name ? ` • ${clip.product_name}` : ''}
        </div>
        {clip.tests.length === 0 ? (
          <div className="text-sm text-secondary" style={{ marginTop: 'auto' }}>ยังไม่มีใครนำไปทดสอบ</div>
        ) : (
          <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, fontSize: '0.78rem' }}>
              <div style={{ background: 'var(--bg-secondary)', borderRadius: 8, padding: '6px 8px' }}>
                <div className="text-secondary">ยอดขาย</div><strong style={{ color: 'var(--good)' }}>{formatMoney(clip.totals.revenue)}</strong>
              </div>
              <div style={{ background: 'var(--bg-secondary)', borderRadius: 8, padding: '6px 8px' }}>
                <div className="text-secondary">ค่า Ads</div><strong>{formatMoney(clip.totals.ad_spend)}</strong>
              </div>
            </div>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setOpen(o => !o)} style={{ justifyContent: 'space-between', display: 'flex', width: '100%' }}>
              <span>ทดสอบ {clip.tests.length} ครั้ง{clip.totals.roas !== null ? ` • ROAS ${clip.totals.roas}` : ''}</span>
              <span>{open ? '▲' : '▼'}</span>
            </button>
            {open && clip.tests.map(t => (
              <div key={t.id} style={{ borderLeft: '3px solid var(--border)', paddingLeft: 8, display: 'flex', flexDirection: 'column', gap: 3 }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 600 }}>{t.page_name || '-'} <span className="text-secondary" style={{ fontWeight: 400 }}>({t.platform || '-'})</span></div>
                <div className="text-secondary" style={{ fontSize: '0.72rem' }}>
                  {TEST_STATUS[t.status] || t.status} • {fmtDate(t.start_date)} – {fmtDate(t.end_date)} • โดย {t.tester_name || '-'}
                </div>
                <ResultLine result={t.result} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function ClipsSection({ clips }) {
  const [filter, setFilter] = useState('all')
  const counts = clips.reduce((a, c) => ({ ...a, [c.verdict]: (a[c.verdict] || 0) + 1 }), {})
  const tested = clips.filter(c => c.verdict !== 'untested').length
  const chips = [
    { key: 'all', label: `ทั้งหมด (${clips.length})` },
    { key: 'tested', label: `ถูกทดสอบ (${tested})` },
    ...['profit', 'loss', 'pending', 'untested'].map(k => ({ key: k, label: `${VERDICT[k].icon} ${VERDICT[k].label} (${counts[k] || 0})` })),
  ]
  const shown = clips.filter(c => filter === 'all' || (filter === 'tested' ? c.verdict !== 'untested' : c.verdict === filter))
  return (
    <div style={{ marginBottom: 'var(--space-6)' }}>
      <h3 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 600, marginBottom: 'var(--space-3)' }}>ผลงานที่อัปโหลดเดือนนี้ และผลการทดสอบ</h3>
      <div className="filter-bar" style={{ marginBottom: 'var(--space-4)' }}>
        {chips.map(c => (
          <button key={c.key} className={`filter-chip${filter === c.key ? ' active' : ''}`} onClick={() => setFilter(c.key)}>{c.label}</button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="text-sm text-secondary">ไม่มีผลงานในกลุ่มนี้</p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 'var(--space-4)' }}>
          {shown.map(c => <ClipCard key={c.id} clip={c} />)}
        </div>
      )}
    </div>
  )
}

function TestsRunSection({ tests }) {
  if (!tests?.length) return null
  return (
    <div style={{ marginBottom: 'var(--space-6)' }}>
      <h3 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 600, marginBottom: 'var(--space-3)' }}>งานที่นำไปทดสอบเดือนนี้ ({tests.length})</h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {tests.map(t => (
          <div key={t.id} style={{ display: 'flex', gap: 12, alignItems: 'center', padding: 10, background: 'var(--bg-primary)', border: '1px solid var(--border)', borderRadius: 12, flexWrap: 'wrap' }}>
            <Thumb url={t.content?.thumbnail_url} workType={t.content?.work_type} size={96} height={64} />
            <div style={{ flex: '1 1 260px', minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: '0.88rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={t.content?.auto_name}>
                #{t.content_id} {t.content?.auto_name || '-'}
              </div>
              <div className="text-secondary" style={{ fontSize: '0.75rem' }}>
                ผลงานของ {t.content?.creator_name || '-'} • {t.page_name || '-'} • {TEST_STATUS[t.status] || t.status} • {fmtDate(t.start_date)} – {fmtDate(t.end_date)}
              </div>
              <div style={{ marginTop: 4 }}><ResultLine result={t.result} /></div>
            </div>
            <VerdictBadge verdict={t.verdict} />
          </div>
        ))}
      </div>
    </div>
  )
}

// selfOnly: used inside Studio — always the signed-in user, no admin controls
export default function EmployeeReportPage({ selfOnly = false }) {
  const { user } = useAuth()
  const api = useApi()
  const isAdmin = user?.role === 'admin' && !selfOnly

  const today = new Date()
  const [year, setYear] = useState(today.getFullYear())
  const [month, setMonth] = useState(today.getMonth() + 1)
  const [selectedUserId, setSelectedUserId] = useState(isAdmin ? '' : (user?.id || ''))

  const [creators, setCreators] = useState([])
  const [overview, setOverview] = useState(null)  // when no user selected (admin)
  const [report, setReport] = useState(null)       // when user selected
  const [topics, setTopics] = useState([])

  // Admin: set-goal modal state
  const [showGoalModal, setShowGoalModal] = useState(false)
  const [goalForm, setGoalForm] = useState({ topic_id: '', target_image: 0, target_video: 0 })
  const [editingGoalId, setEditingGoalId] = useState(null)

  // Admin: manage topics modal
  const [showTopicModal, setShowTopicModal] = useState(false)
  const [newTopicName, setNewTopicName] = useState('')

  const fetchCreators = async () => {
    try {
      const d = await api.get('/master/creators.php')
      setCreators(d.data || [])
    } catch {}
  }

  const fetchTopics = async () => {
    try {
      const d = await api.get('/master/goal-topics.php')
      setTopics(d.data || [])
    } catch {}
  }

  const fetchReport = async () => {
    try {
      const params = new URLSearchParams({ year, month })
      if (selectedUserId) params.append('user_id', selectedUserId)
      const d = await api.get(`/reports/employee.php?${params}`)
      if (selectedUserId) {
        setReport(d.data)
        setOverview(null)
      } else {
        setOverview(d.data)
        setReport(null)
      }
    } catch {}
  }

  useEffect(() => {
    if (isAdmin) fetchCreators()
    fetchTopics()
  }, [])

  useEffect(() => {
    fetchReport()
  }, [year, month, selectedUserId])

  const openSetGoal = (existing = null) => {
    if (existing) {
      setEditingGoalId(existing.goal_id)
      setGoalForm({
        topic_id: existing.topic_id,
        target_image: existing.target_image,
        target_video: existing.target_video,
      })
    } else {
      setEditingGoalId(null)
      setGoalForm({ topic_id: topics[0]?.id || '', target_image: 0, target_video: 0 })
    }
    setShowGoalModal(true)
  }

  const handleSaveGoal = async () => {
    if (!selectedUserId) return toast.error('กรุณาเลือกพนักงาน')
    if (!goalForm.topic_id) return toast.error('กรุณาเลือกหัวข้อ')
    try {
      await api.post('/master/employee-goals.php', {
        user_id: Number(selectedUserId),
        topic_id: Number(goalForm.topic_id),
        year,
        month,
        target_image: Number(goalForm.target_image) || 0,
        target_video: Number(goalForm.target_video) || 0,
      })
      toast.success('บันทึกเป้าหมายสำเร็จ')
      setShowGoalModal(false)
      fetchReport()
    } catch (e) {
      toast.error(e.message || 'บันทึกไม่สำเร็จ')
    }
  }

  const handleDeleteGoal = async (goalId) => {
    if (!confirm('ลบเป้าหมายนี้?')) return
    try {
      await api.del('/master/employee-goals.php', { id: goalId })
      toast.success('ลบสำเร็จ')
      fetchReport()
    } catch (e) {
      toast.error(e.message || 'ลบไม่สำเร็จ')
    }
  }

  const handleAddTopic = async () => {
    const name = newTopicName.trim()
    if (!name) return
    try {
      await api.post('/master/goal-topics.php', { name })
      toast.success('เพิ่มหัวข้อสำเร็จ')
      setNewTopicName('')
      fetchTopics()
    } catch (e) {
      toast.error(e.message || 'เพิ่มไม่สำเร็จ')
    }
  }

  const handleDeleteTopic = async (id, name) => {
    if (!confirm(`ลบหัวข้อ "${name}" ?`)) return
    try {
      await api.del('/master/goal-topics.php', { id })
      toast.success('ลบหัวข้อสำเร็จ')
      fetchTopics()
      fetchReport()
    } catch (e) {
      toast.error(e.message || 'ลบไม่สำเร็จ')
    }
  }

  return (
    <>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <h1 className="page-header__title">{selfOnly ? 'ข้อมูลเชิงลึก' : 'รายงานพนักงาน'}</h1>
        {isAdmin && (
          <button className="btn btn--secondary" onClick={() => setShowTopicModal(true)}>
            จัดการหัวข้อเป้าหมาย
          </button>
        )}
      </div>

      {/* Filters */}
      <div style={{
        display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center',
        marginBottom: 'var(--space-6)', padding: 'var(--space-4)',
        background: 'var(--bg-secondary)', borderRadius: 12, border: '1px solid var(--border)'
      }}>
        <div style={{ flex: '2 1 420px' }}>
          <MonthPicker year={year} month={month} onChange={(y, m) => { setYear(y); setMonth(m) }} />
        </div>
        {isAdmin && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 200 }}>
            <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600 }}>พนักงาน</label>
            <Select className="form-input" value={selectedUserId} onChange={e => setSelectedUserId(e.target.value)}>
              <option value="">— ดูภาพรวมทุกคน —</option>
              {creators.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </div>
        )}
      </div>

      {/* Overview mode: all employees — แยกตามแผนก */}
      {overview && (
        <div>
          <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 600, marginBottom: 'var(--space-4)' }}>
            ภาพรวมพนักงาน — {MONTHS_TH[month-1]} {year + 543}
          </h2>
          {overview.employees.length === 0 ? (
            <p className="text-sm text-secondary">ยังไม่มีพนักงาน</p>
          ) : (() => {
            // จัดกลุ่มตามแผนก (role)
            // Most work this month first: uploads, then clips tested, then profitable; nobody-uploaded last
            const byWork = (a, b) =>
              (b.uploads.total - a.uploads.total) ||
              (b.performance.tested_count - a.performance.tested_count) ||
              (b.performance.profitable_count - a.performance.profitable_count) ||
              a.user.display_name.localeCompare(b.user.display_name, 'th')
            const grouped = DEPARTMENTS.map(dept => ({
              ...dept,
              members: overview.employees.filter(e => e.user.role === dept.role).sort(byWork)
            })).filter(d => d.members.length > 0)

            // คำนวณยอดรวมต่อแผนก
            const sumOf = (members, fn) => members.reduce((acc, m) => acc + fn(m), 0)

            return grouped.map(dept => {
              const totalUploadImg = sumOf(dept.members, m => m.uploads.image)
              const totalUploadVid = sumOf(dept.members, m => m.uploads.video)
              const totalTargetImg = sumOf(dept.members, m => m.targets.image)
              const totalTargetVid = sumOf(dept.members, m => m.targets.video)
              const totalTested = sumOf(dept.members, m => m.performance.tested_count)
              const totalProfit = sumOf(dept.members, m => m.performance.profitable_count)

              return (
                <div key={dept.role} style={{ marginBottom: 'var(--space-7)' }}>
                  {/* Department Header */}
                  <div style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    padding: '12px 16px', marginBottom: 8,
                    borderBottom: '1px solid var(--yt-line)', flexWrap: 'wrap', gap: 8
                  }}>
                    <h3 style={{ margin: 0, fontSize: '20px', fontWeight: 700, color: 'var(--ink)' }}>
                      {dept.icon} แผนก{dept.label} ({dept.members.length} คน)
                    </h3>
                    <div style={{ display: 'flex', gap: 16, fontSize: '0.85rem', color: 'var(--text-secondary)', flexWrap: 'wrap' }}>
                      <span>ภาพ <strong style={{ color: 'var(--text-primary)' }}>{formatNum(totalUploadImg)}</strong>{totalTargetImg > 0 && <span> / {formatNum(totalTargetImg)}</span>}</span>
                      <span>วิดีโอ <strong style={{ color: 'var(--text-primary)' }}>{formatNum(totalUploadVid)}</strong>{totalTargetVid > 0 && <span> / {formatNum(totalTargetVid)}</span>}</span>
                      <span>ทดสอบ <strong style={{ color: 'var(--text-primary)' }}>{formatNum(totalTested)}</strong></span>
                      <span>กำไร <strong style={{ color: 'var(--good)' }}>{formatNum(totalProfit)}</strong></span>
                    </div>
                  </div>

                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>พนักงาน</th>
                        <th style={{ textAlign: 'center' }}>ภาพ (จริง/เป้า)</th>
                        <th style={{ textAlign: 'center' }}>วิดีโอ (จริง/เป้า)</th>
                        <th style={{ textAlign: 'center' }}>หัวข้อเป้า</th>
                        <th style={{ textAlign: 'center' }}>ใช้ทดสอบ</th>
                        <th style={{ textAlign: 'center' }}>กำไร</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {dept.members.map((emp, idx) => {
                        const idle = emp.uploads.total === 0
                        const firstIdle = idle && (idx === 0 || dept.members[idx - 1].uploads.total > 0)
                        return (<Fragment key={emp.user.id}>
                        {firstIdle && idx > 0 && (
                          <tr><td colSpan={7} style={{ background: 'var(--bg-secondary)', fontSize: '0.75rem', color: 'var(--text-secondary)', padding: '6px 12px' }}>
                            ไม่มีผลงานในเดือนนี้ ({dept.members.length - idx} คน)
                          </td></tr>
                        )}
                        <tr
                          style={{ cursor: 'pointer', opacity: idle ? 0.5 : 1 }}
                          onClick={() => setSelectedUserId(String(emp.user.id))}
                        >
                          <td>
                            <span className="yt-who"><Avatar name={emp.user.display_name} src={emp.user.avatar} size={32} /><span className="yt-who__name">
                              {emp.user.display_name}</span>
                            </span>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <strong style={{ color: emp.targets.image > 0 && emp.uploads.image >= emp.targets.image ? 'var(--good)' : 'var(--text-primary)' }}>
                              {formatNum(emp.uploads.image)}
                            </strong>
                            <span className="text-secondary"> / {emp.targets.image > 0 ? formatNum(emp.targets.image) : '-'}</span>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <strong style={{ color: emp.targets.video > 0 && emp.uploads.video >= emp.targets.video ? 'var(--good)' : 'var(--text-primary)' }}>
                              {formatNum(emp.uploads.video)}
                            </strong>
                            <span className="text-secondary"> / {emp.targets.video > 0 ? formatNum(emp.targets.video) : '-'}</span>
                          </td>
                          <td style={{ textAlign: 'center' }}>{emp.topic_count}</td>
                          <td style={{ textAlign: 'center' }}>{formatNum(emp.performance.tested_count)}</td>
                          <td style={{ textAlign: 'center' }}>
                            <span className="text-success font-bold">{formatNum(emp.performance.profitable_count)}</span>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <button className="btn btn--secondary btn--sm">ดูรายละเอียด</button>
                          </td>
                        </tr>
                        </Fragment>)
                      })}
                    </tbody>
                  </table>
                </div>
              )
            })
          })()}
        </div>
      )}

      {/* Single employee mode */}
      {report && (
        <div>
          {/* Header card */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 'var(--space-5)' }}>
            <div>
              <h2 style={{ fontSize: '1.4rem', fontWeight: 700, marginBottom: 4 }}>
                {report.user.display_name}
              </h2>
              <p className="text-sm text-secondary">
                รายงาน {MONTHS_TH[month-1]} {year + 543} • อัพโหลดทั้งหมด {formatNum(report.uploads.total)} ชิ้น
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {isAdmin && (
                <button className="btn btn--primary" onClick={() => openSetGoal()}>
                  เพิ่มเป้าหมาย
                </button>
              )}
              {isAdmin && (
                <button className="btn btn--secondary" onClick={() => setSelectedUserId('')}>
                  ← กลับภาพรวม
                </button>
              )}
            </div>
          </div>

          {/* Stats cards */}
          <div className="stats-grid" style={{ marginBottom: 'var(--space-6)' }}>
            <div className="stat-card">
              <div className="stat-card__label">ภาพอัพโหลด</div>
              <div className="stat-card__value">{formatNum(report.uploads.image)}</div>
            </div>
            <div className="stat-card">
              <div className="stat-card__label">วิดีโออัพโหลด</div>
              <div className="stat-card__value">{formatNum(report.uploads.video)}</div>
            </div>
            <div className="stat-card">
              <div className="stat-card__label">ถูกนำไปทดสอบ</div>
              <div className="stat-card__value">{formatNum(report.performance.tested_count)}</div>
            </div>
            <div className="stat-card">
              <div className="stat-card__label">ทำกำไร (Rev{`>`}Ads)</div>
              <div className="stat-card__value" style={{ color: 'var(--good)' }}>
                {formatNum(report.performance.profitable_count)}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-card__label">ยอดขายรวม</div>
              <div className="stat-card__value text-success" style={{ fontSize: '1.25rem' }}>
                {formatMoney(report.performance.total_revenue)}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-card__label">ค่า Ads รวม</div>
              <div className="stat-card__value" style={{ fontSize: '1.25rem' }}>
                {formatMoney(report.performance.total_ad_spend)}
              </div>
            </div>
          </div>

          {/* Funnel: uploaded → tested → has result → profitable */}
          {report.uploads.total > 0 && (
            <>
              <h3 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 600, marginBottom: 'var(--space-3)' }}>จากที่อัปโหลด ไปถึงผลลัพธ์</h3>
              <Funnel steps={[
                { label: 'อัปโหลด', icon: '', value: report.uploads.total, color: 'var(--ink)', bg: 'var(--raised)' },
                { label: 'ถูกนำไปทดสอบ', icon: '', value: report.performance.tested_count, color: 'var(--ink)', bg: 'var(--raised)',
                  sub: `${Math.round(report.performance.tested_count / report.uploads.total * 100)}% ของที่อัปโหลด` },
                { label: 'มีผลแล้ว', icon: '', value: report.performance.with_result_count ?? 0, color: 'var(--warn)', bg: 'var(--raised)',
                  sub: report.performance.tested_count > 0 ? `รอผลอีก ${report.performance.tested_count - (report.performance.with_result_count ?? 0)} คลิป` : null },
                { label: 'ทำกำไร', icon: '', value: report.performance.profitable_count, color: 'var(--good)', bg: 'var(--raised)',
                  sub: (report.performance.with_result_count ?? 0) > 0 ? `${Math.round(report.performance.profitable_count / report.performance.with_result_count * 100)}% ของที่มีผล` : null },
              ]} />
            </>
          )}

          {report.clips && <ClipsSection clips={report.clips} />}
          <TestsRunSection tests={report.tests_run} />

          {/* Goals per topic */}
          <h3 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 600, marginBottom: 'var(--space-4)' }}>
            เป้าหมายตามหัวข้อ
          </h3>
          {report.goals.length === 0 ? (
            <div style={{
              padding: 'var(--space-6)', background: 'var(--bg-secondary)',
              borderRadius: 12, textAlign: 'center', border: '1px dashed var(--border)',
              marginBottom: 'var(--space-6)'
            }}>
              <p className="text-secondary" style={{ marginBottom: 8 }}>ยังไม่มีเป้าหมายในเดือนนี้</p>
              {isAdmin && (
                <button className="btn btn--primary btn--sm" onClick={() => openSetGoal()}>
                  ตั้งเป้าหมายแรก
                </button>
              )}
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 'var(--space-3)', marginBottom: 'var(--space-6)' }}>
              {report.goals.map(g => (
                <div key={g.goal_id} style={{
                  background: 'var(--bg-primary)', border: '1px solid var(--border)',
                  borderRadius: 12, padding: 'var(--space-4)'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
                    <h4 style={{ fontSize: '1rem', fontWeight: 700, margin: 0 }}>{g.topic_name}</h4>
                    {isAdmin && (
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button className="btn btn--ghost btn--sm" onClick={() => openSetGoal(g)}>แก้ไข</button>
                        <button className="btn btn--ghost btn--sm" onClick={() => handleDeleteGoal(g.goal_id)}>ลบ</button>
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
                    <div>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: 6 }}>ภาพ</div>
                      <ProgressBar actual={g.actual_image} target={g.target_image} />
                    </div>
                    <div>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: 6 }}>วิดีโอ</div>
                      <ProgressBar actual={g.actual_video} target={g.target_video} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Breakdown by content_type */}
          <h3 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 600, marginBottom: 'var(--space-4)' }}>
            แยกตามประเภทคอนเทนต์
          </h3>
          {report.by_type.length === 0 ? (
            <p className="text-sm text-secondary">เดือนนี้ยังไม่มีผลงาน</p>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>ประเภท</th>
                  <th style={{ textAlign: 'center' }}>ชนิด</th>
                  <th style={{ textAlign: 'right' }}>จำนวน</th>
                </tr>
              </thead>
              <tbody>
                {report.by_type.map((row, i) => (
                  <tr key={i}>
                    <td className="font-bold">{row.content_type || '-'}</td>
                    <td style={{ textAlign: 'center' }}>
                      {row.work_type === 'image' ? 'ภาพ' : row.work_type === 'video' ? 'วิดีโอ' : row.work_type}
                    </td>
                    <td style={{ textAlign: 'right' }}><strong>{formatNum(row.cnt)}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Goal Modal (admin only) */}
      <Modal
        isOpen={showGoalModal}
        onClose={() => setShowGoalModal(false)}
        title={editingGoalId ? 'แก้ไขเป้าหมาย' : 'เพิ่มเป้าหมาย'}
        footer={<>
          <button className="btn btn--primary" onClick={handleSaveGoal} disabled={api.loading}>
            {api.loading ? '...' : 'บันทึก'}
          </button>
          <button className="btn btn--secondary" onClick={() => setShowGoalModal(false)}>ยกเลิก</button>
        </>}
      >
        <p className="text-sm text-secondary" style={{ marginBottom: 12 }}>
          ตั้งเป้าสำหรับ <strong>{report?.user?.display_name}</strong> เดือน <strong>{MONTHS_TH[month-1]} {year + 543}</strong>
        </p>

        <div className="form-group">
          <label className="form-label">หัวข้อ *</label>
          <Select
            className="form-input"
            value={goalForm.topic_id}
            onChange={e => setGoalForm(p => ({ ...p, topic_id: e.target.value }))}
            disabled={!!editingGoalId}
          >
            <option value="">— เลือกหัวข้อ —</option>
            {topics.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </Select>
          {topics.length === 0 && (
            <p className="text-xs text-secondary" style={{ marginTop: 4 }}>
              ยังไม่มีหัวข้อ — กดปุ่ม "จัดการหัวข้อเป้าหมาย" เพื่อสร้างก่อน
            </p>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
          <div className="form-group">
            <label className="form-label">เป้าภาพ (ชิ้น)</label>
            <input
              type="number" min="0" className="form-input"
              value={goalForm.target_image}
              onChange={e => setGoalForm(p => ({ ...p, target_image: e.target.value }))}
            />
          </div>
          <div className="form-group">
            <label className="form-label">เป้าวิดีโอ (ชิ้น)</label>
            <input
              type="number" min="0" className="form-input"
              value={goalForm.target_video}
              onChange={e => setGoalForm(p => ({ ...p, target_video: e.target.value }))}
            />
          </div>
        </div>
      </Modal>

      {/* Topic Management Modal (admin only) */}
      <Modal
        isOpen={showTopicModal}
        onClose={() => setShowTopicModal(false)}
        title="จัดการหัวข้อเป้าหมาย"
        footer={<>
          <button className="btn btn--secondary" onClick={() => setShowTopicModal(false)}>ปิด</button>
        </>}
      >
        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          <input
            type="text" className="form-input" style={{ flex: 1 }}
            placeholder="เช่น แผนการอัพโหลดตามเป้า"
            value={newTopicName}
            onChange={e => setNewTopicName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleAddTopic()}
          />
          <button className="btn btn--primary" onClick={handleAddTopic} disabled={!newTopicName.trim() || api.loading}>
            เพิ่ม
          </button>
        </div>

        {topics.length === 0 ? (
          <p className="text-sm text-secondary">ยังไม่มีหัวข้อ</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {topics.map(t => (
              <div key={t.id} style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '8px 12px', background: 'var(--bg-secondary)', borderRadius: 8
              }}>
                <span>{t.name}</span>
                <button
                  className="btn btn--ghost btn--sm"
                  onClick={() => handleDeleteTopic(t.id, t.name)}
                  style={{ color: 'var(--bad)' }}
                >
                  ลบ
                </button>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </>
  )
}
