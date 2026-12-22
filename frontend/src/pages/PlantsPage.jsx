import { useState, useEffect } from 'react'
import toast from 'react-hot-toast'
import { useApi } from '../hooks/useApi'
import { useCompany } from '../contexts/CompanyContext'
import Modal from '../components/ui/Modal'
import AdminPage, { AdminCard, AdminSearch } from '../components/ui/AdminPage'

export default function PlantsPage() {
  const [items, setItems] = useState([])
  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editItem, setEditItem] = useState(null)
  const [name, setName] = useState('')
  const { selectedCompany, loading: companyLoading } = useCompany()
  const api = useApi()

  const load = async () => {
    try {
      const res = await api.get('/master/plants.php')
      setItems(res.data || [])
    } catch (e) { toast.error(e.message) }
  }

  useEffect(() => { if (!companyLoading) load() }, [companyLoading])

  const q = search.trim().toLowerCase()
  const filtered = q ? items.filter(i => i.name.toLowerCase().includes(q)) : items

  const openAdd = () => { setEditItem(null); setName(''); setShowModal(true) }
  const openEdit = (item) => { setEditItem(item); setName(item.name); setShowModal(true) }

  const handleSubmit = async () => {
    const n = name.trim()
    if (!n) return
    try {
      if (editItem) {
        await api.put('/master/plants.php', { id: editItem.id, name: n })
        toast.success('แก้ไขพืชสำเร็จ')
      } else {
        await api.post('/master/plants.php', { name: n })
        toast.success('เพิ่มพืชสำเร็จ')
      }
      setShowModal(false)
      load()
    } catch (e) { toast.error(e.message) }
  }

  const handleDelete = async (item) => {
    const uses = Number(item.usage_count) || 0
    const prods = Number(item.product_count) || 0
    const warn = uses || prods
      ? `\n\nตอนนี้มีผลงาน ${uses} ชิ้น / สินค้า ${prods} รายการผูกกับพืชนี้ (ข้อมูลเดิมไม่หาย แต่จะเลือกพืชนี้ตอนอัปโหลดไม่ได้อีก)`
      : ''
    if (!confirm(`ยืนยันลบพืช "${item.name}" ?${warn}`)) return
    try {
      await api.del('/master/plants.php', { id: item.id })
      toast.success('ลบสำเร็จ')
      load()
    } catch (e) { toast.error(e.message) }
  }

  return (
    <AdminPage
      title="พืช"
      desc={`รายชื่อพืชที่ผลงานและสินค้าอ้างถึง${selectedCompany ? ` · เฉพาะบริษัท ${selectedCompany.name}` : ''}`}
      actions={<button className="btn btn--primary" onClick={openAdd}>เพิ่มพืช</button>}
      toolbar={<>
        <AdminSearch value={search} onChange={setSearch} placeholder="ค้นหาพืช" />
        <span className="bo-toolbar__count">{`${filtered.length.toLocaleString()} จาก ${items.length.toLocaleString()} ชนิด`}</span>
      </>}
    >
      {filtered.length === 0 ? (
        <div className="empty-state">
          <h3 className="empty-state__title">{items.length === 0 ? 'ยังไม่มีข้อมูลพืช' : 'ไม่พบพืชที่ค้นหา'}</h3>
          <p className="empty-state__desc">{items.length === 0 ? 'กดปุ่ม "เพิ่มพืช" เพื่อเริ่มต้น — พนักงานจะเลือกได้เฉพาะพืชที่อยู่ในหน้านี้' : ''}</p>
        </div>
      ) : (
        <AdminCard>
          <table className="data-table bo-table">
            <thead>
              <tr>
                <th style={{ width: '60px' }}>#</th>
                <th>ชื่อพืช</th>
                <th style={{ width: '120px', textAlign: 'right' }}>สินค้า</th>
                <th style={{ width: '120px', textAlign: 'right' }}>ผลงานที่ใช้</th>
                <th style={{ width: '160px' }}>วันที่สร้าง</th>
                <th style={{ width: '160px' }}></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item, idx) => (
                <tr key={item.id} className="yt-row">
                  <td>{idx + 1}</td>
                  <td><span className="font-bold">{item.name}</span></td>
                  <td style={{ textAlign: 'right' }} className="text-sm">{Number(item.product_count || 0).toLocaleString()} รายการ</td>
                  <td style={{ textAlign: 'right' }} className="text-sm">{Number(item.usage_count || 0).toLocaleString()} ชิ้น</td>
                  <td className="text-sm text-secondary">{item.created_at ? new Date(item.created_at).toLocaleDateString('th-TH') : '-'}</td>
                  <td><div className="yt-row__actions">
                    <button className="btn btn--secondary btn--sm" title="แก้ไข" onClick={() => openEdit(item)}>แก้ไข</button>
                    <button className="btn btn--secondary btn--sm" title="ลบ" onClick={() => handleDelete(item)}>ลบ</button></div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </AdminCard>
      )}

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editItem ? 'แก้ไขพืช' : 'เพิ่มพืช'}
        footer={<>
          <button className="btn btn--primary" onClick={handleSubmit} disabled={!name.trim() || api.loading}>{api.loading ? '...' : editItem ? 'บันทึก' : 'เพิ่ม'}</button>
          <button className="btn btn--secondary" onClick={() => setShowModal(false)}>ยกเลิก</button>
        </>}
      >
        <div className="form-group">
          <label className="form-label">ชื่อพืช *</label>
          <input type="text" className="form-input" value={name} onChange={e => setName(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') handleSubmit() }}
            placeholder="เช่น ข้าว, มะม่วง, ยางพารา..." autoFocus />
        </div>
      </Modal>
    </AdminPage>
  )
}
