/**
 * Channels a piece of content may be posted on. Keys match the backend
 * (list.php normalizePlatforms) and are stored comma-separated in contents.platforms.
 * Logos are simplified marks drawn on a 24×24 grid so they stay crisp at any size
 * and look the same in light and dark mode.
 */
export const PLATFORMS = [
  { key: 'facebook',  label: 'Facebook' },
  { key: 'instagram', label: 'Instagram' },
  { key: 'tiktok',    label: 'TikTok' },
  { key: 'youtube',   label: 'YouTube' },
  { key: 'line',      label: 'LINE' },
  { key: 'shopee',    label: 'Shopee' },
  { key: 'lazada',    label: 'Lazada' },
]

export const parsePlatforms = v => (Array.isArray(v) ? v : String(v || '').split(','))
  .map(s => s.trim()).filter(k => PLATFORMS.some(p => p.key === k))

export function PlatformLogo({ name, size = 24 }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': true, className: 'pf-logo' }
  switch (name) {
    case 'facebook':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="12" fill="#1877F2" />
          <path fill="#fff" d="M13.4 24v-8.6h2.8l.45-3.3H13.4V10c0-.96.27-1.6 1.64-1.6h1.75V5.45c-.3-.04-1.34-.13-2.55-.13-2.53 0-4.26 1.54-4.26 4.37v2.42H7.13v3.3H10V24z" />
        </svg>
      )
    case 'instagram':
      return (
        <svg {...common}>
          <defs>
            <radialGradient id="pf-ig" cx="30%" cy="107%" r="150%">
              <stop offset="0" stopColor="#fdf497" /><stop offset=".05" stopColor="#fdf497" />
              <stop offset=".45" stopColor="#fd5949" /><stop offset=".6" stopColor="#d6249f" />
              <stop offset=".9" stopColor="#285AEB" />
            </radialGradient>
          </defs>
          <rect width="24" height="24" rx="6" fill="url(#pf-ig)" />
          <rect x="5" y="5" width="14" height="14" rx="4.2" fill="none" stroke="#fff" strokeWidth="1.8" />
          <circle cx="12" cy="12" r="3.3" fill="none" stroke="#fff" strokeWidth="1.8" />
          <circle cx="16.3" cy="7.7" r="1.05" fill="#fff" />
        </svg>
      )
    case 'tiktok':
      return (
        <svg {...common}>
          <rect width="24" height="24" rx="6" fill="#010101" />
          <path fill="#25F4EE" d="M10.2 10.6v-.9a6 6 0 0 0-.8-.05 5.1 5.1 0 0 0-2.9 9.3 5.1 5.1 0 0 1 3.7-8.35z" />
          <path fill="#25F4EE" d="M10.4 18.9a2.4 2.4 0 0 0 2.4-2.3V5.2h2a3.8 3.8 0 0 1-.06-.7H12v11.4a2.4 2.4 0 0 1-3.55 2.05 2.4 2.4 0 0 0 1.95.95zM18.2 9.1V8.2a3.8 3.8 0 0 1-2-.6 3.9 3.9 0 0 0 2 1.5z" />
          <path fill="#FE2C55" d="M16.2 7.6a3.8 3.8 0 0 1-.95-2.4h-.7a3.9 3.9 0 0 0 1.65 2.4zM9.4 13.2a2.4 2.4 0 0 0-1.1 4.5 2.4 2.4 0 0 1 2.65-3.7v-2.9a5 5 0 0 0-.8-.06h-.14v2.2a2.4 2.4 0 0 0-.6-.04z" />
          <path fill="#FE2C55" d="M18.2 9.1v2.2a6.7 6.7 0 0 1-3.95-1.3v5.8a5.15 5.15 0 0 1-8 4.25 5.1 5.1 0 0 0 8.75-3.6V10.6a6.7 6.7 0 0 0 3.95 1.25V9.2a3.9 3.9 0 0 1-.75-.1z" />
          <path fill="#fff" d="M14.25 15.8V10a6.7 6.7 0 0 0 3.95 1.3V9.1a3.9 3.9 0 0 1-2-1.5 3.8 3.8 0 0 1-1.65-2.4h-2v11.4a2.4 2.4 0 0 1-4.3 1.25 2.4 2.4 0 0 1 1.1-4.5c.25 0 .48.04.7.1v-2.2a5.1 5.1 0 0 0-3.7 8.35 5.15 5.15 0 0 0 7.9-4.3z" />
        </svg>
      )
    case 'youtube':
      return (
        <svg {...common}>
          <rect width="24" height="24" rx="6" fill="#FF0000" />
          <path fill="#fff" d="M9.6 8.2v7.6l6.4-3.8z" />
        </svg>
      )
    case 'line':
      return (
        <svg {...common}>
          <rect width="24" height="24" rx="6" fill="#06C755" />
          <path fill="#fff" d="M12 4.6c-4.4 0-8 2.9-8 6.45 0 3.2 2.85 5.85 6.7 6.37.26.06.62.17.7.4.09.2.06.52.03.73l-.11.69c-.04.2-.16.8.7.43.85-.36 4.6-2.7 6.27-4.63C19.45 13.75 20 12.46 20 11.05c0-3.56-3.6-6.45-8-6.45z" />
          <path fill="#06C755" d="M7.3 12.95h1.6a.3.3 0 0 0 0-.6H7.6V9.5a.3.3 0 0 0-.6 0v3.15c0 .17.13.3.3.3zm2.6-3.45a.3.3 0 0 0-.3.3v3.15a.3.3 0 0 0 .6 0V9.8a.3.3 0 0 0-.3-.3zm3.75 0a.3.3 0 0 0-.3.3v1.95l-1.62-2.13a.3.3 0 0 0-.53.18v3.15a.3.3 0 0 0 .6 0V11l1.62 2.13a.3.3 0 0 0 .53-.18V9.8a.3.3 0 0 0-.3-.3zm2.65.6a.3.3 0 0 0 0-.6h-1.6a.3.3 0 0 0-.3.3v3.15c0 .17.13.3.3.3h1.6a.3.3 0 0 0 0-.6h-1.3v-.68h1.3a.3.3 0 0 0 0-.6h-1.3v-.67z" />
        </svg>
      )
    case 'shopee':
      return (
        <svg {...common}>
          <rect width="24" height="24" rx="6" fill="#EE4D2D" />
          <path fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" d="M9 8.2V7.6a3 3 0 0 1 6 0v.6" />
          <path fill="#fff" d="M5.6 8.2h12.8l-.85 10.1a1.7 1.7 0 0 1-1.7 1.55H8.15a1.7 1.7 0 0 1-1.7-1.55z" />
          <path fill="#EE4D2D" d="M12.1 17.6c-1.1 0-2.05-.45-2.55-.95l.55-.8c.5.45 1.2.75 1.95.75.75 0 1.2-.33 1.2-.8 0-.55-.5-.75-1.45-1.05-1.1-.35-1.95-.8-1.95-1.9 0-1.05.9-1.85 2.25-1.85.85 0 1.6.28 2.05.65l-.5.82a2.5 2.5 0 0 0-1.55-.53c-.65 0-1.05.3-1.05.75 0 .5.45.65 1.35.95 1.2.4 2.05.85 2.05 2 0 1.13-.95 1.96-2.35 1.96z" />
        </svg>
      )
    case 'lazada':
      return (
        <svg {...common}>
          <defs>
            <linearGradient id="pf-lz" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#FFA200" /><stop offset=".5" stopColor="#F5167E" /><stop offset="1" stopColor="#1A0B85" />
            </linearGradient>
          </defs>
          <rect width="24" height="24" rx="6" fill="#0F136D" />
          <path fill="url(#pf-lz)" d="M12 19.3c-.2 0-.4-.05-.57-.15L4.9 15.4a1.15 1.15 0 0 1-.58-1V8.1l7.68 4.47L19.68 8.1v6.3c0 .41-.22.8-.58 1l-6.53 3.75c-.17.1-.37.15-.57.15z" />
          <path fill="#fff" fillOpacity=".9" d="M12 12.57 4.32 8.1 9.4 5.3l2.6 1.55 2.6-1.55 5.08 2.8z" />
        </svg>
      )
    default:
      return null
  }
}

