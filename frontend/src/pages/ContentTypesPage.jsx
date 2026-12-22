import { useState, useEffect } from 'react'
import toast from 'react-hot-toast'
import { useApi } from '../hooks/useApi'
import { useCompany } from '../contexts/CompanyContext'
import Modal from '../components/ui/Modal'
import AdminPage, { AdminCard, AdminSearch } from '../components/ui/AdminPage'

export default function ContentTypesPage() {
  const [items, setItems] = useState([])
  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editItem, setEditItem] = useState(null)
  const [name, setName] = useState('')
  const [selected, setSelected] = useState([])          // ids ticked for merge
  const [showMerge, setShowMerge] = useState(false)
  const [mergeTarget, setMergeTarget] = useState('')
  const { selectedCompany, loading: companyLoading } = useCompany()
  const api = useApi()

  const load = async () => {
    try {
      const res = await api.get('/master/content-types.php')
      setItems(res.data || [])
      setSelected([])
    } catch (e) { toast.error(e.message) }
  }

  useEffect(() => { if (!companyLoading) load() }, [companyLoading])

  const q = search.trim().toLowerCase()
  const filtered = q ? items.filter(i => i.name.toLowerCase().includes(q)) : items

  const selectedItems = items.filter(i => selected.includes(i.id))
  const selectedClips = selectedItems.reduce((sum, i) => sum + Number(i.usage_count || 0), 0)
  const allVisibleTicked = filtered.length > 0 && filtered.every(i => selected.includes(i.id))
  const toggle = (id) => setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  const toggleAllVisible = () => {
    const ids = filtered.map(i => i.id)
    setSelected(prev => allVisibleTicked ? prev.filter(id => !ids.includes(id)) : [...new Set([...prev, ...ids])])
  }

  const openMerge = () => {
    // Default target = the most-used selected type
    const top = [...selectedItems].sort((a, b) => Number(b.usage_count) - Number(a.usage_count))[0]
    setMergeTarget(top ? top.name : '')
    setShowMerge(true)
  }

  const handleMerge = async () => {
    const target = mergeTarget.trim()
    if (!target || selected.length === 0) return
    try {
      const res = await api.post('/master/content-types.php', { action: 'merge', ids: selected, target_name: target })
      toast.success(res.message || 'รวมประเภทสำเร็จ')
      setShowMerge(false)
      load()
    } catch (e) { toast.error(e.message) }
  }

  const openAdd = () => { setEditItem(null); setName(''); setShowModal(true) }
  const openEdit = (item) => { setEditItem(item); setName(item.name); setShowModal(true) }

  const handleSubmit = async () => {
    const n = name.trim()
    if (!n) return
    try {
      if (editItem) {
        await api.put('/master/content-types.php', { id: editItem.id, name: n })
        toast.success('แก้ไขประเภทสำเร็จ')
      } else {
        await api.post('/master/content-types.php', { name: n })
        toast.success('เพิ่มประเภทสำเร็จ')
      }
      setShowModal(false)
      load()
    } catch (e) { toast.error(e.message) }
  }

  const handleDelete = async (item) => {
    const warn = Number(item.usage_count) > 0
      ? `\n\nมีผลงาน ${item.usage_count} ชิ้นใช้ประเภทนี้อยู่ (ผลงานเดิมไม่หาย แต่จะเลือกประเภทนี้ตอนอัปโหลดไม่ได้อีก)`
      : ''
    if (!confirm(`ยืนยันลบประเภท "${item.name}" ?${warn}`)) return
    try {
      await api.del('/master/content-types.php', { id: item.id })
      toast.success('ลบสำเร็จ')
      load()
    } catch (e) { toast.error(e.message) }
  }

  return (
    <AdminPage
      title="ประเภทคอนเทนต์"
      desc={`หมวดที่พนักงานเลือกตอนอัปโหลด${selectedCompany ? ` · เฉพาะบริษัท ${selectedCompany.name}` : ''}`}
      actions={<button className="btn btn--primary" onClick={openAdd}>เพิ่มประเภท</button>}
      toolbar={<>
        <AdminSearch value={search} onChange={setSearch} placeholder="ค้นหาประเภท" />
        <span className="bo-toolbar__count">{filtered.length.toLocaleString()} จาก {items.length.toLocaleString()} ประเภท</span>
      </>}
    >
      {selected.length > 0 && (
        <div className="bo-selbar">
          <span>เลือก <b>{selected.length}</b> ประเภท · ผลงานรวม <b>{selectedClips.toLocaleString()}</b> ชิ้น</span>
          <div className="bo-selbar__actions">
            <button className="btn btn--primary btn--sm" onClick={openMerge}>รวมเป็นประเภทเดียว</button>
            <button className="btn btn--secondary btn--sm" onClick={() => setSelected([])}>ยกเลิกที่เลือก</button>
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="empty-state">
          <h3 className="empty-state__title">{items.length === 0 ? 'ยังไม่มีประเภทคอนเทนต์' : 'ไม่พบประเภทที่ค้นหา'}</h3>
          <p className="empty-state__desc">{items.length === 0 ? 'กดปุ่ม "เพิ่มประเภท" เพื่อเริ่มต้น — พนักงานจะเลือกได้เฉพาะประเภทที่อยู่ในหน้านี้' : ''}</p>
        </div>
      ) : (
        <AdminCard>
          <table className="data-table bo-table">
            <thead>
              <tr>
                <th style={{ width: '44px', textAlign: 'center' }}>
                  <input type="checkbox" checked={allVisibleTicked} onChange={toggleAllVisible} title="เลือกทั้งหมดที่แสดง" />
                </th>
                <th style={{ width: '60px' }}>#</th>
                <th>ชื่อประเภท</th>
                <th style={{ width: '140px', textAlign: 'right' }}>ผลงานที่ใช้</th>
                <th style={{ width: '160px' }}>วันที่สร้าง</th>
                <th style={{ width: '160px' }}></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item, idx) => (
                <tr key={item.id} className={selected.includes(item.id) ? 'is-selected' : undefined}>
                  <td style={{ textAlign: 'center' }}>
                    <input type="checkbox" checked={selected.includes(item.id)} onChange={() => toggle(item.id)} />
                  </td>
                  <td>{idx + 1}</td>
                  <td><span className="font-bold">{item.name}</span></td>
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

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editItem ? 'แก้ไขประเภทคอนเทนต์' : 'เพิ่มประเภทคอนเทนต์'}
        footer={<>
          <button className="btn btn--primary" onClick={handleSubmit} disabled={!name.trim() || api.loading}>{api.loading ? '...' : editItem ? 'บันทึก' : 'เพิ่ม'}</button>
          <button className="btn btn--secondary" onClick={() => setShowModal(false)}>ยกเลิก</button>
        </>}
      >
        <div className="form-group">
          <label className="form-label">ชื่อประเภท *</label>
          <input type="text" className="form-input" value={name} onChange={e => setName(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') handleSubmit() }}
            placeholder="เช่น คลิปขาย, ให้ความรู้, รีวิว..." autoFocus />
          {editItem && Number(editItem.usage_count) > 0 && (
            <p className="text-sm text-secondary" style={{ marginTop: 6 }}>
              เปลี่ยนชื่อแล้ว ผลงาน {editItem.usage_count} ชิ้นที่ใช้ประเภทนี้จะเปลี่ยนชื่อตามให้อัตโนมัติ
            </p>
          )}
        </div>
      </Modal>

      <Modal isOpen={showMerge} onClose={() => setShowMerge(false)} title="รวมประเภทคอนเทนต์"
        footer={<>
          <button className="btn btn--primary" onClick={handleMerge} disabled={!mergeTarget.trim() || api.loading}>{api.loading ? '...' : `รวม (${selectedClips.toLocaleString()} ผลงาน)`}</button>
          <button className="btn btn--secondary" onClick={() => setShowMerge(false)}>ยกเลิก</button>
        </>}
      >
        <div className="form-group">
          <label className="form-label">ประเภทที่จะถูกรวม ({selectedItems.length})</label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, maxHeight: 160, overflowY: 'auto' }}>
            {selectedItems.map(i => (
              <span key={i.id} className="yt-tag">
                {i.name} <span className="text-secondary">({Number(i.usage_count || 0)})</span>
              </span>
            ))}
          </div>
        </div>
        <div className="form-group">
          <label className="form-label">รวมเป็นชื่อ *</label>
          <input type="text" className="form-input" list="ct-merge-targets" value={mergeTarget}
            onChange={e => setMergeTarget(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') handleMerge() }}
            placeholder="เลือกชื่อที่มีอยู่ หรือพิมพ์ชื่อใหม่" autoFocus />
          <datalist id="ct-merge-targets">
            {items.map(i => <option key={i.id} value={i.name} />)}
          </datalist>
          <p className="text-sm text-secondary" style={{ marginTop: 6 }}>
            ผลงานทั้ง {selectedClips.toLocaleString()} ชิ้นจะเปลี่ยนเป็นประเภท "{mergeTarget.trim() || '…'}"
            {mergeTarget.trim() && !items.some(i => i.name === mergeTarget.trim()) && ' (สร้างประเภทใหม่ให้อัตโนมัติ)'}
            {' '}และประเภทเดิมที่เลือกจะถูกลบออกจากรายการ
          </p>
        </div>
      </Modal>
    </AdminPage>
  )
}
