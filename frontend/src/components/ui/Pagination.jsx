// Reusable pagination control — page numbers with ellipsis, prev/next,
// per-page selector and a "showing X–Y of Z" summary.
// Backend caps `limit` at 50, so keep limitOptions within that bound.

function buildPageList(current, totalPages) {
  const delta = 1 // neighbours to show on each side of current
  const pages = []
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || (i >= current - delta && i <= current + delta)) {
      pages.push(i)
    }
  }
  // Insert ellipsis markers for gaps
  const withDots = []
  let prev
  for (const i of pages) {
    if (prev) {
      if (i - prev === 2) withDots.push(prev + 1)
      else if (i - prev > 2) withDots.push('…')
    }
    withDots.push(i)
    prev = i
  }
  return withDots
}

export default function Pagination({
  page,
  total,
  limit,
  totalPages,
  onPageChange,
  onLimitChange,
  limitOptions = [12, 24, 48],
}) {
  const pages = Math.max(1, totalPages || Math.ceil((total || 0) / (limit || 1)))
  if (!total) return null

  const from = (page - 1) * limit + 1
  const to = Math.min(page * limit, total)
  const pageList = buildPageList(page, pages)

  const go = (p) => {
    if (p < 1 || p > pages || p === page) return
    onPageChange(p)
  }

  return (
    <div className="pagination">
      <div className="pagination__summary">
        แสดง <strong>{from.toLocaleString('th-TH')}–{to.toLocaleString('th-TH')}</strong> จาก{' '}
        <strong>{total.toLocaleString('th-TH')}</strong> รายการ
      </div>

      {pages > 1 && (
        <div className="pagination__nav">
          <button className="pagination__btn" onClick={() => go(page - 1)} disabled={page === 1} title="หน้าก่อนหน้า">
            ‹
          </button>
          {pageList.map((p, i) =>
            p === '…' ? (
              <span key={`dots-${i}`} className="pagination__dots">…</span>
            ) : (
              <button
                key={p}
                className={`pagination__btn${p === page ? ' active' : ''}`}
                onClick={() => go(p)}
              >
                {p}
              </button>
            )
          )}
          <button className="pagination__btn" onClick={() => go(page + 1)} disabled={page === pages} title="หน้าถัดไป">
            ›
          </button>
        </div>
      )}

      {onLimitChange && (
        <div className="pagination__perpage">
          <span>ต่อหน้า:</span>
          {limitOptions.map(opt => (
            <button
              key={opt}
              className={`pagination__btn pagination__btn--sm${opt === limit ? ' active' : ''}`}
              onClick={() => opt !== limit && onLimitChange(opt)}
            >
              {opt}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
