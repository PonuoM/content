import { useState, useEffect } from 'react'
import toast from 'react-hot-toast'
import { useApi } from '../hooks/useApi'
import { useCompany } from '../contexts/CompanyContext'
import Modal from '../components/ui/Modal'
import AdminPage, { AdminCard, AdminSearch } from '../components/ui/AdminPage'

export default function ProductsPage() {
  const [items, setItems] = useState([])
  const [plants, setPlants] = useState([])
  const [showModal, setShowModal] = useState(false)
  const [editItem, setEditItem] = useState(null)
  const [form, setForm] = useState({ name: '', plant_ids: [] })
  const [filterPlant, setFilterPlant] = useState('')
  const [expandedId, setExpandedId] = useState(null)
  const [search, setSearch] = useState('')
  const { showPlantField, selectedCompany, loading: companyLoading } = useCompany()
  const api = useApi()

  const fetchAll = async () => {
    try {
      const [productsRes, plantsRes] = await Promise.all([
        api.get('/master/products.php'),
        api.get('/master/plants.php'),
      ])
      setItems(productsRes.data || [])
      setPlants(plantsRes.data || [])
    } catch (e) { toast.error(e.message) }
  }

  useEffect(() => { if (!companyLoading) fetchAll() }, [companyLoading])

  // Filter: show products that have the selected plant in their plants array
  const q = search.trim().toLowerCase()
  const filtered = items
    .filter(i => !filterPlant || (i.plants || []).some(p => String(p.id) === filterPlant))
    .filter(i => !q || i.name.toLowerCase().includes(q))

  const handleSubmit = async () => {
    if (!form.name.trim()) return
    try {
      if (editItem) {
        await api.put('/master/products.php', { id: editItem.id, name: form.name.trim(), plant_ids: form.plant_ids })
        toast.success('แก้ไขสินค้าสำเร็จ')
      } else {
        await api.post('/master/products.php', { name: form.name.trim(), plant_ids: form.plant_ids })
        toast.success('เพิ่มสินค้าสำเร็จ')
      }
      setShowModal(false); setEditItem(null); setForm({ name: '', plant_ids: [] }); fetchAll()
    } catch (e) { toast.error(e.message) }
  }

  const handleDelete = async (item) => {
    const uses = Number(item.usage_count) || 0
    const warn = uses ? `

มีผลงาน ${uses} ชิ้นใช้สินค้านี้อยู่ (ผลงานเดิมไม่หาย แต่จะเลือกสินค้านี้ตอนอัปโหลดไม่ได้อีก)` : ''
    if (!confirm(`ยืนยันลบสินค้า "${item.name}" ?${warn}`)) return
    try {
      await api.del('/master/products.php', { id: item.id })
      toast.success('ลบสำเร็จ')
      fetchAll()
    } catch (e) { toast.error(e.message) }
  }

  const openEdit = (item) => {
    setEditItem(item)
    setForm({ name: item.name, plant_ids: (item.plants || []).map(p => p.id) })
    setShowModal(true)
  }

  const togglePlant = (plantId) => {
    setForm(prev => ({
      ...prev,
      plant_ids: prev.plant_ids.includes(plantId)
        ? prev.plant_ids.filter(id => id !== plantId)
        : [...prev.plant_ids, plantId]
    }))
  }

  const PlantBadges = ({ productPlants, productId }) => {
    const isExpanded = expandedId === productId
    const maxShow = 3
    const show = isExpanded ? productPlants : productPlants.slice(0, maxShow)
    const remaining = productPlants.length - maxShow

    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center' }}>
        {show.map(p => (
          <span key={p.id} style={{ padding: '2px 8px', borderRadius: '12px', background: 'rgba(0,0,0,.05)', color: 'var(--ink)', fontSize: '0.8rem' }}>
            {p.name}
          </span>
        ))}
        {!isExpanded && remaining > 0 && (
          <button
            className="btn btn--ghost btn--sm"
            style={{ fontSize: '0.75rem', padding: '2px 6px', color: 'var(--text-secondary)' }}
            onClick={(e) => { e.stopPropagation(); setExpandedId(productId) }}
          >
            +{remaining} อื่นๆ
          </button>
        )}
        {isExpanded && productPlants.length > maxShow && (
          <button
            className="btn btn--ghost btn--sm"
            style={{ fontSize: '0.75rem', padding: '2px 6px', color: 'var(--text-secondary)' }}
            onClick={(e) => { e.stopPropagation(); setExpandedId(null) }}
          >
            ย่อ
          </button>
        )}
        {productPlants.length === 0 && <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>-</span>}
      </div>
    )
  }

  return (
    <AdminPage
      title="สินค้า"
      desc={`สินค้าที่พนักงานเลือกตอนอัปโหลด${selectedCompany ? ` · เฉพาะบริษัท ${selectedCompany.name}` : ''}`}
      actions={<button className="btn btn--primary" onClick={() => { setEditItem(null); setForm({ name: '', plant_ids: [] }); setShowModal(true) }}>เพิ่มสินค้า</button>}
      toolbar={<>
        <AdminSearch value={search} onChange={setSearch} placeholder="ค้นหาสินค้า" />
        <span className="bo-toolbar__count">{filtered.length.toLocaleString()} จาก {items.length.toLocaleString()} รายการ</span>
        {showPlantField && plants.length > 0 && (
          <div className="yt-chiprow bo-toolbar__chips">
            <button className={`yt-chip${!filterPlant ? ' active' : ''}`} onClick={() => setFilterPlant('')}>ทุกพืช</button>
            {plants.map(p => (
              <button key={p.id} className={`yt-chip${filterPlant === String(p.id) ? ' active' : ''}`} onClick={() => setFilterPlant(String(p.id))}>{p.name}</button>
            ))}
          </div>
        )}
      </>}
    >
      {filtered.length === 0 ? (
        <div className="empty-state">
          <h3 className="empty-state__title">{items.length === 0 ? 'ยังไม่มีสินค้า' : 'ไม่พบสินค้าที่ค้นหา'}</h3>
          <p className="empty-state__desc">{items.length === 0 ? 'กดปุ่ม "เพิ่มสินค้า" เพื่อเริ่มต้น — พนักงานจะเลือกได้เฉพาะสินค้าที่อยู่ในหน้านี้' : ''}</p>
        </div>
      ) : (
        <AdminCard>
          <table className="data-table bo-table">
            <thead>
              <tr>
                <th style={{ width: '60px' }}>#</th>
                <th>ชื่อสินค้า</th>
                {showPlantField && <th>พืช</th>}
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
                  {showPlantField && <td><PlantBadges productPlants={item.plants || []} productId={item.id} /></td>}
                  <td style={{ textAlign: 'right' }} className="text-sm">{Number(item.usage_count || 0).toLocaleString()} ชิ้น</td>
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

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editItem ? 'แก้ไขสินค้า' : 'เพิ่มสินค้า'}
        footer={<>
          <button className="btn btn--primary" onClick={handleSubmit} disabled={!form.name.trim() || api.loading}>{api.loading ? '...' : editItem ? 'บันทึก' : 'เพิ่ม'}</button>
          <button className="btn btn--secondary" onClick={() => setShowModal(false)}>ยกเลิก</button>
        </>}
      >
        <div className="form-group">
          <label className="form-label">ชื่อสินค้า *</label>
          <input type="text" className="form-input" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="เช่น ปุ๋ยสูตร X, สารกำจัดศัตรูพืช..." autoFocus />
        </div>
        {showPlantField && (
          <div className="form-group">
            <label className="form-label">พืชที่เกี่ยวข้อง (เลือกได้หลายรายการ)</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '4px' }}>
              {plants.map(p => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => togglePlant(p.id)}
                  style={{
                    padding: '6px 14px',
                    borderRadius: '20px',
                    border: 'none',
                    background: form.plant_ids.includes(p.id) ? 'var(--ink)' : 'rgba(0,0,0,.05)',
                    color: form.plant_ids.includes(p.id) ? 'var(--on-ink)' : 'var(--ink)',
                    cursor: 'pointer',
                    fontSize: '0.85rem',
                    fontWeight: form.plant_ids.includes(p.id) ? '600' : '400',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {form.plant_ids.includes(p.id) ? '✓ ' : ''}{p.name}
                </button>
              ))}
            </div>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
              ไม่เลือก = ใช้ได้กับทุกพืช
            </p>
          </div>
        )}
      </Modal>
    </AdminPage>
  )
}
