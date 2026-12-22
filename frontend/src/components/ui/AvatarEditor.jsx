import { useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { useAuth } from '../../contexts/AuthContext'
import { useApi } from '../../hooks/useApi'
import { Avatar } from '../../lib/yt'

// Centre-crop to a square and shrink to 400×400 JPEG before sending
export function toSquareJpeg(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const side = Math.min(img.width, img.height)
      const out = Math.min(400, side)
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = out
      canvas.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, out, out)
      URL.revokeObjectURL(url)
      resolve(canvas.toDataURL('image/jpeg', 0.88))
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('เปิดไฟล์รูปไม่ได้')) }
    img.src = url
  })
}

/** Big profile picture with a "change" overlay — YouTube Studio's channel picture. */
export default function AvatarEditor({ size = 112 }) {
  const { user, updateUser } = useAuth()
  const api = useApi()
  const inputRef = useRef(null)
  const [busy, setBusy] = useState(false)

  const onPick = async (file) => {
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return toast.error('รองรับเฉพาะ JPG, PNG หรือ WebP')
    setBusy(true)
    try {
      const image_base64 = await toSquareJpeg(file)
      const res = await api.post('/auth/avatar.php', { image_base64 })
      updateUser({ avatar: res.data.avatar })
      toast.success('เปลี่ยนรูปโปรไฟล์แล้ว')
    } catch (e) { toast.error(e.message || 'เปลี่ยนรูปไม่สำเร็จ') }
    setBusy(false)
  }

  const onRemove = async () => {
    if (!confirm('ลบรูปโปรไฟล์?')) return
    setBusy(true)
    try {
      await api.del('/auth/avatar.php', {})
      updateUser({ avatar: null })
      toast.success('ลบรูปโปรไฟล์แล้ว')
    } catch (e) { toast.error(e.message || 'ลบไม่สำเร็จ') }
    setBusy(false)
  }

  return (
    <div className="avatar-editor">
      <button type="button" className="avatar-editor__pic" style={{ width: size, height: size }} onClick={() => inputRef.current?.click()} disabled={busy} title="เปลี่ยนรูปโปรไฟล์">
        <Avatar name={user?.display_name} src={user?.avatar} size={size} />
        <span className="avatar-editor__overlay">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
          {busy ? 'กำลังบันทึก...' : 'เปลี่ยนรูป'}
        </span>
      </button>
      {user?.avatar && !busy && (
        <button type="button" className="avatar-editor__remove" onClick={onRemove}>ลบรูป</button>
      )}
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" hidden
        onChange={e => { onPick(e.target.files[0]); e.target.value = '' }} />
    </div>
  )
}
