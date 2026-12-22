import { useRef, useState, useEffect, useMemo } from 'react'

// "Nice" upper bound and step for a 0-based axis with about 4 gridlines
function niceScale(max) {
  if (max <= 0) return { top: 4, step: 1 }
  const rough = max / 4
  const mag = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= rough)
  return { top: Math.ceil(max / step) * step, step }
}

/**
 * Single-series line chart with crosshair + tooltip (YouTube Analytics style).
 * points: [{ label, sub, value }]   format(v) → text for axis/tooltip
 */
export default function LineChart({ points, format = v => String(v), height = 260, color = '#065fd4' }) {
  const wrapRef = useRef(null)
  const [width, setWidth] = useState(600)
  const [hover, setHover] = useState(null)

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const pad = { top: 12, right: 56, bottom: 28, left: 8 }
  const w = width - pad.left - pad.right
  const h = height - pad.top - pad.bottom
  const max = Math.max(0, ...points.map(p => p.value))
  const { top, step } = niceScale(max)
  const x = i => pad.left + (points.length <= 1 ? w / 2 : (i / (points.length - 1)) * w)
  const y = v => pad.top + h - (v / top) * h

  const path = useMemo(() => points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(''), [points, width, top])
  const area = points.length ? `${path}L${x(points.length - 1)},${pad.top + h}L${x(0)},${pad.top + h}Z` : ''
  const ticks = []
  for (let v = 0; v <= top + 1e-9; v += step) ticks.push(v)

  // About 6 x labels, always including the last point
  const every = Math.max(1, Math.ceil(points.length / 6))
  const xLabels = points.map((p, i) => i).filter(i => i % every === 0 || i === points.length - 1)
    .filter((i, k, arr) => k === arr.length - 1 || arr[arr.length - 1] - i >= every * 0.6)

  const onMove = e => {
    const rect = e.currentTarget.getBoundingClientRect()
    const px = e.clientX - rect.left
    const i = Math.round(((px - pad.left) / w) * (points.length - 1))
    setHover(Math.min(points.length - 1, Math.max(0, i)))
  }

  const hp = hover !== null ? points[hover] : null
  const tipLeft = hp ? Math.min(Math.max(x(hover), 70), width - 70) : 0

  return (
    <div ref={wrapRef} className="lc" style={{ height }}>
      <svg width={width} height={height} onMouseMove={onMove} onMouseLeave={() => setHover(null)} role="img" aria-label="กราฟ">
        {ticks.map(v => (
          <g key={v}>
            <line x1={pad.left} x2={pad.left + w} y1={y(v)} y2={y(v)} className={v === 0 ? 'lc-base' : 'lc-grid'} />
            <text x={pad.left + w + 8} y={y(v) + 4} className="lc-ylabel">{format(v)}</text>
          </g>
        ))}
        {xLabels.map(i => (
          <text key={i} x={x(i)} y={height - 8} className="lc-xlabel" textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}>{points[i].label}</text>
        ))}
        <path d={area} fill={color} opacity="0.08" />
        <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {hp && (
          <>
            <line x1={x(hover)} x2={x(hover)} y1={pad.top} y2={pad.top + h} className="lc-cross" />
            <circle cx={x(hover)} cy={y(hp.value)} r="5" fill={color} stroke="#fff" strokeWidth="2" />
          </>
        )}
      </svg>
      {hp && (
        <div className="lc-tip" style={{ left: tipLeft }}>
          <div className="lc-tip__date">{hp.sub || hp.label}</div>
          <div className="lc-tip__val">{format(hp.value, true)}</div>
        </div>
      )}
    </div>
  )
}