/** Checklist of channels with their logos — the same tick style as the rest of the system. */
export function PlatformPicker({ value = [], onChange }) {
  const sel = parsePlatforms(value)
  const toggle = k => onChange(sel.includes(k) ? sel.filter(x => x !== k) : PLATFORMS.map(p => p.key).filter(x => x === k || sel.includes(x)))
  const allOn = sel.length === PLATFORMS.length
  return (
    <div className="pf-pick">
      <div className="pf-pick__grid">
        {PLATFORMS.map(p => (
          <label key={p.key} className={`pf-tile${sel.includes(p.key) ? ' is-on' : ''}`}>
            <input type="checkbox" checked={sel.includes(p.key)} onChange={() => toggle(p.key)} />
            <PlatformLogo name={p.key} size={28} />
            <span className="pf-tile__name">{p.label}</span>
          </label>
        ))}
      </div>
      <div className="pf-pick__foot">
        <span>{sel.length ? `เลือก ${sel.length} ช่องทาง` : 'ยังไม่ได้เลือกช่องทาง'}</span>
        <button type="button" className="pf-pick__all" onClick={() => onChange(allOn ? [] : PLATFORMS.map(p => p.key))}>
          {allOn ? 'ล้างทั้งหมด' : 'เลือกทั้งหมด'}
        </button>
      </div>
    </div>
  )
}

/** Small row of logos for cards, tables and the watch page. */
export function PlatformBadges({ value, size = 18, withLabel = false }) {
  const keys = parsePlatforms(value)
  if (!keys.length) return null
  return (
    <span className="pf-badges" title={keys.map(k => PLATFORMS.find(p => p.key === k).label).join(', ')}>
      {keys.map(k => (
        <span key={k} className="pf-badge">
          <PlatformLogo name={k} size={size} />
          {withLabel && <span>{PLATFORMS.find(p => p.key === k).label}</span>}
        </span>
      ))}
    </span>
  )
}
