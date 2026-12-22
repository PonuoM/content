import { useState } from 'react'
import toast from 'react-hot-toast'
import Modal from '../ui/Modal'
import { useApi } from '../../hooks/useApi'
import { PlatformPicker, PlatformBadges, parsePlatforms } from '../../lib/platforms'

/**
 * "ช่องทางที่ลงได้" row: shows the logos, and lets the owner/admin change them afterwards.
 * onSaved(newValue) receives the comma string the server stored (or null).
 */
export default function PlatformField({ content, canEdit, onSaved }) {
  const api = useApi()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState([])
  const [saving, setSaving] = useState(false)
  const keys = parsePlatforms(content.platforms)

  const start = e => { e?.stopPropagation(); setDraft(keys); setOpen(true) }
  const save = async () => {
    setSaving(true)
    try {
      const res = await api.put('/content/list.php', { id: content.id, platforms: draft })
      onSaved?.(res.data?.platforms ?? (draft.join(',') || null))
      toast.success('บันทึกช่องทางแล้ว')
      setOpen(false)
    } catch (e) { toast.error(e.message) }
    setSaving(false)
  }

  return (
    <>
      <span className="pf-field">
        {keys.length ? <PlatformBadges value={keys} withLabel /> : <span className="pf-field__none">ยังไม่ระบุ</span>}
        {canEdit && <button type="button" className="pf-field__edit" onClick={start}>แก้ไข</button>}
      </span>
      <Modal isOpen={open} onClose={() => setOpen(false)} title="ช่องทางที่ลงได้" maxWidth="560px"
        footer={<>
          <button className="btn btn--secondary" onClick={() => setOpen(false)}>ยกเลิก</button>
          <button className="btn btn--primary" onClick={save} disabled={saving}>{saving ? 'กำลังบันทึก...' : 'บันทึก'}</button>
        </>}
      >
        <PlatformPicker value={draft} onChange={setDraft} />
      </Modal>
    </>
  )
}
