import { useState, useEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { useApi } from '../hooks/useApi'
import { useAuth } from '../contexts/AuthContext'
import { useCompany } from '../contexts/CompanyContext'
import { IdChip } from '../lib/yt'

// Beautiful confirm modal
function ConfirmModal({ isOpen, onConfirm, onCancel, test, loading, isComplete }) {
  if (!isOpen || !test) return null
  return createPortal(
    <div style={{
      position: 'fixed', inset: 0, zIndex: 1000,
      background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem',
    }} onClick={onCancel}>
      <div style={{
        background: 'var(--surface)', borderRadius: '16px', padding: '2rem',
        maxWidth: '420px', width: '100%', boxShadow: '0 25px 60px rgba(0,0,0,0.3)',
        animation: 'slideUp 0.2s ease',
      }} onClick={e => e.stopPropagation()}>
        <div style={{ textAlign: 'center', marginBottom: '1rem' }}>
          <div style={{
            width: 56, height: 56, borderRadius: '50%',
            background: isComplete ? 'var(--good-bg)' : 'var(--bad-bg)',
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          }}>
            {isComplete ? (
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
              </svg>
            ) : (
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 9l6 6m0-6l-6 6"/>
              </svg>
            )}
          </div>
        </div>

        <h3 style={{ fontSize: '1.1rem', fontWeight: 700, textAlign: 'center', margin: '0 0 0.5rem', color: 'var(--ink)' }}>
          {isComplete ? 'ครบกำหนดแล้ว — ย้ายไปบันทึกผล?' : 'ยืนยันหยุดการทดสอบก่อนกำหนด'}
        </h3>
        <p style={{ fontSize: '0.875rem', color: 'var(--ink-2)', textAlign: 'center', margin: '0 0 0.25rem' }}>
          {test.content_name}
        </p>
        <p style={{ fontSize: '0.8rem', color: 'var(--ink-3)', textAlign: 'center', margin: '0 0 1.5rem' }}>
          {isComplete ? 'ผลงานจะถูกย้ายไปยังหน้าผลลัพธ์เพื่อกรอกข้อมูล' : `ผลงานจะถูกย้ายไปยังหน้าผลลัพธ์ทันที`}
        </p>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button onClick={onCancel} disabled={loading}
            style={{
              flex: 1, padding: '0.65rem', borderRadius: '8px', border: '1px solid var(--line)',
              background: 'var(--surface)', color: 'var(--ink-2)', fontSize: '0.875rem', fontWeight: 500,
              cursor: 'pointer', transition: 'background 0.15s',
            }}
            onMouseEnter={e => e.target.style.background = 'var(--raised)'}
            onMouseLeave={e => e.target.style.background = 'var(--surface)'}
          >ยกเลิก</button>
          <button onClick={onConfirm} disabled={loading}
            style={{
              flex: 1, padding: '0.65rem', borderRadius: '8px', border: 'none',
              background: loading ? (isComplete ? 'var(--good-bg)' : 'var(--bad)') : (isComplete ? 'var(--good)' : 'var(--bad)'),
              color: 'var(--on-ink)', fontSize: '0.875rem', fontWeight: 600,
              cursor: loading ? 'not-allowed' : 'pointer', transition: 'background 0.15s',
            }}
          >{loading ? 'กำลังดำเนินการ...' : isComplete ? 'ย้ายไปบันทึกผล' : 'หยุดทดสอบ'}</button>
        </div>
      </div>
    </div>,
    document.body
  )
}

function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(onClose, 3000)
    return () => clearTimeout(t)
  }, [toast])

  if (!toast) return null
  const isErr = toast.type === 'error'
  return (
    <div style={{
      position: 'fixed', top: '1.5rem', left: '50%', transform: 'translateX(-50%)',
      zIndex: 2000, minWidth: 280, maxWidth: 400,
      background: isErr ? 'var(--bad-bg)' : 'var(--good-bg)',
      border: `1px solid ${isErr ? 'var(--bad-bg)' : 'var(--good-bg)'}`,
      borderRadius: '12px', padding: '0.85rem 1.25rem',
      display: 'flex', alignItems: 'center', gap: '0.75rem',
      boxShadow: '0 8px 30px rgba(0,0,0,0.12)',
      animation: 'slideDown 0.25s ease',
    }}>
      <span style={{ fontSize: '0.875rem', fontWeight: 500, color: isErr ? 'var(--bad)' : 'var(--good)', flex: 1 }}>
        {toast.message}
      </span>
      <button onClick={onClose}
        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--ink-3)', fontSize: '1rem', lineHeight: 1 }}
      >✕</button>
    </div>
  )
}

