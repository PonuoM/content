import { useState } from 'react'
import toast from 'react-hot-toast'
import Modal from '../ui/Modal'
import MultiPicker, { idList } from '../ui/MultiPicker'
import { useApi } from '../../hooks/useApi'
import { useCompany } from '../../contexts/CompanyContext'

const idsOf = (csv, single) => { const l = idList(csv); return l.length ? l : idList(single) }

/** Keep the work's current picks visible even when that plant/product is no longer active in the master list. */
function withCurrent(list, ids, namesCsv) {
  const names = String(namesCsv || '').split(', ')
  const extra = ids.map((id, i) => ({ id, name: names[i] }))
    .filter(o => o.name && !list.some(x => String(x.id) === String(o.id)))
  return extra.length ? [...list, ...extra] : list
}

/** "พืช / สินค้า" value with an edit dialog (several of each). onSaved({ plant_ids, plant_name, product_ids, product_name, ... }). */
export default function PlantProductField({ content, canEdit, onSaved }) {
  const api = useApi()
  const { showPlantField } = useCompany()
  const [open, setOpen] = useState(false)
  const [plants, setPlants] = useState([])
  const [products, setProducts] = useState([])
  const [draftPlants, setDraftPlants] = useState([])
  const [draftProducts, setDraftProducts] = useState([])
  const [saving, setSaving] = useState(false)

  const start = e => {
    e?.stopPropagation()
    setDraftPlants(idsOf(content.plant_ids, content.plant_id))
    setDraftProducts(idsOf(content.product_ids, content.product_id))
    setOpen(true)
    if (showPlantField && !plants.length) api.get('/master/plants.php').then(d => setPlants(d.data || [])).catch(() => {})
    if (!products.length) api.get('/master/products.php').then(d => setProducts(d.data || [])).catch(() => {})
  }
  const save = async () => {
    setSaving(true)
    try {
      const body = { id: content.id, product_ids: draftProducts.join(',') }
      if (showPlantField) body.plant_ids = draftPlants.join(',')
      const res = await api.put('/content/list.php', body)
      onSaved?.(res.data || {})
      toast.success('บันทึกแล้ว')
      setOpen(false)
    } catch (e) { toast.error(e.message) }
    setSaving(false)
  }

  const text = showPlantField
    ? `${content.plant_name || '-'} · ${content.product_name || '-'}`
    : (content.product_name || '-')

  return (
    <>
      <span className="pf-field">
        {(content.plant_name || content.product_name) ? <b>{text}</b> : <span className="pf-field__none">ยังไม่ระบุ</span>}
        {canEdit && <button type="button" className="pf-field__edit" onClick={start}>แก้ไข</button>}
      </span>
      <Modal isOpen={open} onClose={() => setOpen(false)} title={showPlantField ? 'พืช / สินค้า' : 'สินค้า'} maxWidth="480px"
        footer={<>
          <button className="btn btn--secondary" onClick={() => setOpen(false)}>ยกเลิก</button>
          <button className="btn btn--primary" onClick={save} disabled={saving}>{saving ? 'กำลังบันทึก...' : 'บันทึก'}</button>
        </>}
      >
        <div onClick={e => e.stopPropagation()} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {showPlantField && (
            <div>
              <div className="text-sm text-secondary" style={{ marginBottom: 6 }}>พืชหลัก</div>
              <MultiPicker options={withCurrent(plants, idsOf(content.plant_ids, content.plant_id), content.plant_name)} value={draftPlants} onChange={setDraftPlants}
                placeholder="เลือกพืช..." morePlaceholder="เพิ่มพืชอื่น" notFoundText="ไม่พบพืชนี้" />
            </div>
          )}
          <div>
            <div className="text-sm text-secondary" style={{ marginBottom: 6 }}>สินค้า</div>
            <MultiPicker options={withCurrent(products, idsOf(content.product_ids, content.product_id), content.product_name)} value={draftProducts} onChange={setDraftProducts}
              placeholder="เลือกสินค้า..." morePlaceholder="เพิ่มสินค้าอื่น" notFoundText="ไม่พบสินค้านี้" />
          </div>
          <p className="text-sm text-secondary" style={{ margin: 0 }}>เลือกได้หลายรายการ อันแรกถือเป็นรายการหลักในรายงาน</p>
        </div>
      </Modal>
    </>
  )
}
