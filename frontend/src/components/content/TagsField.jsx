import { useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import Modal from '../ui/Modal'
import { useApi } from '../../hooks/useApi'
import TagInput, { tagList } from './TagInput'

/** Clickable hashtags, each opening the works that share it. */
export function TagLinks({ value, limit, className = 'tag-links' }) {
  const tags = tagList(value)
  if (!tags.length) return null
  const shown = limit ? tags.slice(0, limit) : tags
  return (
    <span className={className}>
      {shown.map(t => (
        <Link key={t} to={`/all-clips?tag=${encodeURIComponent(t)}`} onClick={e => e.stopPropagation()}>#{t}</Link>
      ))}
    </span>
  )
}

/** "แท็ก" row with an edit dialog for the owner/admin. onSaved(newCommaList|null). */
export default function TagsField({ content, canEdit, onSaved }) {
  const api = useApi()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState([])
  const [saving, setSaving] = useState(false)

  const start = e => { e?.stopPropagation(); setDraft(tagList(content.tags)); setOpen(true) }
  const save = async () => {
    setSaving(true)
    try {
      const res = await api.put('/content/list.php', { id: content.id, tags: draft })
      onSaved?.(res.data?.tags ?? null)
      toast.success('บันทึกแท็กแล้ว')
      setOpen(false)
    } catch (e) { toast.error(e.message) }
    setSaving(false)
  }

  return (
    <>
      <span className="pf-field">
        {tagList(content.tags).length ? <TagLinks value={content.tags} /> : <span className="pf-field__none">ยังไม่ระบุ</span>}
        {canEdit && <button type="button" className="pf-field__edit" onClick={start}>แก้ไข</button>}
      </span>
      <Modal isOpen={open} onClose={() => setOpen(false)} title="แท็ก" maxWidth="520px"
        footer={<>
          <button className="btn btn--secondary" onClick={() => setOpen(false)}>ยกเลิก</button>
          <button className="btn btn--primary" onClick={save} disabled={saving}>{saving ? 'กำลังบันทึก...' : 'บันทึก'}</button>
        </>}
      >
        <TagInput value={draft} onChange={setDraft} autoFocus />
        <p className="text-sm text-secondary" style={{ marginTop: 8 }}>แท็กช่วยให้คนอื่นค้นเจอผลงานนี้ เช่น อาการที่พูดถึง ชนิดพืช หรือรูปแบบคลิป</p>
      </Modal>
    </>
  )
}
