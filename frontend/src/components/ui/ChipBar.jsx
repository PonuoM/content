import { useRef, useState, useEffect, useCallback } from 'react'

/**
 * YouTube-style category chips: one row, scrolls sideways, arrow buttons appear at the edges.
 * chips: [{ key, label }]   value: active key   onChange(key)
 */
export default function ChipBar({ chips, value, onChange, sticky = true }) {
  const rowRef = useRef(null)
  const [canLeft, setCanLeft] = useState(false)
  const [canRight, setCanRight] = useState(false)

  const update = useCallback(() => {
    const el = rowRef.current
    if (!el) return
    setCanLeft(el.scrollLeft > 4)
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4)
  }, [])

  useEffect(() => {
    update()
    const el = rowRef.current
    if (!el) return
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [chips, update])

  const scrollBy = dir => rowRef.current?.scrollBy({ left: dir * rowRef.current.clientWidth * 0.7, behavior: 'smooth' })

  return (
    <div className={`yt-chips${sticky ? ' yt-chips--sticky' : ''}`}>
      {canLeft && (
        <button className="yt-chips__arrow yt-chips__arrow--left" onClick={() => scrollBy(-1)} aria-label="เลื่อนซ้าย">‹</button>
      )}
      <div className="yt-chips__row" ref={rowRef} onScroll={update}>
        {chips.map(c => c.divider ? (
          <span key={c.key} className="yt-chips__divider" />
        ) : (
          <button
            key={c.key}
            className={`yt-chip${(c.active ?? value === c.key) ? ' active' : ''}`}
            onClick={() => onChange(c.key)}
          >
            {c.label}
          </button>
        ))}
      </div>
      {canRight && (
        <button className="yt-chips__arrow yt-chips__arrow--right" onClick={() => scrollBy(1)} aria-label="เลื่อนขวา">›</button>
      )}
    </div>
  )
}
