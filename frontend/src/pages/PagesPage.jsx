import Select from '../components/ui/Select'
import { useState, useEffect } from 'react'
import { useApi } from '../hooks/useApi'
import Modal from '../components/ui/Modal'
import AdminPage, { AdminCard, AdminSearch } from '../components/ui/AdminPage'

const platforms = ['Facebook', 'TikTok', 'Instagram', 'YouTube', 'LINE', 'อื่นๆ']

export default function PagesPage() {
  const [items, setItems] = useState([])
  const [showModal, setShowModal] = useState(false)
  const [editItem, setEditItem] = useState(null)
  const [form, setForm] = useState({ name: '', platform: '' })
  const [filterPlatform, setFilterPlatform] = useState('')
  const api = useApi()

  const fetch = async () => {
    try {
      const data = await api.get('/master/pages.php')
      setItems(data.data || [])
    } catch {}
  }

  useEffect(() => { fetch() }, [])

  const filtered = filterPlatform ? items.filter(i => i.platform === filterPlatform) : items

  const handleSubmit = async () => {
    if (!form.name.trim()) return
    try {
      if (editItem) {
        await api.put('/master/pages.php', { id: editItem.id, name: form.name, platform: form.platform })
      } else {
        await api.post('/master/pages.php', { name: form.name, platform: form.platform })
      }
      setShowModal(false); setEditItem(null); setForm({ name: '', platform: '' }); fetch()
    } catch {}
  }

  const handleDelete = async (item) => {
    if (!confirm(`ยืนยันลบ "${item.name}" ?`)) return
    try {
      await api.del('/master/pages.php', { id: item.id })
      fetch()
    } catch (e) { alert(e.message) }
  }

  const openEdit = (item) => {
    setEditItem(item)
    setForm({ name: item.name, platform: item.platform || '' })
    setShowModal(true)
  }

  const platformIcon = (p) => {
    const icons = { Facebook: '', TikTok: '', Instagram: '', YouTube: '▶️', LINE: '' }
    return icons[p] || ''
  }

  return (
    <AdminPage
      title="เพจ"
      desc={'เพจและช่องทางที่ใช้นำผลงานไปทดสอบ'}
      actions={<button className="btn btn--primary" onClick={() => { setEditItem(null); setForm({ name: '', platform: '' }); setShowModal(true) }}>เพิ่มเพจ</button>}
      toolbar={<>
        <div className="yt-chiprow">
          <button className={`yt-chip${!filterPlatform ? ' active' : ''}`} onClick={() => setFilterPlatform('')}>ทุกแพลตฟอร์ม</button>
          {platforms.map(p => (
            <button key={p} className={`yt-chip${filterPlatform === p ? ' active' : ''}`} onClick={() => setFilterPlatform(p)}>{p}</button>
          ))}
        </div>
        <span className="bo-toolbar__count">{filtered.length.toLocaleString()} เพจ</span>
      </>}
    >
      {filtered.length === 0 ? (
        <div className="empty-state">
          <h3 className="empty-state__title">ยังไม่มีเพจ</h3>
          <p className="empty-state__desc">กดปุ่ม "เพิ่มเพจ" เพื่อเริ่มต้น</p>
        </div>
      ) : (
        <AdminCard>
          <table className="data-table bo-table">
            <thead>
              <tr>
                <th style={{ width: '60px' }}>#</th>
                <th>ชื่อเพจ</th>
                <th style={{ width: '140px' }}>แพลตฟอร์ม</th>
                <th style={{ width: '160px' }}>วันที่สร้าง</th>
                <th style={{ width: '160px' }}></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item, idx) => (
                <tr key={item.id} className="yt-row">
                  <td>{idx + 1}</td>
                  <td><span className="font-bold">{item.name}</span></td>
                  <td>
                    <span>{item.platform || '-'}</span>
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

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editItem ? 'แก้ไขเพจ' : 'เพิ่มเพจ'}
        footer={<>
          <button className="btn btn--primary" onClick={handleSubmit} disabled={!form.name.trim() || api.loading}>{api.loading ? '...' : editItem ? 'บันทึก' : 'เพิ่ม'}</button>
          <button className="btn btn--secondary" onClick={() => setShowModal(false)}>ยกเลิก</button>
        </>}
      >
        <div className="form-group">
          <label className="form-label">ชื่อเพจ *</label>
          <input type="text" className="form-input" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="เช่น เพจหลักบริษัท, TikTok Official..." autoFocus />
        </div>
        <div className="form-group">
          <label className="form-label">แพลตฟอร์ม</label>
          <Select className="form-select" value={form.platform} onChange={e => setForm(p => ({ ...p, platform: e.target.value }))}>
            <option value="">เลือกแพลตฟอร์ม</option>
            {platforms.map(p => <option key={p} value={p}>{p}</option>)}
          </Select>
        </div>
      </Modal>
    </AdminPage>
  )
}
