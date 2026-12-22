import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Avatar, timeAgo } from '../../lib/yt'

const StackIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M4 6h12v2H4zm0 4h12v2H4zm0 4h8v2H4zm12 0v6l5-3z" /></svg>
)

/** YouTube playlist card: stacked thumbnail with an item count, title and owner below. */
export default function GalleryCard({ gallery, onClick }) {
  const [err, setErr] = useState(false)
  const navigate = useNavigate()
  const goChannel = e => { if (!gallery.owner_id) return; e.stopPropagation(); navigate(`/channel/${gallery.owner_id}`) }
  return (
    <div className="yt-card gal-card" role="button" tabIndex={0} onClick={() => onClick?.(gallery)}
      onKeyDown={e => { if (e.key === 'Enter') onClick?.(gallery) }}>
      <div className="gal-card__stack">
        <span className="gal-card__layer gal-card__layer--2" />
        <span className="gal-card__layer gal-card__layer--1" />
        <div className="yt-card__thumb">
          {gallery.cover_url && !err
            ? <img src={gallery.cover_url} alt="" loading="lazy" onError={() => setErr(true)} />
            : <div className="gal-card__blank" />}
          <span className="gal-card__count"><StackIcon /> {gallery.item_count} รายการ</span>
          <span className="gal-card__hover">ดูแกลเลอรี่</span>
        </div>
      </div>
      <div className="yt-card__body">
        <span className="yt-card__avatar-link" role="link" onClick={goChannel}><Avatar name={gallery.owner_name} src={gallery.owner_avatar} size={36} /></span>
        <div className="yt-card__text">
          <h3 className="yt-card__title">{gallery.name}</h3>
          <div className="yt-card__channel"><span className="yt-card__channel-link" role="link" onClick={goChannel}>{gallery.owner_name || 'ไม่ระบุ'}</span> · แกลเลอรี่</div>
          <div className="yt-card__meta">อัปเดต{timeAgo(gallery.updated_at)}</div>
        </div>
      </div>
    </div>
  )
}
