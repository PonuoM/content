import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useApi } from '../hooks/useApi'
import { useCompany } from '../contexts/CompanyContext'
import { Avatar, timeAgo, compactNumber, WORK_TYPE_LABEL, STATUS_LABEL, IdChip } from '../lib/yt'

function Thumb({ item }) {
  const [err, setErr] = useState(false)
  const src = item.thumbnail_url
  return (
    <div className="gal-row__thumb">
      {src && !err ? <img src={src} alt="" loading="lazy" onError={() => setErr(true)} /> : <span>{WORK_TYPE_LABEL[item.work_type]}</span>}
      <span className="yt-card__badge">{WORK_TYPE_LABEL[item.work_type]}</span>
    </div>
  )
}

/** YouTube playlist page: info panel on the left, numbered list of works on the right. */
export default function GalleryPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const api = useApi()
  const { loading: companyLoading } = useCompany()
  const [g, setG] = useState(null)
  const [items, setItems] = useState(null)
  const [notFound, setNotFound] = useState(false)
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({ name: '', description: '' })
  const [coverErr, setCoverErr] = useState(false)

  const load = () => {
    api.get(`/content/galleries.php?id=${id}`).then(d => { setG(d.data); setForm({ name: d.data.name, description: d.data.description || '' }) })
      .catch(() => setNotFound(true))
    api.get(`/content/list.php?gallery_id=${id}&sort=gallery&limit=50`).then(d => setItems(d.data?.items || [])).catch(() => setItems([]))
  }
  useEffect(() => { if (!companyLoading) load() }, [id, companyLoading])

  const save = async () => {
    if (!form.name.trim()) return toast.error('กรุณาตั้งชื่อแกลเลอรี่')
    try {
      await api.put('/content/galleries.php', { id: g.id, name: form.name.trim(), description: form.description })
      setG(x => ({ ...x, name: form.name.trim(), description: form.description }))
      setEditing(false)
      toast.success('บันทึกแล้ว')
    } catch (e) { toast.error(e.message) }
  }

  const remove = async () => {
    if (!confirm(`ลบแกลเลอรี่ "${g.name}"?\nผลงานข้างในไม่ถูกลบ ยังอยู่ครบ`)) return
    try {
      await api.del('/content/galleries.php', { id: g.id })
      toast.success('ลบแกลเลอรี่แล้ว')
      navigate(-1)
    } catch (e) { toast.error(e.message) }
  }

  const takeOut = async (item) => {
    try {
      await api.post('/content/galleries.php', { action: 'remove', gallery_id: g.id, content_id: item.id })
      setItems(list => list.filter(x => x.id !== item.id))
      setG(x => ({ ...x, item_count: x.item_count - 1 }))
      toast.success('นำออกแล้ว')
    } catch (e) { toast.error(e.message) }
  }

  if (notFound) {
    return (
      <div className="empty-state">
        <h3 className="empty-state__title">ไม่พบแกลเลอรี่นี้</h3>
        <Link to="/all-clips" className="btn btn--primary" style={{ marginTop: '1rem' }}>กลับไปหน้าผลงานทั้งหมด</Link>
      </div>
    )
  }

  // Whole gallery as one ZIP (streamed by the server). Pre-flight first so a too-big or empty
  // gallery gets a clear message instead of a broken download.
  const [zipping, setZipping] = useState(false)
  const downloadAll = async () => {
    setZipping(true)
    try {
      const r = await api.get(`/content/gallery-zip.php?id=${id}&check=1`)
      const c = r.data || {}
      if (!c.count) { toast.error('แกลเลอรี่นี้ไม่มีไฟล์ให้ดาวน์โหลด'); return }
      if (c.too_big) { toast.error('แกลเลอรี่ใหญ่เกิน 3.8 GB — กรุณาดาวน์โหลดทีละไฟล์'); return }
      const cid = localStorage.getItem('selected_company_id')
      const a = document.createElement('a')
      a.href = `/backend/content/gallery-zip.php?id=${id}${cid ? `&company_id=${cid}` : ''}`
      document.body.appendChild(a); a.click(); a.remove()
      const mb = c.total_size / 1048576
      toast.success(`เริ่มดาวน์โหลด ${c.count} ไฟล์ (${mb >= 1024 ? (mb / 1024).toFixed(1) + ' GB' : Math.max(1, Math.round(mb)) + ' MB'})${c.missing ? ` · ข้าม ${c.missing} ชิ้นที่ไม่มีไฟล์` : ''}`)
    } catch (e) { toast.error(e.message || 'ดาวน์โหลดไม่สำเร็จ') }
    finally { setZipping(false) }
  }

  const first = items?.[0]
  const cover = g?.cover_url && !coverErr ? g.cover_url : null

  return (
    <div className="gal-page">
      <aside className="gal-hero">
        {cover && <img className="gal-hero__bg" src={cover} alt="" aria-hidden="true" />}
        <div className="gal-hero__inner">
          <button className="gal-hero__cover" onClick={() => first && navigate(`/watch/${first.id}?g=${id}`)} disabled={!first}>
            {cover ? <img src={cover} alt="" onError={() => setCoverErr(true)} /> : <div className="gal-card__blank" />}
            {first && <span className="gal-hero__play">▶ เล่นทั้งหมด</span>}
          </button>

          {editing ? (
            <div className="gal-hero__edit">
              <input value={form.name} maxLength={200} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="ชื่อแกลเลอรี่" autoFocus />
              <textarea rows={3} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="คำอธิบาย (ไม่ใส่ก็ได้)" />
              <div className="gal-hero__btns">
                <button className="gal-hero__btn" onClick={() => setEditing(false)}>ยกเลิก</button>
                <button className="gal-hero__btn gal-hero__btn--solid" onClick={save}>บันทึก</button>
              </div>
            </div>
          ) : (
            <>
              <h1 className="gal-hero__title">{g?.name || ' '}</h1>
              {g && (
                <Link to={`/channel/${g.owner_id}`} className="gal-hero__owner">
                  <Avatar name={g.owner_name} src={g.owner_avatar} size={24} />
                  <span>{g.owner_name}</span>
                </Link>
              )}
              {g && <div className="gal-hero__meta">แกลเลอรี่ · {g.item_count} รายการ · อัปเดต{timeAgo(g.updated_at)}</div>}
              {g?.description && <p className="gal-hero__desc">{g.description}</p>}
              <div className="gal-hero__btns">
                <button className="gal-hero__btn gal-hero__btn--solid" disabled={!first} onClick={() => first && navigate(`/watch/${first.id}?g=${id}`)}>▶ เล่นทั้งหมด</button>
                <button className="gal-hero__btn" disabled={!items?.length || zipping} onClick={downloadAll}>
                  {zipping ? 'กำลังเตรียมไฟล์...' : 'ดาวน์โหลดทั้งหมด'}
                </button>
                {g?.can_edit && <button className="gal-hero__btn" onClick={() => setEditing(true)}>แก้ไข</button>}
                {g?.can_edit && <button className="gal-hero__btn" onClick={remove}>ลบ</button>}
              </div>
            </>
          )}
        </div>
      </aside>

      <div className="gal-list">
        {items === null ? [...Array(5)].map((_, i) => <div key={i} className="gal-row"><div className="gal-row__thumb yt-skeleton" /></div>)
          : items.length === 0 ? (
            <div className="gal-empty">
              <p>ยังไม่มีผลงานในแกลเลอรี่นี้</p>
              <p className="ins-muted">เปิดผลงานที่ต้องการ แล้วกด "บันทึก" เพื่อเพิ่มเข้าแกลเลอรี่ หรือเลือกแกลเลอรี่ตอนอัปโหลด</p>
            </div>
          ) : items.map((item, i) => (
            <div key={item.id} className="gal-row" role="button" tabIndex={0}
              onClick={() => navigate(`/watch/${item.id}?g=${id}`)} onKeyDown={e => { if (e.key === 'Enter') navigate(`/watch/${item.id}?g=${id}`) }}>
              <span className="gal-row__num">{i + 1}</span>
              <Thumb item={item} />
              <div className="gal-row__text">
                <div className="gal-row__title"><IdChip id={item.id} /> {item.auto_name}</div>
                <div className="gal-row__meta">{item.creator_name} · {compactNumber(item.view_count)} ครั้ง · {timeAgo(item.created_at)}</div>
                <span className={`yt-card__status yt-card__status--${item.status} gal-row__status`}>{STATUS_LABEL[item.status]}</span>
              </div>
              {g?.can_edit && (
                <button className="gal-row__remove" title="นำออกจากแกลเลอรี่" onClick={e => { e.stopPropagation(); takeOut(item) }}>นำออก</button>
              )}
            </div>
          ))}
      </div>
    </div>
  )
}
