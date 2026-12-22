import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { useApi } from '../../hooks/useApi'
import { fileSrcOf } from '../../lib/yt'
import { uploadToDrive, driveConfigured } from '../../lib/driveUpload'

/**
 * All images of one image work: main image (on the work itself) + extra images (content/images.php).
 * Returns { images, reload } — images[i] = { key, src, thumb, extraId|null }.
 */
export function useImageSet(content) {
  const api = useApi()
  const [extras, setExtras] = useState([])
  const isImage = content?.work_type === 'image'
  const reload = () => {
    if (!isImage) { setExtras([]); return Promise.resolve() }
    return api.get(`/content/images.php?content_id=${content.id}`).then(d => setExtras(d.data || [])).catch(() => setExtras([]))
  }
  useEffect(() => { reload() }, [content?.id])   // eslint-disable-line react-hooks/exhaustive-deps
  if (!content || !isImage) return { images: [], reload }
  const mainSrc = fileSrcOf(content)
  const mainThumb = content.storage === 'drive' ? `/backend/content/thumbnail.php?id=${content.view_url}` : mainSrc
  return {
    reload,
    images: [
      { key: 'main', src: mainSrc, thumb: mainThumb, extraId: null },
      ...extras.map(x => ({ key: 'x' + x.id, src: x.src, thumb: x.thumb, extraId: x.id })),
    ],
  }
}

/** Big image with ‹ › arrows and an "n / N" counter (used inside the watch page player box). */
export function ImageStage({ images, index, onIndex, alt }) {
  const img = images[index] || images[0]
  if (!img) return null
  const many = images.length > 1
  return (
    <>
      <img key={img.key} src={img.src} alt={alt || ''}
        onError={e => { if (e.currentTarget.dataset.fallback || !img.thumb || img.thumb === img.src) return; e.currentTarget.dataset.fallback = '1'; e.currentTarget.src = img.thumb }} />
      {many && <>
        <button type="button" className="img-stage__nav img-stage__nav--prev" aria-label="รูปก่อนหน้า"
          onClick={() => onIndex((index - 1 + images.length) % images.length)}>‹</button>
        <button type="button" className="img-stage__nav img-stage__nav--next" aria-label="รูปถัดไป"
          onClick={() => onIndex((index + 1) % images.length)}>›</button>
        <span className="img-stage__count">{index + 1} / {images.length}</span>
      </>}
    </>
  )
}

/** Thumbnail strip under the player: pick an image; owner can add, remove, or make one the main image. */
export function ImageStrip({ content, images, index, onIndex, canEdit, onChanged }) {
  const api = useApi()
  const inputRef = useRef(null)
  const [busy, setBusy] = useState('')
  if (images.length < 2 && !canEdit) return null

  const addFiles = async fileList => {
    const files = [...fileList].filter(f => f.type.startsWith('image'))
    if (!files.length) return
    setBusy(`กำลังเพิ่ม 0/${files.length}`)
    try {
      const drive = await driveConfigured().catch(() => false)
      for (let i = 0; i < files.length; i++) {
        const f = files[i]
        setBusy(`กำลังเพิ่ม ${i + 1}/${files.length}`)
        if (drive) {
          const d = await uploadToDrive(f, () => {})
          await api.post('/content/images.php', { action: 'add', content_id: content.id, drive_file_id: d.driveFileId, file_type: f.type, file_size: f.size })
        } else {
          const fd = new FormData()
          fd.append('action', 'add'); fd.append('content_id', content.id); fd.append('file', f)
          await api.upload('/content/images.php', fd)
        }
      }
      toast.success(`เพิ่ม ${files.length} รูปแล้ว`)
    } catch (e) { toast.error(e.message) }
    setBusy('')
    await onChanged?.()
  }
  const remove = async img => {
    if (!window.confirm('เอารูปนี้ออกจากผลงาน?')) return
    try { await api.post('/content/images.php', { action: 'remove', image_id: img.extraId }); toast.success('เอารูปออกแล้ว'); onIndex(0) }
    catch (e) { toast.error(e.message) }
    await onChanged?.()
  }
  const makeMain = async img => {
    try { await api.post('/content/images.php', { action: 'make_main', image_id: img.extraId }); toast.success('ตั้งเป็นรูปหลักแล้ว'); onIndex(0) }
    catch (e) { toast.error(e.message) }
    await onChanged?.(true)
  }

  return (
    <div className="img-strip">
      {images.map((img, i) => (
        <div key={img.key} className={`img-strip__item${i === index ? ' is-on' : ''}`}>
          <button type="button" className="img-strip__pick" onClick={() => onIndex(i)} aria-label={`รูปที่ ${i + 1}`}>
            <img src={img.thumb} alt="" loading="lazy" />
            {i === 0 && <span className="img-strip__main">หลัก</span>}
          </button>
          {canEdit && img.extraId && (
            <span className="img-strip__tools">
              <button type="button" title="ตั้งเป็นรูปหลัก" onClick={() => makeMain(img)}>★</button>
              <button type="button" title="เอารูปนี้ออก" onClick={() => remove(img)}>✕</button>
            </span>
          )}
        </div>
      ))}
      {canEdit && (
        <button type="button" className="img-strip__add" onClick={() => inputRef.current?.click()} disabled={!!busy} title="เพิ่มรูป">
          {busy ? <span>{busy}</span> : <>+<span>เพิ่มรูป</span></>}
        </button>
      )}
      <input ref={inputRef} type="file" accept="image/*" multiple hidden onChange={e => { addFiles(e.target.files); e.target.value = '' }} />
    </div>
  )
}
