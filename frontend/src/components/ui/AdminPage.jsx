/**
 * Shared frame for back-office pages so every section looks the same:
 *   title + one-line description on the left, actions on the right,
 *   an optional toolbar row (search, filters, bulk actions), then the content card.
 */
export default function AdminPage({ title, desc, actions, toolbar, children }) {
  return (
    <div className="bo-page">
      <header className="bo-head">
        <div className="bo-head__text">
          <h1 className="bo-head__title">{title}</h1>
          {desc && <p className="bo-head__desc">{desc}</p>}
        </div>
        {actions && <div className="bo-head__actions">{actions}</div>}
      </header>
      {toolbar && <div className="bo-toolbar">{toolbar}</div>}
      {children}
    </div>
  )
}

/** Card that holds a table (or an empty state) with consistent borders in both themes. */
export function AdminCard({ children, flush = true }) {
  return <div className={`bo-card-box${flush ? ' bo-card-box--flush' : ''}`}>{children}</div>
}

/** Pill search box used in every back-office toolbar. */
export function AdminSearch({ value, onChange, placeholder = 'ค้นหา' }) {
  return (
    <label className="bo-search">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="11" cy="11" r="7" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
      <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} />
      {value && <button type="button" onClick={() => onChange('')} aria-label="ล้าง">✕</button>}
    </label>
  )
}
