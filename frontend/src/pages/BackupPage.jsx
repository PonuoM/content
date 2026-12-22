import { useState, useEffect } from 'react'
import AdminPage from '../components/ui/AdminPage'
import { useApi } from '../hooks/useApi'
import { useAuth } from '../contexts/AuthContext'
import { useGoogleDrive } from '../hooks/useGoogleDrive'
import toast from 'react-hot-toast'
import Modal from '../components/ui/Modal'

export default function BackupPage() {
  const [status, setStatus] = useState(null)
  const [loadingAction, setLoadingAction] = useState(null) // 'sync' | 'verify' | 'cleanup' | null
  const [syncResult, setSyncResult] = useState(null)
  const [showCleanupModal, setShowCleanupModal] = useState(false)
  const api = useApi()
  const { user } = useAuth()
  const drive = useGoogleDrive()

  const fetchStatus = async () => {
    try {
      const data = await api.get('/admin/backup.php?action=status')
      setStatus(data.data)
    } catch { }
  }

  useEffect(() => { fetchStatus() }, [])
  useEffect(() => {
    if (user?.gmail) drive.autoConnect(user.gmail)
  }, [user])

  const handleSync = async () => {
    setLoadingAction('sync')
    setSyncResult(null)
    try {
      const data = await api.post('/admin/backup.php?action=sync', {
        access_token: drive.accessToken
      })
      setSyncResult(data)
      toast.success(data.message || `อัปโหลดสำเร็จ!`)
      fetchStatus()
    } catch (e) {
      setSyncResult({ error: e.message })
      toast.error('อัปโหลดล้มเหลว: ' + e.message)
    }
    setLoadingAction(null)
  }

  const handleCleanup = async () => {
    setShowCleanupModal(false)
    setLoadingAction('cleanup')
    setSyncResult(null)
    try {
      const { message } = await api.post('/admin/backup.php?action=cleanup', {
        access_token: drive.accessToken
      })
      setSyncResult({ message: `${message}` })
      toast.success(message || 'ลบไฟล์สำเร็จ!')
      fetchStatus()
    } catch (e) {
      setSyncResult({ error: e.message })
      toast.error('ลบไฟล์ล้มเหลว: ' + e.message)
    }
    setLoadingAction(null)
  }

  const handleVerify = async () => {
    setLoadingAction('verify')
    setSyncResult(null)
    try {
      const data = await api.post('/admin/backup.php?action=verify', {
        access_token: drive.accessToken
      })
      if (data.success) {
        toast.success(data.message || 'ตรวจสอบเสร็จสิ้น')
        if (data.data?.restored > 0) {
          toast(`ระบุไฟล์สูญหายบน Drive จำนวน ${data.data.restored} ไฟล์! พร้อมให้ Sync ใหม่แล้ว`)
        }
        fetchStatus()
      } else {
        toast.error(data.error)
      }
    } catch (e) {
      toast.error('GDRIVE ERROR: ' + e.message)
    }
    setLoadingAction(null)
  }

  const formatSize = (bytes) => {
    if (!bytes) return '0 B'
    const units = ['B', 'KB', 'MB', 'GB']
    let i = 0
    let size = bytes
    while (size >= 1024 && i < units.length - 1) { size /= 1024; i++ }
    return `${size.toFixed(1)} ${units[i]}`
  }

  if (!status) return <div className="empty-state"><p>กำลังโหลด...</p></div>

  const syncPercent = status.total_files > 0 ? Math.round((status.synced / status.total_files) * 100) : 0
  const isDriveSetup = status.drive_configured || drive.isConnected

  return (
    <AdminPage title="สำรองข้อมูล" desc="สำรองไฟล์ผลงานขึ้น Google Drive และดูสถานะการสำรอง">

      {/* Status Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
        <div className="stat-card">
          <div className="stat-card__info">
            <p className="stat-card__label">ไฟล์ทั้งหมด</p>
            <h3 className="stat-card__value">{status.total_files}</h3>
            <p className="text-sm text-secondary">{formatSize(status.total_size)}</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-card__info">
            <p className="stat-card__label">Backup แล้ว</p>
            <h3 className="stat-card__value">{status.synced}</h3>
            <p className="text-sm text-secondary">{formatSize(status.synced_size)}</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-card__info">
            <p className="stat-card__label">รอ Backup</p>
            <h3 className="stat-card__value">{status.pending}</h3>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-card__info">
            <p className="stat-card__label">ล้มเหลว</p>
            <h3 className="stat-card__value" style={{ color: status.failed > 0 ? 'var(--bad)' : undefined }}>{status.failed}</h3>
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div style={{ marginBottom: '2rem', padding: '1.5rem', background: 'var(--bg-primary)', borderRadius: '12px', border: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
          <span className="font-bold">สถานะ Backup</span>
          <span className="text-sm text-secondary">{syncPercent}%</span>
        </div>
        <div style={{ height: '4px', borderRadius: '2px', background: 'var(--line)', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${syncPercent}%`, borderRadius: '2px', background: 'var(--ink)', transition: 'width 0.3s' }} />
        </div>
        {status.last_sync && (
          <p className="text-sm text-secondary" style={{ marginTop: '0.5rem' }}>
            Backup ล่าสุด: {new Date(status.last_sync).toLocaleString('th-TH')}
          </p>
        )}
      </div>

      {/* Drive Status */}
      <div style={{
        padding: '1rem', borderRadius: '8px', marginBottom: '1.5rem',
        background: 'var(--raised)',
        border: 'none',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className={`yt-tag ${isDriveSetup ? 'yt-tag--on' : 'yt-tag--warn'}`} style={{ fontWeight: 500 }}>
            {status.drive_configured
              ? 'Google Drive เชื่อมต่อแล้ว (Server Refresh Token)'
              : drive.isConnected
                ? `Google Drive เชื่อมต่อแล้วผ่านบัญชี: ${drive.connectedEmail || 'บัญชีของคุณ'}`
                : 'Google Drive ยังไม่ได้ตั้งค่า Backup'}
          </span>
          {(!status.drive_configured && !drive.isConnected) && (
            <button className="btn btn--secondary btn--sm" onClick={() => drive.connect(user?.gmail)}>
              เชื่อมต่อด้วย Google
            </button>
          )}
        </div>
      </div>

      {/* Actions */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>

        {/* Sync Card */}
        <div style={{ background: 'var(--bg-primary)', border: '1px solid var(--border)', borderRadius: '12px', padding: '1.25rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem', marginBottom: '1rem' }}>
            <div>
              <h3 style={{ margin: '0 0 0.25rem 0', fontSize: '1rem', fontWeight: 600 }}>อัปโหลดข้อมูล (Sync)</h3>
              <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--text-secondary)' }}>ส่งไฟล์ใหม่ {status.pending + status.failed} รายการขึ้นไปเก็บบน Google Drive</p>
            </div>
          </div>
          <button className="btn btn--primary" style={{ width: '100%', justifyContent: 'center' }} onClick={handleSync} disabled={loadingAction !== null || !isDriveSetup || (status.pending === 0 && status.failed === 0)}>
            {loadingAction === 'sync' ? (<span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}><span style={{ width: 16, height: 16, border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.8s linear infinite' }} /> กำลังอัปโหลด...</span>) : 'เริ่มอัปโหลดไฟล์'}
          </button>
        </div>

        {/* Verify Card */}
        <div style={{ background: 'var(--bg-primary)', border: '1px solid var(--border)', borderRadius: '12px', padding: '1.25rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem', marginBottom: '1rem' }}>
            <div>
              <h3 style={{ margin: '0 0 0.25rem 0', fontSize: '1rem', fontWeight: 600 }}>ตรวจสอบไฟล์</h3>
              <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--text-secondary)' }}>เช็คว่ามีไฟล์สูญหายไปจาก Drive หรือไม่</p>
            </div>
          </div>
          <button className="btn btn--secondary" style={{ width: '100%', justifyContent: 'center' }} onClick={handleVerify} disabled={loadingAction !== null || status.synced === 0}>
            {loadingAction === 'verify' ? (<span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}><span style={{ width: 16, height: 16, border: '2px solid rgba(91,33,182,0.3)', borderTopColor: '#5b21b6', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.8s linear infinite' }} /> กำลังตรวจสอบ...</span>) : 'เช็คความสมบูรณ์ไฟล์'}
          </button>
        </div>

        {/* Cleanup Card */}
        <div style={{ background: 'var(--bg-primary)', border: '1px solid var(--border)', borderRadius: '12px', padding: '1.25rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem', marginBottom: '1rem' }}>
            <div>
              <h3 style={{ margin: '0 0 0.25rem 0', fontSize: '1rem', fontWeight: 600 }}>คืนพื้นที่ Server</h3>
              <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--text-secondary)' }}>ลบวิดีโอปต้นฉบับหลัง Backup แล้ว</p>
            </div>
          </div>
          <button className="btn btn--secondary" style={{ width: '100%', justifyContent: 'center' }} onClick={() => setShowCleanupModal(true)} disabled={loadingAction !== null || status.synced === 0}>
            {loadingAction === 'cleanup' ? (<span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}><span style={{ width: 16, height: 16, border: '2px solid rgba(153,27,27,0.3)', borderTopColor: 'var(--bad)', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.8s linear infinite' }} /> กำลังลบ...</span>) : 'ลบออกจาก Hosting'}
          </button>
        </div>

        {/* Export Card */}
        <div style={{ background: 'var(--bg-primary)', border: '1px solid var(--border)', borderRadius: '12px', padding: '1.25rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem', marginBottom: '1rem' }}>
            <div>
              <h3 style={{ margin: '0 0 0.25rem 0', fontSize: '1rem', fontWeight: 600 }}>ดึงข้อมูลฐานข้อมูล</h3>
              <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--text-secondary)' }}>Export รายชื่อไฟล์ทั้งหมดเป็น ZIP</p>
            </div>
          </div>
          <a href={`${import.meta.env.VITE_API_URL}/admin/backup.php?action=export`} className="btn btn--secondary" style={{ width: '100%', justifyContent: 'center', textDecoration: 'none', display: 'flex', alignItems: 'center', fontWeight: 500 }} target="_blank">
            ดาวน์โหลด ZIP File
          </a>
        </div>
      </div>

      {/* Sync Result */}
      {syncResult && (
        <div style={{
          marginTop: '1rem', padding: '1rem', borderRadius: '8px',
          background: 'var(--raised)',
          border: 'none',
        }}>
          {syncResult.error ? (
            <p style={{ color: 'var(--bad)' }}>{syncResult.error}</p>
          ) : (
            <>
              <p style={{ fontWeight: 500 }}>{syncResult.message}</p>
              {syncResult.data?.errors?.length > 0 && (
                <ul style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: 'var(--warn)' }}>
                  {syncResult.data.errors.map((e, i) => <li key={i}>{e}</li>)}
                </ul>
              )}
            </>
          )}
        </div>
      )}

      {/* Cleanup Confirmation Modal */}
      <Modal
        isOpen={showCleanupModal}
        title="ยืนยันการลบวิดีโอต้นฉบับ"
        onClose={() => setShowCleanupModal(false)}
      >
        <div style={{ padding: '0.5rem 0' }}>
          <p style={{ margin: '0 0 1rem 0' }}>
            <strong>คุณแน่ใจหรือไม่?</strong>
          </p>
          <p style={{ margin: '0 0 0.5rem 0', color: 'var(--text-secondary)' }}>
            ไฟล์วิดีโอและรูปภาพที่ถูก Sync ไปกระเป๋า 30TB แล้ว จะถูก <b>"ลบทิ้งถาวร"</b> จาก Server เครื่องปัจจุบัน เพื่อคืนพื้นที่เก็บข้อมูล (ไฟล์ที่อยู่บน Google Drive จะปลอดภัย 100%)
          </p>
          <p style={{ margin: '0 0 1.5rem 0', color: 'var(--text-secondary)' }}>
            หน้าเว็บจะเปลี่ยนไปดึงคลิปสตรีมจาก Google Drive มาให้ผู้ชมดูแทนอัตโนมัติ
          </p>

          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '2rem' }}>
            <button
              className="btn btn--secondary"
              onClick={() => setShowCleanupModal(false)}
            >
              ยกเลิก
            </button>
            <button
              className="btn"
              style={{ background: 'var(--bad)', color: 'white', border: 'none' }}
              onClick={handleCleanup}
            >
              ยืนยันการลบไฟล์
            </button>
          </div>
        </div>
      </Modal>
    </AdminPage>
  )
}
