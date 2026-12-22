import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { PlatformBadges } from '../../lib/platforms'
import { clipTime, Highlight } from './TranscriptPanel'
import { TagLinks } from './TagsField'
import { Avatar, timeAgo, compactNumber, fileSrcOf, formatDuration, WORK_TYPE_LABEL, STATUS_LABEL, IdChip } from '../../lib/yt'

const placeholderSvg = (label, bg = '#1e293b', fg = 'rgba(255,255,255,0.35)') => `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">' +
  `<rect width="640" height="360" fill="${bg}"/>` +
  `<text x="320" y="190" font-family="sans-serif" font-size="28" font-weight="bold" fill="${fg}" text-anchor="middle">${label}</text>` +
  '</svg>'
)}`

/**
 * YouTube-style card.
 * variant="grid"    — thumbnail on top, avatar + title + meta below (home feed)
 * variant="compact" — small thumbnail left, text right ("up next" list)
 */
export default function ContentCard({ content, onClick, variant = 'grid', showCreator = true }) {
  const navigate = useNavigate()
  const goChannel = e => { if (!content.creator_id) return; e.stopPropagation(); navigate(`/channel/${content.creator_id}`) }
  const videoRef = useRef(null)
  const hoverTimer = useRef(null)
  const [previewing, setPreviewing] = useState(false)
  const [thumbError, setThumbError] = useState(false)
  const [videoError, setVideoError] = useState(false)
  const [duration, setDuration] = useState(null)

  const isVideo = content.work_type === 'video'
  const canPreview = isVideo && content.storage !== 'missing' && !videoError
  const fileSrc = fileSrcOf(content)

  // Like YouTube: start the muted preview only after the pointer rests on the card
  const handleMouseEnter = () => {
    if (!canPreview || variant === 'compact') return
    hoverTimer.current = setTimeout(() => setPreviewing(true), 450)
  }
  const handleMouseLeave = () => {
    clearTimeout(hoverTimer.current)
    setPreviewing(false)
  }

  let thumb = content.thumbnail_url
  if (content.work_type === 'image' && !thumb) thumb = fileSrc
  const fallback = content.work_type === 'document'
    ? placeholderSvg('PDF', '#fef3c7', '#92400e')
    : placeholderSvg(isVideo ? '▶' : '')

  const imageCount = content.work_type === 'image' ? Number(content.image_count || 1) : 1
  const badge = isVideo ? (formatDuration(duration) || WORK_TYPE_LABEL.video)
    : imageCount > 1 ? <><StackIcon /> {imageCount} รูป</> : WORK_TYPE_LABEL[content.work_type]

  return (
    <div
      className={`yt-card yt-card--${variant}`}
      onClick={() => onClick?.(content)}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      role="button"
      tabIndex={0}
      onKeyDown={e => { if (e.key === 'Enter') onClick?.(content) }}
    >
      <div className={imageCount > 1 ? 'yt-card__stack' : undefined}>
      <div className={`yt-card__thumb${previewing ? ' is-previewing' : ''}`}>
        <img
          src={thumbError || !thumb ? fallback : thumb}
          alt={content.auto_name}
          loading="lazy"
          onError={() => setThumbError(true)}
        />
        {previewing && (
          <video
            ref={videoRef}
            src={fileSrc}
            muted
            loop
            playsInline
            autoPlay
            preload="metadata"
            onLoadedMetadata={e => setDuration(e.currentTarget.duration)}
            onError={() => { setVideoError(true); setPreviewing(false) }}
          />
        )}
        <span className={`yt-card__status yt-card__status--${content.status}`}>{STATUS_LABEL[content.status] || content.status}</span>
        <span className="yt-card__badge">{badge}</span>
        {Number(content.active_tests) > 0 && (
          <span className="yt-card__live">ทดสอบอยู่ {content.active_tests}</span>
        )}
      </div>
      </div>

      <div className="yt-card__body">
        {variant === 'grid' && showCreator && (
          <span className="yt-card__avatar-link" role="link" tabIndex={-1} title={`ไปที่ช่อง ${content.creator_name || ''}`} onClick={goChannel}>
            <Avatar name={content.creator_name} src={content.creator_avatar} size={36} />
          </span>
        )}
        <div className="yt-card__text">
          <h3 className="yt-card__title" title={content.auto_name}>{content.auto_name}</h3>
          {showCreator && <div className="yt-card__channel"><span className="yt-card__channel-link" role="link" onClick={goChannel}>{content.creator_name || 'ไม่ระบุ'}</span></div>}
          <div className="yt-card__meta">
            <IdChip id={content.id} />
            <span className="yt-card__views" title={`ดู ${Number(content.view_count || 0).toLocaleString('th-TH')} ครั้ง`}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M7 4.5v15l12.5-7.5z" /></svg>
              {compactNumber(content.view_count)}
            </span>
            <span>{timeAgo(content.created_at)}</span>
            {Number(content.download_count) > 0 && <span>ทดสอบ {content.download_count} ครั้ง</span>}
          </div>
          {content.transcript_hit && (
            <button type="button" className="yt-card__said"
              title="เปิดคลิปตรงจุดที่พูดคำนี้"
              onClick={e => { e.stopPropagation(); navigate(`/watch/${content.id}?t=${Math.round(content.transcript_hit.start * 10) / 10}&q=${encodeURIComponent(content.transcript_hit.q || '')}`) }}>
              <span className="yt-card__said-time">{clipTime(content.transcript_hit.start)}</span>
              <span className="yt-card__said-text"><Highlight text={content.transcript_hit.snippet} q={content.transcript_hit.q || ''} /></span>
              {content.transcript_hit.count > 1 && <span className="yt-card__said-more">+{content.transcript_hit.count - 1}</span>}
            </button>
          )}
          {variant === 'grid' && content.tags && <TagLinks value={content.tags} limit={3} className="tag-links tag-links--card" />}
          {content.platforms && <div className="yt-card__pf"><PlatformBadges value={content.platforms} size={16} /></div>}
          {variant === 'grid' && (content.product_name || content.content_type || content.province) && (
            <div className="yt-card__tags">
              {content.content_type && <span>{content.content_type}</span>}
              {content.product_name && <span>{content.product_name}</span>}
              {content.province && <span>{String(content.province).split(',').join(', ')}</span>}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function StackIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" style={{ verticalAlign: '-1px' }}>
      <rect x="3" y="7" width="14" height="14" rx="2" /><path d="M7 3h12a2 2 0 0 1 2 2v12" />
    </svg>
  )
}
