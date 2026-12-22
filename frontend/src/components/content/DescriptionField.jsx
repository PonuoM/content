import { useState } from 'react'
import toast from 'react-hot-toast'
import Modal from '../ui/Modal'
import { useApi } from '../../hooks/useApi'

export const DESCRIPTION_MAX = 5000

/** Free-text "Description" of a work, with an edit dialog for the owner/admin. onSaved(text|null). */
export default function DescriptionField({ content, canEdit, onSaved, showText = true }) {
  const api = useApi()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [saving, setSaving] = useState(false)

  const start = e => { e?.stopPropagation(); setDraft(content.description || ''); setOpen(true) }
  const save = async () => {
    setSaving(true)
    try {
      const res = await api.put('/content/list.php', { id: content.id, description: draft })
      onSaved?.(res.data?.description ?? null)
      toast.success('บันทึก Description แล้ว')
      setOpen(false)
    } catch (e) { toast.error(e.message) }
    setSaving(false)
  }

  return (
    <>
      <span className="pf-field">
        {showText && (content.description
          ? <span className="desc-text">{content.description}</span>
          : <span className="pf-field__none">ยังไม่มี</span>)}
        {canEdit && <button type="button" className="pf-field__edit" onClick={start}>{content.description ? 'แก้ไข' : 'เพิ่ม'}</button>}
      </span>
      <Modal isOpen={open} onClose={() => setOpen(false)} title="Description" maxWidth="560px"
        footer={<>
          <button className="btn btn--secondary" onClick={() => setOpen(false)}>ยกเลิก</button>
          <button className="btn btn--primary" onClick={save} disabled={saving}>{saving ? 'กำลังบันทึก...' : 'บันทึก'}</button>
        </>}
      >
        <div onClick={e => e.stopPropagation()}>
          <DescriptionInput value={draft} onChange={setDraft} autoFocus />
        </div>
      </Modal>
    </>
  )
}

/** Textarea with a character counter — used in the upload dialog and the edit dialog. */
export function DescriptionInput({ value, onChange, autoFocus = false }) {
  return (
    <div className="desc-input">
      <textarea value={value} autoFocus={autoFocus} maxLength={DESCRIPTION_MAX} rows={5}
        onChange={e => onChange(e.target.value)}
        placeholder="อธิบายผลงานนี้ เช่น ถ่ายที่ไหน ใครอยู่ในภาพ พูดถึงอะไร ใช้กับแคมเปญไหน — ใช้ค้นหาได้" />
      <div className="desc-input__foot">
        <span>ข้อความนี้ใช้ค้นหาได้</span>
        <span>{(value || '').length}/{DESCRIPTION_MAX}</span>
      </div>
    </div>
  )
}
