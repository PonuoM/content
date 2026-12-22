import Select from '../components/ui/Select'
import { useState, useEffect, useRef } from 'react'
import { useApi } from '../hooks/useApi'
import { uploadToDrive, driveConfigured } from '../lib/driveUpload'
import { useAuth } from '../contexts/AuthContext'

export default function UploadPage() {
  const [plants, setPlants] = useState([])
  const [products, setProducts] = useState([])
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [dragover, setDragover] = useState(false)
  const [form, setForm] = useState({
    content_type: '',
    plant_id: '',
    product_id: '',
  })
  const [autoName, setAutoName] = useState('')
  const [success, setSuccess] = useState(false)
  const [uploadProgress, setUploadProgress] = useState('')
  const [uploadPct, setUploadPct] = useState(0)
  const [isUploading, setIsUploading] = useState(false)
  const [thumbnailBase64, setThumbnailBase64] = useState(null)
  const [driveReady, setDriveReady] = useState(false)
  const fileInputRef = useRef(null)
  const videoPreviewRef = useRef(null)
  const canvasRef = useRef(null)
  const api = useApi()
  const { user } = useAuth()

  // Check whether server-side Drive (direct upload) is available
  useEffect(() => {
    driveConfigured().then(setDriveReady).catch(() => setDriveReady(false))
  }, [])

  useEffect(() => {
    api.get('/master/plants.php').then(d => setPlants(d.data || [])).catch(() => { })
  }, [])

  useEffect(() => {
    api.get('/master/products.php')
      .then(d => setProducts(d.data || []))
      .catch(() => { })
  }, [])

  // Auto-name generation
  useEffect(() => {
    const workType = file?.type?.startsWith('video') ? 'วิดีโอ' : file?.type?.startsWith('image') ? 'ภาพ' : ''
    const contentType = form.content_type
    const plantName = plants.find(p => p.id == form.plant_id)?.name || ''
    const productName = products.find(p => p.id == form.product_id)?.name || ''
    const parts = [workType, contentType, plantName, productName].filter(Boolean)
    setAutoName(parts.length > 0 ? parts.join(' - ') : '')
  }, [file, form, plants, products])

  const handleFile = (f) => {
    if (!f) return
    const MAX_SIZE = 2 * 1024 * 1024 * 1024; // 2GB
    if (f.size > MAX_SIZE) {
      alert("ไฟล์ใหญ่เกินไป! กรุณาเลือกไฟล์ขนาดไม่เกิน 2 GB");
      return;
    }

    setFile(f)
    setSuccess(false)
    setThumbnailBase64(null)

    // Cleanup previous preview
    if (preview) {
      URL.revokeObjectURL(preview)
    }

    // Preview
    if (f.type.startsWith('image') || f.type.startsWith('video')) {
      setPreview(URL.createObjectURL(f))
    } else {
      setPreview(null)
    }
  }

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (preview) {
        URL.revokeObjectURL(preview)
      }
    }
  }, [preview])

  const handleDrop = (e) => {
    e.preventDefault()
    setDragover(false)
    const f = e.dataTransfer.files[0]
    handleFile(f)
  }

  // Capture current video frame as thumbnail
  const captureFrame = () => {
    try {
      const video = videoPreviewRef.current
      if (!video) {
        alert("หาตัวเล่นวิดีโอไม่พบ")
        return
      }

      const canvas = canvasRef.current || document.createElement('canvas')
      // Fallback dimensions in case video.videoWidth is 0
      canvas.width = video.videoWidth || 640
      canvas.height = video.videoHeight || 360

      if (canvas.width === 0 || canvas.height === 0) {
        alert("วิดีโอยังไม่พร้อม กรุณารอสักครู่แล้วลองใหม่")
        return
      }

      const ctx = canvas.getContext('2d')
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

      const base64 = canvas.toDataURL('image/jpeg', 0.85)
      setThumbnailBase64(base64)
    } catch (e) {
      console.error(e)
      alert("เกิดข้อผิดพลาดในการจับภาพ: " + e.message)
    }
  }

  // Auto-capture first frame when video loads
  const handleVideoLoaded = () => {
    if (!thumbnailBase64) {
      // Wait a tiny bit for the frame to render, then auto-capture
      setTimeout(() => captureFrame(), 200)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!file || !form.content_type || isUploading) return
    setIsUploading(true)
    setUploadPct(0)

    try {
      if (driveReady) {
        // Direct-to-Drive: bytes go straight to Google, never touch the host
        setUploadProgress('กำลังอัปโหลดขึ้น Google Drive...')
        let driveInfo
        try {
          driveInfo = await uploadToDrive(file, (frac) => setUploadPct(Math.round(frac * 100)))
        } catch (driveErr) {
          console.error('Direct Drive upload failed:', driveErr)
          setUploadProgress('อัปโหลดไป Drive ไม่สำเร็จ: ' + driveErr.message)
          setIsUploading(false)
          return
        }

        setUploadProgress('อัปขึ้น Drive แล้ว กำลังบันทึกข้อมูล...')
        const formData = new FormData()
        formData.append('content_type', form.content_type)
        formData.append('plant_id', form.plant_id)
        formData.append('product_id', form.product_id)
        formData.append('drive_file_id', driveInfo.driveFileId)
        formData.append('drive_view_link', driveInfo.driveViewLink)
        formData.append('file_type', file.type)
        formData.append('file_size', file.size)
        if (thumbnailBase64) formData.append('thumbnail_base64', thumbnailBase64)

        await api.upload('/content/list.php', formData)
      } else {
        // Fallback (Drive not configured on server): upload file to the host
        setUploadProgress('กำลังอัปโหลดไป server...')
        const formData = new FormData()
        formData.append('file', file)
        formData.append('content_type', form.content_type)
        formData.append('plant_id', form.plant_id)
        formData.append('product_id', form.product_id)
        if (thumbnailBase64) formData.append('thumbnail_base64', thumbnailBase64)

        await api.upload('/content/list.php', formData)
      }

      setSuccess(true)
      setFile(null)
      setPreview(null)
      setThumbnailBase64(null)
      setUploadProgress('')
      setUploadPct(0)
      setForm({ content_type: '', plant_id: '', product_id: '' })
    } catch (e) {
      setUploadProgress('' + (e.message || 'อัปโหลดไม่สำเร็จ'))
    }
    setIsUploading(false)
  }

  const isVideo = file?.type?.startsWith('video')

  return (
    <>
      <div className="page-header">
        <h1 className="page-header__title">อัปโหลดผลงาน</h1>
      </div>

      {/* Storage mode indicator */}
      <div style={{
        maxWidth: 640,
        margin: '0 auto 1rem',
        padding: '0.75rem 1rem',
        borderRadius: '12px',
        background: driveReady
          ? 'linear-gradient(135deg, var(--good-bg), var(--good-bg))'
          : 'linear-gradient(135deg, var(--warn-bg), var(--warn-bg))',
        border: `1px solid ${driveReady ? 'var(--good)' : 'var(--warn-bg)'}`,
        fontSize: '0.85rem',
      }}>
        {driveReady ? (
          <span style={{ color: 'var(--good)' }}><strong>อัปโหลดตรงเข้า Google Drive</strong> — ไฟล์ไม่ถูกเก็บบน server (ไม่กินพื้นที่ host)</span>
        ) : (
          <span style={{ color: 'var(--warn)' }}><strong>โหมด server (สำรอง)</strong> — ยังไม่ได้ตั้งค่า Drive บน server ไฟล์จะเก็บบน host ก่อน</span>
        )}
      </div>

      {success && (
        <div className="toast toast--success" style={{ position: 'relative', marginBottom: '1rem', maxWidth: 640, margin: '0 auto 1rem' }}>
          อัปโหลดสำเร็จ! ผลงาน "{autoName}" ถูกเพิ่มเข้าระบบแล้ว
        </div>
      )}

      <div style={{ maxWidth: 640, margin: '0 auto' }}>
        <form onSubmit={handleSubmit}>
          {/* Upload Zone */}
          <div
            className={`upload-zone${dragover ? ' dragover' : ''}`}
            onClick={() => !preview && fileInputRef.current?.click()}
            onDragOver={e => { e.preventDefault(); setDragover(true) }}
            onDragLeave={() => setDragover(false)}
            onDrop={handleDrop}
          >
            {preview ? (
              <div style={{ maxHeight: 340, overflow: 'hidden', borderRadius: '8px' }}>
                {isVideo ? (
                  <video
                    ref={videoPreviewRef}
                    src={preview}
                    controls
                    style={{ width: '100%', maxHeight: 340 }}
                    onLoadedData={handleVideoLoaded}
                  />
                ) : (
                  <img src={preview} alt="preview" style={{ width: '100%', maxHeight: 300, objectFit: 'contain' }} />
                )}
              </div>
            ) : (
              <>
                <div className="upload-zone__icon"></div>
                <p className="upload-zone__text">ลากไฟล์มาวางที่นี่ หรือคลิกเพื่อเลือกไฟล์</p>
                <p className="upload-zone__hint">รองรับ: ภาพ (JPG, PNG, WebP) และ วิดีโอ (MP4, WebM) — สูงสุดขนาด 2 GB</p>
              </>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            style={{ display: 'none' }}
            onChange={e => handleFile(e.target.files[0])}
          />

          {/* Video Thumbnail Capture */}
          {isVideo && preview && (
            <div style={{
              marginTop: '0.75rem',
              padding: '0.75rem 1rem',
              borderRadius: '12px',
              background: 'linear-gradient(135deg, var(--link-bg), var(--link-bg))',
              border: '1px solid var(--link)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--link)' }}>
                  ภาพหน้าปกคลิป
                </span>
                <button
                  type="button"
                  onClick={captureFrame}
                  className="btn btn--primary btn--sm"
                  style={{ fontSize: '0.8rem' }}
                >
                  จับภาพหน้าปก
                </button>
              </div>
              <p style={{ fontSize: '0.75rem', color: 'var(--ink-2)', marginBottom: '0.5rem' }}>
                เลื่อนวิดีโอไปยัง frame ที่ต้องการ แล้วกด "จับภาพหน้าปก"
              </p>
              {thumbnailBase64 && (
                <div style={{
                  borderRadius: '8px', overflow: 'hidden',
                  border: '2px solid var(--good)',
                  position: 'relative',
                  background: 'var(--raised)',
                  display: 'flex',
                  justifyContent: 'center'
                }}>
                  <img
                    src={thumbnailBase64}
                    alt="thumbnail preview"
                    style={{ width: 'auto', maxWidth: '100%', maxHeight: 200, objectFit: 'contain' }}
                  />
                  <div style={{
                    position: 'absolute', top: 6, right: 6,
                    background: 'var(--good)', color: 'white',
                    padding: '2px 8px', borderRadius: '6px',
                    fontSize: '0.7rem', fontWeight: 600,
                  }}>
                    ✓ เลือกแล้ว
                  </div>
                </div>
              )}
            </div>
          )}

          {file && (
            <p className="text-sm text-secondary mt-2" style={{ textAlign: 'center', marginTop: '0.5rem' }}>
              {file.name} ({(file.size / 1024 / 1024).toFixed(1)} MB) —
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => { setFile(null); setPreview(null); setThumbnailBase64(null) }}>
                เปลี่ยนไฟล์
              </button>
            </p>
          )}

          {/* Metadata Form */}
          <div style={{ marginTop: '2rem' }}>
            <div className="form-group">
              <label className="form-label">ประเภทคอนเทนต์ *</label>
              <Select
                className="form-select"
                value={form.content_type}
                onChange={e => setForm(prev => ({ ...prev, content_type: e.target.value }))}
                required
              >
                <option value="">เลือกประเภท</option>
                <option value="คลิปขาย">คลิปขาย</option>
                <option value="ให้ความรู้">ให้ความรู้</option>
                <option value="โปรโมชั่น">โปรโมชั่น</option>
                <option value="รีวิว">รีวิว</option>
                <option value="อื่นๆ">อื่นๆ</option>
              </Select>
            </div>

            <div className="form-group">
              <label className="form-label">พืชหลัก</label>
              <Select
                className="form-select"
                value={form.plant_id}
                onChange={e => setForm(prev => ({ ...prev, plant_id: e.target.value, product_id: '' }))}
              >
                <option value="">เลือกพืช</option>
                {plants.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </Select>
            </div>

            <div className="form-group">
              <label className="form-label">ชื่อสินค้า</label>
              <Select
                className="form-select"
                value={form.product_id}
                onChange={e => setForm(prev => ({ ...prev, product_id: e.target.value }))}
                disabled={!form.plant_id}
              >
                <option value="">เลือกสินค้า</option>
                {products.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </Select>
              {!form.plant_id && (
                <span className="form-hint">กรุณาเลือกพืชหลักก่อน</span>
              )}
            </div>

            {/* Auto-name Preview */}
            {autoName && (
              <div className="ai-insight" style={{ marginBottom: '1.5rem' }}>
                <div className="ai-insight__header">
                  <div className="ai-insight__icon"></div>
                  <span className="ai-insight__title">ชื่อผลงานอัตโนมัติ</span>
                </div>
                <p className="ai-insight__text" style={{ fontSize: '1rem', fontWeight: 500 }}>
                  {autoName}
                </p>
              </div>
            )}

            {/* Upload Progress */}
            {uploadProgress && (
              <div style={{
                padding: '0.75rem 1rem',
                marginBottom: '1rem',
                borderRadius: '8px',
                background: 'var(--link-bg)',
                border: '1px solid var(--link)',
                fontSize: '0.85rem',
                color: 'var(--link)',
              }}>
                <div>{uploadProgress}</div>
                {isUploading && uploadPct > 0 && (
                  <>
                    <div style={{ height: 8, borderRadius: 4, background: 'var(--link-bg)', overflow: 'hidden', marginTop: 8 }}>
                      <div style={{ height: '100%', width: `${uploadPct}%`, background: 'var(--link)', transition: 'width 0.2s' }} />
                    </div>
                    <div style={{ textAlign: 'right', fontSize: '0.75rem', marginTop: 2 }}>{uploadPct}%</div>
                  </>
                )}
              </div>
            )}

            <button
              type="submit"
              className="btn btn--primary btn--lg"
              style={{ width: '100%' }}
              disabled={!file || !form.content_type || isUploading}
            >
              {isUploading ? (<span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}><span style={{ width: 16, height: 16, border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.8s linear infinite' }} /> กำลังอัปโหลด...</span>) : 'อัปโหลดผลงาน'}
            </button>
          </div>
        </form>
      </div>

      {/* Hidden canvas for frame capture */}
      <canvas ref={canvasRef} style={{ display: 'none' }} />
    </>
  )
}
