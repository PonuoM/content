import { useState, useEffect } from 'react'
import { useApi } from '../hooks/useApi'
import Modal from '../components/ui/Modal'
import AdminPage, { AdminCard, AdminSearch } from '../components/ui/AdminPage'

export default function CompaniesPage() {
  const [items, setItems] = useState([])
  const [showModal, setShowModal] = useState(false)
  const [editItem, setEditItem] = useState(null)
  const [form, setForm] = useState({ name: '' })
  const api = useApi()

  const fetchData = async () => {
    try {
      const data = await api.get('/master/companies.php')
      setItems(data.data || [])
    } catch {}
  }

  useEffect(() => { fetchData() }, [])

  const handleSubmit = async () => {
    if (!form.name.trim()) return
    try {
      if (editItem) {
        await api.put(`/master/companies.php?id=${editItem.id}`, { name: form.name })
      } else {
        await api.post('/master/companies.php', { name: form.name })
      }
      setShowModal(false); setEditItem(null); setForm({ name: '' }); fetchData()
    } catch {}
  }

  const handleDelete = async (item) => {
    if (!confirm(`ยืนยันลบบริษัท "${item.name}" ?`)) return
    try {
      await api.del(`/master/companies.php?id=${item.id}`)
      fetchData()
    } catch (e) { alert(e.message) }
  }

  const openEdit = (item) => {
    setEditItem(item)
    setForm({ name: item.name })
    setShowModal(true)
  }

  return (
    <AdminPage
      title="บริษัท"
      desc={`บริษัทในระบบ ${items.length.toLocaleString()} บริษัท · ข้อมูลหลักของแต่ละบริษัทแยกกัน`}
      actions={<button className="btn btn--primary" onClick={() => { setEditItem(null); setForm({ name: '' }); setShowModal(true) }}>เพิ่มบริษัท</button>}
    >
      {items.length === 0 ? (
        <div className="empty-state">
          <h3 className="empty-state__title">ยังไม่มีข้อมูลบริษัท</h3>
          <p className="empty-state__desc">กดปุ่ม "เพิ่มบริษัท" เพื่อเริ่มต้น</p>
        </div>
      ) : (
        <AdminCard>
          <table className="data-table bo-table">
            <thead>
              <tr>
                <th style={{ width: '60px' }}>#</th>
                <th>ชื่อบริษัท</th>
                <th style={{ width: '140px' }}>สถานะ</th>
                <th style={{ width: '160px' }}>วันที่สร้าง</th>
                <th style={{ width: '160px' }}></th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, idx) => (
                <tr key={item.id} className="yt-row">
                  <td>{idx + 1}</td>
                  <td><span className="font-bold">{item.name}</span></td>
                  <td>
                    <span className={`yt-tag ${item.is_active == 1 ? 'yt-tag--on' : 'yt-tag--off'}`}>{item.is_active == 1 ? 'ใช้งาน' : 'ปิดใช้งาน'}</span>
                  </td>
                  <td className="text-sm text-secondary">{item.created_at ? new Date(item.created_at).toLocaleDateString('th-TH') : '-'}</td>
                  <td><div className="yt-row__actions">
                    <button className="btn btn--secondary btn--sm" onClick={() => openEdit(item)}>แก้ไข</button>
                    <button className="btn btn--secondary btn--sm" onClick={() => handleDelete(item)}>ลบ</button></div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </AdminCard>
      )}

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editItem ? 'แก้ไขบริษัท' : 'เพิ่มบริษัท'}
        footer={<>
          <button className="btn btn--primary" onClick={handleSubmit} disabled={!form.name.trim() || api.loading}>{api.loading ? '...' : editItem ? 'บันทึก' : 'เพิ่ม'}</button>
          <button className="btn btn--secondary" onClick={() => setShowModal(false)}>ยกเลิก</button>
        </>}
      >
        <div className="form-group">
          <label className="form-label">ชื่อบริษัท *</label>
          <input type="text" className="form-input" value={form.name} onChange={e => setForm({ name: e.target.value })} placeholder="เช่น Prima49, Hope..." autoFocus />
        </div>
      </Modal>
    </AdminPage>
  )
}
