import { useEffect, useRef } from 'react'
// Shared helpers for the YouTube-style UI

// "3 วันที่แล้ว" style relative time
export function timeAgo(dateStr) {
  if (!dateStr) return ''
  const d = new Date(String(dateStr).replace(' ', 'T'))
  const sec = Math.max(0, (Date.now() - d.getTime()) / 1000)
  const steps = [
    [60, 'วินาที'], [60, 'นาที'], [24, 'ชั่วโมง'], [7, 'วัน'], [4.345, 'สัปดาห์'], [12, 'เดือน'], [Infinity, 'ปี'],
  ]
  let v = sec
  for (const [div, unit] of steps) {
    if (v < div) return unit === 'วินาที' ? 'เมื่อสักครู่' : `${Math.floor(v)} ${unit}ที่แล้ว`
    v /= div
  }
  return ''
}

// 1234 -> "1.2 พัน", 1200000 -> "1.2 ล้าน"
export function compactNumber(n) {
  // Thai units the way YouTube writes them: 1.7 พัน · 9.5 หมื่น · 1.2 แสน · 3.4 ล้าน
  n = Number(n) || 0
  if (n >= 1e3) n = Number(n.toPrecision(2))   // 9,999 → 10,000 → "1 หมื่น", never "10 พัน"
  const unit = (v, d, w) => `${(v / d).toFixed(v / d >= 10 ? 0 : 1).replace(/\.0$/, '')} ${w}`
  if (n >= 1e6) return unit(n, 1e6, 'ล้าน')
  if (n >= 1e5) return unit(n, 1e5, 'แสน')
  if (n >= 1e4) return unit(n, 1e4, 'หมื่น')
  if (n >= 1e3) return unit(n, 1e3, 'พัน')
  return String(n)
}

// Stable colour per creator name, for the round avatar
const AVATAR_COLORS = ['#c62828', '#c2410c', '#b45309', '#15803d', '#0f766e', '#0369a1', '#4f46e5', '#9333ea', '#be185d', '#475569']
export function avatarColor(name = '') {
  let h = 0
  for (const ch of String(name)) h = (h * 31 + ch.codePointAt(0)) >>> 0
  return AVATAR_COLORS[h % AVATAR_COLORS.length]
}

// First letter for the avatar; Thai leading vowels (เ แ โ ใ ไ) are skipped so "เจมส์" shows "จ"
function initialOf(name) {
  const t = String(name || '?').trim().replace(/^[\u0E40-\u0E44]+/, '')
  return Array.from(t)[0] || '?'
}

// users.avatar holds a path relative to /uploads (e.g. "avatars/u3_1700000000.jpg")
export function avatarUrl(rel) {
  if (!rel) return null
  return /^(https?:)?\//.test(rel) ? rel : `/uploads/${rel}`
}

export function Avatar({ name, src, size = 36, onClick, title }) {
  const url = avatarUrl(src)
  return (
    <div
      className={`yt-avatar${onClick ? ' yt-avatar--btn' : ''}`}
      style={{ width: size, height: size, fontSize: size * 0.42, background: url ? 'var(--line)' : avatarColor(name) }}
      title={title || name}
      onClick={onClick}
    >
      {url ? <img src={url} alt="" /> : initialOf(name)}
    </div>
  )
}

// Where the full file is served from
/** Small "#123" reference chip shown before a work's title everywhere. */
export function IdChip({ id, className = '' }) {
  if (id == null || id === '') return null
  return <span className={`id-chip ${className}`.trim()} title={`รหัสอ้างอิง #${id}`}>#{id}</span>
}

export function fileSrcOf(c) {
  if (!c) return null
  if (c.storage === 'drive') return `/backend/content/stream.php?id=${c.view_url}`
  return c.view_url || (c.file_path ? `/uploads/${c.file_path}` : null)
}

export function formatDuration(sec) {
  if (!sec || !isFinite(sec)) return ''
  sec = Math.round(sec)
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60
  const mm = h ? String(m).padStart(2, '0') : String(m)
  return `${h ? h + ':' : ''}${mm}:${String(s).padStart(2, '0')}`
}

export const WORK_TYPE_LABEL = { video: 'วิดีโอ', image: 'ภาพ', document: 'PDF' }
export const STATUS_LABEL = { available: 'ว่าง', testing: 'กำลังทดสอบ', completed: 'ทดสอบแล้ว' }

// MIME → file extension. Direct-to-Drive uploads store file_path = '' in the DB,
// so file_type (the recorded MIME) is the only reliable source for the extension.
const MIME_EXT = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif',
  'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov', 'video/x-msvideo': 'avi',
  'application/pdf': 'pdf',
}
const WORK_TYPE_EXT = { image: 'jpg', video: 'mp4', document: 'pdf' }

export function resolveExt(item) {
  const fromMime = MIME_EXT[(item?.file_type || '').toLowerCase().split(';')[0].trim()]
  if (fromMime) return fromMime
  const path = item?.file_path || ''
  const fromPath = path.includes('.') ? path.split('.').pop().toLowerCase() : ''
  if (/^[a-z0-9]{2,4}$/.test(fromPath)) return fromPath
  return WORK_TYPE_EXT[item?.work_type] || 'bin'
}

/** App logo — one mark for the header, drawer and login. studio=true shows "Studio" like YouTube Studio. */
export function Logo({ studio = false, admin = false, onClick, title }) {
  const Tag = onClick ? 'button' : 'span'
  return (
    <Tag className="yt-logo" onClick={onClick} title={title} type={onClick ? 'button' : undefined}>
      <span className="yt-logo__icon" aria-hidden>
        <svg width="14" height="14" viewBox="0 0 24 24"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" fill="#fff"/></svg>
      </span>
      <span className="yt-logo__text">{studio ? 'Studio' : admin ? 'หลังบ้าน' : 'ContentTracker'}</span>
    </Tag>
  )
}

/**
 * Freeze the page behind a dialog so the wheel / touch scroll stays inside it.
 * Ref-counted, so stacked dialogs (upload → create gallery) unlock only when the last one closes.
 */
let scrollLocks = 0
export function useScrollLock(active) {
  useEffect(() => {
    if (!active) return
    const body = document.body
    if (scrollLocks++ === 0) {
      const gap = window.innerWidth - document.documentElement.clientWidth
      body.dataset.prevOverflow = body.style.overflow
      body.dataset.prevPad = body.style.paddingRight
      body.style.overflow = 'hidden'
      if (gap > 0) body.style.paddingRight = `${gap}px`
    }
    return () => {
      if (--scrollLocks === 0) {
        body.style.overflow = body.dataset.prevOverflow || ''
        body.style.paddingRight = body.dataset.prevPad || ''
      }
    }
  }, [active])
}

/**
 * Infinite scroll like YouTube: returns a ref for an empty element placed after the grid.
 * When it comes within `margin` of the viewport, onReach() runs (once per visibility).
 */
export function useLoadMoreSentinel(onReach, enabled, margin = '800px') {
  const ref = useRef(null)
  const cb = useRef(onReach)
  cb.current = onReach
  useEffect(() => {
    const el = ref.current
    if (!el || !enabled) return
    const io = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) cb.current()
    }, { rootMargin: margin })
    io.observe(el)
    return () => io.disconnect()
  }, [enabled, margin])
  return ref
}

/** Merge a new page into a list without duplicating rows that shifted between pages. */
export const appendUnique = (prev, items) => {
  const seen = new Set(prev.map(x => x.id))
  return [...prev, ...items.filter(x => !seen.has(x.id))]
}