function formatRemaining(seconds) {
  if (seconds <= 0) return 'ครบกำหนด!'
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (d > 0) return `เหลือ ${d} วัน ${h} ชม.`
  if (h > 0) return `เหลือ ${h} ชม. ${m} นาที`
  return `เหลือ ${m} นาที`
}

function formatDateTime(dt) {
  if (!dt) return '-'
  const d = new Date(dt)
  return d.toLocaleString('th-TH', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export default function ActiveTestsPage() {
  const { user } = useAuth()
  const [tests, setTests] = useState([])
  const [activeTester, setActiveTester] = useState('')
  const [confirmTest, setConfirmTest] = useState(null)
  const [confirmAction, setConfirmAction] = useState('stop') // 'stop' or 'complete'
  const [actionLoading, setActionLoading] = useState(false)
  const [toast, setToast] = useState(null)
  const [now, setNow] = useState(Date.now())
  const api = useApi()
  const { loading: companyLoading } = useCompany()

  const showToast = (message, type = 'success') => setToast({ message, type })

  const fetchTests = async () => {
    try {
      const data = await api.get('/tests/start.php?action=active')
      setTests(data.data || [])
    } catch (e) {}
  }

  useEffect(() => {
    if (companyLoading) return
    fetchTests()
  }, [companyLoading])

  // Live tick every second
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(interval)
  }, [])

  const getSecondsRemaining = (test) => {
    const end = new Date(test.end_date).getTime()
    return Math.floor((end - now) / 1000)
  }

  const getProgress = (test) => {
    const start = new Date(test.start_date).getTime()
    const end = new Date(test.end_date).getTime()
    const total = end - start
    const elapsed = now - start
    return Math.min(100, Math.max(0, (elapsed / total) * 100))
  }

  const isExpired = (test) => getSecondsRemaining(test) <= 0

  const getThumbnail = (test) => {
    const isImage = test.work_type === 'image'
    
    // For all Google Drive files, use our powerful backend proxy which authenticates via Service Account
    // and correctly streams either thumbnails or the full images (alt=media).
    if (isImage) {
      if (test.backup_drive_id) return `/backend/content/thumbnail.php?id=${test.backup_drive_id}`
      if (test.drive_file_id) return `/backend/content/thumbnail.php?id=${test.drive_file_id}`
      return `/uploads/${test.file_path}`
    }

    if (test.thumbnail_path) return `/uploads/${test.thumbnail_path}`
    if (test.backup_drive_id) return `/backend/content/thumbnail.php?id=${test.backup_drive_id}`
    if (test.drive_file_id) return `/backend/content/thumbnail.php?id=${test.drive_file_id}`
    return `/uploads/${test.file_path}`
  }

  const handleAction = async () => {
    if (!confirmTest) return
    setActionLoading(true)
    try {
      if (confirmAction === 'complete') {
        await api.post('/tests/start.php?action=complete', { test_id: confirmTest.id })
        showToast('ครบกำหนดทดสอบ — ย้ายไปหน้าผลลัพธ์แล้ว')
      } else {
        await api.post('/tests/start.php?action=stop', { test_id: confirmTest.id })
        showToast('หยุดการทดสอบสำเร็จ — ผลงานถูกย้ายไปหน้าผลลัพธ์แล้ว')
      }
      setConfirmTest(null)
      fetchTests()
    } catch (e) {
      setConfirmTest(null)
      showToast(e.message || 'ดำเนินการไม่สำเร็จ กรุณาลองใหม่', 'error')
    }
    setActionLoading(false)
  }

  const uniqueTesters = useMemo(() => {
    return Array.from(new Set(tests.map(t => t.tester_name))).filter(Boolean).sort((a, b) => a.localeCompare(b, 'th'))
  }, [tests])

  const displayedTests = useMemo(() => {
    return activeTester ? tests.filter(t => t.tester_name === activeTester) : tests
  }, [tests, activeTester])

  return (
    <>
      <style>{`
        @keyframes slideUp { from { opacity:0; transform:translateY(20px) } to { opacity:1; transform:translateY(0) } }
        @keyframes slideDown { from { opacity:0; transform:translate(-50%,-12px) } to { opacity:1; transform:translate(-50%,0) } }
      `}</style>

      <Toast toast={toast} onClose={() => setToast(null)} />

      <ConfirmModal
        isOpen={!!confirmTest}
        test={confirmTest}
        loading={actionLoading}
        isComplete={confirmAction === 'complete'}
        onConfirm={handleAction}
        onCancel={() => { if (!actionLoading) setConfirmTest(null) }}
      />

      <div className="page-header">
        <h1 className="page-header__title">กำลังทดสอบ ({displayedTests.length})</h1>
      </div>

      {tests.length > 0 && uniqueTesters.length > 1 && (
        <div className="yt-chiprow">
          <button className={`yt-chip${!activeTester ? ' is-on' : ''}`} onClick={() => setActiveTester('')}>ทุกผู้ทดสอบ</button>
          {uniqueTesters.map(tester => (
            <button key={tester} className={`yt-chip${activeTester === tester ? ' is-on' : ''}`} onClick={() => setActiveTester(tester)}>{tester}</button>
          ))}
        </div>
      )}

      {displayedTests.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state__icon">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v11m0 0H3m6 0h12m0 0V9m0 6v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-6"/>
            </svg>
          </div>
          <h3 className="empty-state__title">ไม่มีการทดสอบที่กำลังดำเนินอยู่</h3>
          <p className="empty-state__desc">ไปที่หน้า "ผลงานทั้งหมด" เพื่อดาวน์โหลดและเริ่มทดสอบ</p>
        </div>
      ) : (
        <div className="test-list">
          {displayedTests.map(test => (
            <div key={test.id} className="test-row">
              <div className="test-row__thumb">
                {test.work_type === 'video' && /\.(mp4|webm|mov|avi)$/i.test(getThumbnail(test)) ? (
                  <video src={getThumbnail(test)} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '8px' }} muted />
                ) : (
                  <img src={getThumbnail(test)} alt={test.content_name} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '8px' }} />
                )}
              </div>

              <div className="test-row__info">
                <h3 className="test-row__title"><IdChip id={test.content_id} /> {test.content_name}</h3>
                <div className="test-row__meta">
                  <span>ผู้ทดสอบ {test.tester_name}</span>
                  <span className="content-card__meta-dot" />
                  <span>{test.page_name} ({test.platform})</span>
                  <span className="content-card__meta-dot" />
                  <span>{formatDateTime(test.start_date)} → {formatDateTime(test.end_date)}</span>
                </div>
              </div>

              <div className="test-row__progress">
                <div className="progress-bar">
                  <div className="progress-bar__fill" style={{
                    width: `${getProgress(test)}%`,
                  }} />
                </div>
                <div className="progress-label" style={{ color: isExpired(test) ? 'var(--ink)' : undefined, fontWeight: isExpired(test) ? 500 : undefined, display: 'flex', justifyContent: 'space-between', width: '100%', marginTop: '4px' }}>
                  <span>{formatRemaining(getSecondsRemaining(test))}</span>
                  <span>{getProgress(test).toFixed(0)}%</span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', flexShrink: 0 }}>
                {(() => {
                  const hasPermission = user?.id == test.tester_id;
                  
                  if (isExpired(test)) {
                    return (
                      <button
                        className="btn btn--primary btn--sm"
                        onClick={() => { setConfirmAction('complete'); setConfirmTest(test) }}
                        style={{ whiteSpace: 'nowrap', opacity: hasPermission ? 1 : 0.5, cursor: hasPermission ? 'pointer' : 'not-allowed', filter: hasPermission ? 'none' : 'grayscale(100%)' }}
                        disabled={!hasPermission}
                        title={!hasPermission ? 'เฉพาะเจ้าของหรือแอดมินเท่านั้น' : ''}
                      >
                        บันทึกผล
                      </button>
                    )
                  } else {
                    return (
                      <button
                        className="btn btn--secondary btn--sm"
                        onClick={() => { setConfirmAction('stop'); setConfirmTest(test) }}
                        style={{ whiteSpace: 'nowrap', opacity: hasPermission ? 1 : 0.5, cursor: hasPermission ? 'pointer' : 'not-allowed', filter: hasPermission ? 'none' : 'grayscale(100%)' }}
                        disabled={!hasPermission}
                        title={!hasPermission ? 'เฉพาะเจ้าของหรือแอดมินเท่านั้น' : ''}
                      >
                        ยกเลิกก่อนกำหนด
                      </button>
                    )
                  }
                })()}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  )
}
