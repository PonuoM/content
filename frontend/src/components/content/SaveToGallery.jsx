import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import toast from 'react-hot-toast'
import { useApi } from '../../hooks/useApi'
import { useScrollLock } from '../../lib/yt'

/**
 * YouTube "Save to playlist" dialog: tick/untick galleries for one or more works,
 * or create a new gallery that already holds them.
 */
export default function SaveToGallery({ contentIds, onClose, onChanged }) {
  const api = useApi()
  useScrollLock(true)
  const [list, setList] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const single = contentIds.length === 1

  useEffect(() => {
    api.get(`/content/galleries.php?content_id=${contentIds[0]}`).then(d => setList(d.data || [])).catch(() => setList([]))
  }, [])

  const toggle = async (g) => {
    setBusyId(g.id)
    try {
      if (g.has_item && single) {
        await api.post('/content/galleries.php', { action: 'remove', gallery_id: g.id, content_id: contentIds[0] })
        toast.success(`นำออกจาก "${g.name}" แล้ว`)
      } else {
        await api.post('/content/galleries.php', { action: 'add', gallery_id: g.id, content_ids: contentIds })
        toast.success(`บันทึกลง "${g.name}" แล้ว`)
      }
      setList(l => l.map(x => x.id === g.id ? { ...x, has_item: single ? !x.has_item : true } : x))
      onChanged?.()
    } catch (e) { toast.error(e.message) }
    setBusyId(null)
  }

  const create = async () => {
    const n = name.trim()
    if (!n) return
    setBusyId('new')
    try {
      const r = await api.post('/content/galleries.php', { action: 'create', name: n, content_ids: contentIds })
      setList(l => [{ id: r.data.id, name: n, has_item: true, item_count: contentIds.length }, ...l])
      setName(''); setCreating(false)
      toast.success(`สร้าง "${n}" และบันทึกแล้ว`)
      onChanged?.()
    } catch (e) { toast.error(e.message) }
    setBusyId(null)
  }

  return createPortal(
    <div className="save-overlay" onClick={onClose}>
      <div className="save-dialog" onClick={e => e.stopPropagation()}>
        <div className="save-dialog__head">
          <h3>{single ? 'บันทึกลงแกลเลอรี่' : `บันทึก ${contentIds.length} ชิ้นลงแกลเลอรี่`}</h3>
          <button className="studio__close" onClick={onClose} aria-label="ปิด">✕</button>
        </div>
        <div className="save-dialog__list">
          {list === null ? <p className="save-dialog__muted">กำลังโหลด...</p>
            : list.length === 0 && !creating ? <p className="save-dialog__muted">ยังไม่มีแกลเลอรี่</p>
            : list.map(g => (
              <label key={g.id} className="save-dialog__row">
                <input type="checkbox" checked={g.has_item} disabled={busyId !== null || (!single && g.has_item)} onChange={() => toggle(g)} />
                <span className="save-dialog__name">{g.name}</span>
                <span className="save-dialog__count">{g.item_count}</span>
              </label>
            ))}
        </div>
        <div className="save-dialog__foot">
          {creating ? (
            <div className="save-dialog__new">
              <label className="studio-field">
                <span className="studio-field__label">ชื่อแกลเลอรี่</span>
                <textarea rows={1} maxLength={200} value={name} autoFocus onChange={e => setName(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); create() } }}
                  placeholder="เช่น รีวิวสวนทุเรียน จันทบุรี" />
              </label>
              <div className="save-dialog__actions">
                <button className="studio__pill" onClick={() => { setCreating(false); setName('') }}>ยกเลิก</button>
                <button className="studio__pill studio__pill--solid" disabled={!name.trim() || busyId !== null} onClick={create}>สร้าง</button>
              </div>
            </div>
          ) : (
            <button className="save-dialog__create" onClick={() => setCreating(true)}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              สร้างแกลเลอรี่ใหม่
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}
