import { useState, useRef, useEffect, useLayoutEffect } from 'react'
import { createPortal } from 'react-dom'
import toast from 'react-hot-toast'
import { useApi } from '../../hooks/useApi'
import { useScrollLock } from '../../lib/yt'

/**
 * YouTube-Studio style playlist picker for the upload dialog:
 * a "เลือก" field → popover with search + checkboxes, "แกลเลอรี่ใหม่" opens a create dialog on top,
 * and creating (or cancelling) returns here with the new gallery ticked.
 */
export default function GalleryPicker({ galleries, selected, onChange, onCreated }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [creating, setCreating] = useState(false)
  const [pos, setPos] = useState(null)
  const fieldRef = useRef(null)
  const popRef = useRef(null)

  // Fixed-position popover so the scrolling dialog body never clips it; flips up when there is no room below
  const place = () => {
    const r = fieldRef.current?.getBoundingClientRect()
    if (!r) return
    const h = 400
    const below = window.innerHeight - r.bottom
    const up = below < h + 16 && r.top > below
    setPos({ left: r.left, width: Math.max(r.width, 320), ...(up ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }) })
  }
  useLayoutEffect(() => { if (open) place() }, [open])
  useEffect(() => {
    if (!open) return
    const onDown = e => {
      if (creating) return
      if (popRef.current?.contains(e.target) || fieldRef.current?.contains(e.target)) return
      setOpen(false)
    }
    const onKey = e => { if (e.key === 'Escape' && !creating) { e.stopPropagation(); setOpen(false) } }
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, creating])

  const toggle = id => onChange(selected.includes(id) ? selected.filter(x => x !== id) : [...selected, id])
  const term = q.trim().toLowerCase()
  const shown = term ? galleries.filter(g => g.name.toLowerCase().includes(term)) : galleries
  const names = galleries.filter(g => selected.includes(g.id)).map(g => g.name)

  return (
    <>
      <button type="button" ref={fieldRef} className={`gp-field${open ? ' is-open' : ''}`} onClick={() => setOpen(o => !o)}>
        <span className="gp-field__label">แกลเลอรี่</span>
        <span className={`gp-field__value${names.length ? '' : ' is-empty'}`}>{names.length ? names.join(', ') : 'เลือก'}</span>
        <svg className="gp-field__caret" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><polyline points="6 9 12 15 18 9" /></svg>
      </button>

      {open && pos && createPortal(
        <div ref={popRef} className="gp-pop" style={pos} role="dialog" aria-label="เลือกแกลเลอรี่">
          <div className="gp-pop__search">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="11" cy="11" r="7" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
            <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="ค้นหาแกลเลอรี่" />
          </div>
          <div className="gp-pop__list">
            {shown.length === 0 && (
              <div className="gp-pop__empty">{galleries.length ? 'ไม่พบแกลเลอรี่ที่ค้นหา' : 'ยังไม่มีแกลเลอรี่ — กด "แกลเลอรี่ใหม่" ด้านล่าง'}</div>
            )}
            {shown.map(g => (
              <label key={g.id} className="gp-pop__row">
                <input type="checkbox" checked={selected.includes(g.id)} onChange={() => toggle(g.id)} />
                <span className="gp-pop__name">{g.name}</span>
                <span className="gp-pop__count">{g.item_count}</span>
              </label>
            ))}
          </div>
          <div className="gp-pop__foot">
            <button type="button" className="gp-pop__new" onClick={() => setCreating(true)}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><line x1="3" y1="6" x2="15" y2="6" /><line x1="3" y1="12" x2="15" y2="12" /><line x1="3" y1="18" x2="10" y2="18" /><line x1="18" y1="13" x2="18" y2="21" /><line x1="14" y1="17" x2="22" y2="17" /></svg>
              แกลเลอรี่ใหม่
            </button>
            <button type="button" className="studio__pill" onClick={() => setOpen(false)}>เสร็จ</button>
          </div>
        </div>,
        document.body
      )}

      {creating && (
        <CreateGalleryDialog
          onCancel={() => setCreating(false)}
          onCreated={g => { setCreating(false); onCreated(g); onChange([...selected, g.id]) }}
        />
      )}
    </>
  )
}

/** "สร้างแกลเลอรี่ใหม่" popup — sits above the upload dialog; Create or Cancel both return to it. */
export function CreateGalleryDialog({ onCancel, onCreated }) {
  const api = useApi()
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [busy, setBusy] = useState(false)
  useScrollLock(true)

  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); onCancel() } }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onCancel])

  const create = async () => {
    const n = name.trim()
    if (!n || busy) return
    setBusy(true)
    try {
      const r = await api.post('/content/galleries.php', { action: 'create', name: n, description: desc.trim() })
      toast.success(`สร้างแกลเลอรี่ "${n}" แล้ว`)
      onCreated({ id: Number(r.data.id), name: n, description: desc.trim(), item_count: 0 })
    } catch (e) {
      toast.error(e.message || 'สร้างแกลเลอรี่ไม่สำเร็จ')
      setBusy(false)
    }
  }

  return createPortal(
    <div className="gp-overlay" onMouseDown={e => { if (e.target === e.currentTarget && !busy) onCancel() }}>
      <div className="gp-dialog" role="dialog" aria-modal="true" aria-label="สร้างแกลเลอรี่ใหม่">
        <div className="gp-dialog__head">
          <h2>สร้างแกลเลอรี่ใหม่</h2>
          <button type="button" className="studio__close" onClick={onCancel} disabled={busy} aria-label="ปิด">✕</button>
        </div>
        <div className="gp-dialog__body">
          <label className="studio-field">
            <span className="studio-field__label">ชื่อ (ต้องระบุ)</span>
            <textarea rows={2} maxLength={150} value={name} autoFocus placeholder="เพิ่มชื่อ"
              onChange={e => setName(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); create() } }} />
            <span className="studio-field__count">{name.length}/150</span>
          </label>
          <label className="studio-field">
            <span className="studio-field__label">คำอธิบาย</span>
            <textarea rows={5} maxLength={5000} value={desc} placeholder="เพิ่มคำอธิบาย" onChange={e => setDesc(e.target.value)} />
          </label>
        </div>
        <div className="gp-dialog__foot">
          <button type="button" className="studio__pill" onClick={onCancel} disabled={busy}>ยกเลิก</button>
          <button type="button" className="studio__pill studio__pill--solid" onClick={create} disabled={!name.trim() || busy}>
            {busy ? 'กำลังสร้าง...' : 'สร้าง'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
