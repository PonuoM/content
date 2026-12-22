import { useState } from 'react'
import toast from 'react-hot-toast'
import Modal from '../ui/Modal'
import { useApi } from '../../hooks/useApi'
import ProvincePicker, { provinceList } from './ProvincePicker'

/** "จังหวัด" row with an edit dialog for the owner/admin. onSaved(newValue|null). */
export default function ProvinceField({ content, canEdit, onSaved }) {
  const api = useApi()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState([])
  const [saving, setSaving] = useState(false)

  const start = e => { e?.stopPropagation(); setDraft(provinceList(content.province)); setOpen(true) }
  const save = async () => {
    setSaving(true)
    try {
      const res = await api.put('/content/list.php', { id: content.id, province: draft.join(',') })
      onSaved?.(res.data?.province ?? null)
      toast.success('บันทึกจังหวัดแล้ว')
      setOpen(false)
    } catch (e) { toast.error(e.message) }
    setSaving(false)
  }

  return (
    <>
      <span className="pf-field">
        {content.province ? <b>{provinceList(content.province).join(', ')}</b> : <span className="pf-field__none">ยังไม่ระบุ</span>}
        {canEdit && <button type="button" className="pf-field__edit" onClick={start}>แก้ไข</button>}
      </span>
      <Modal isOpen={open} onClose={() => setOpen(false)} title="จังหวัด" maxWidth="440px"
        footer={<>
          <button className="btn btn--secondary" onClick={() => setOpen(false)}>ยกเลิก</button>
          <button className="btn btn--primary" onClick={save} disabled={saving}>{saving ? 'กำลังบันทึก...' : 'บันทึก'}</button>
        </>}
      >
        <ProvincePicker value={draft} onChange={setDraft} />
        <p className="text-sm text-secondary" style={{ marginTop: 8 }}>เลือกได้หลายจังหวัด เว้นว่างไว้ถ้าไม่ต้องการระบุ</p>
      </Modal>
    </>
  )
}
