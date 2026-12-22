import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import GalleryCard from './GalleryCard'
import { useApi } from '../../hooks/useApi'
import { useCompany } from '../../contexts/CompanyContext'

/** Grid of galleries with a "new gallery" control. mine=true → only my own. */
export default function GalleryShelf({ mine = false }) {
  const api = useApi()
  const navigate = useNavigate()
  const { loading: companyLoading } = useCompany()
  const [list, setList] = useState(null)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')

  useEffect(() => {
    if (companyLoading) return
    api.get(`/content/galleries.php${mine ? '?owner=me' : ''}`).then(d => setList(d.data || [])).catch(() => setList([]))
  }, [companyLoading, mine])

  const create = async () => {
    const n = name.trim()
    if (!n) return
    try {
      const r = await api.post('/content/galleries.php', { action: 'create', name: n })
      toast.success('สร้างแกลเลอรี่แล้ว')
      navigate(`/gallery/${r.data.id}`)
    } catch (e) { toast.error(e.message) }
  }

  return (
    <>
      <div className="yt-toolbar">
        <div className="yt-toolbar__title">{mine ? 'แกลเลอรี่ของฉัน' : 'แกลเลอรี่ทั้งหมด'} · {list ? list.length : '–'} รายการ</div>
        <div className="yt-toolbar__actions">
          {creating ? (
            <>
              <input className="gal-new" autoFocus maxLength={200} value={name} placeholder="ชื่อแกลเลอรี่ใหม่"
                onChange={e => setName(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') create(); if (e.key === 'Escape') setCreating(false) }} />
              <button className="yt-pill yt-pill--primary" disabled={!name.trim()} onClick={create}>สร้าง</button>
              <button className="yt-pill" onClick={() => { setCreating(false); setName('') }}>ยกเลิก</button>
            </>
          ) : (
            <button className="yt-pill" onClick={() => setCreating(true)}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              สร้างแกลเลอรี่
            </button>
          )}
        </div>
      </div>

      {list === null ? (
        <div className="yt-grid">{[...Array(4)].map((_, i) => <div key={i} className="yt-card"><div className="yt-card__thumb yt-skeleton" /></div>)}</div>
      ) : list.length === 0 ? (
        <div className="empty-state">
          <h3 className="empty-state__title">ยังไม่มีแกลเลอรี่</h3>
          <p className="empty-state__desc">สร้างแกลเลอรี่ แล้วกด "บันทึก" ในหน้าผลงานเพื่อเพิ่มเข้าไป หรือเลือกแกลเลอรี่ตอนอัปโหลด</p>
        </div>
      ) : (
        <div className="yt-grid">
          {list.map(g => <GalleryCard key={g.id} gallery={g} onClick={() => navigate(`/gallery/${g.id}`)} />)}
        </div>
      )}
    </>
  )
}
