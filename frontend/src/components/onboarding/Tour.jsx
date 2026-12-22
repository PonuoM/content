import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'

const PAD = 8          // space between the element and the lit frame
const CARD_W = 380
const GAP = 16
const BAR_SPACE = 96   // bottom strip kept free for the fixed control bar

function findTarget(name) {
  const [key, part] = name.split(':')
  let el = document.querySelector(`[data-tour="${key}"]`)
  if (el && part === 'first') el = el.firstElementChild
  if (!el) return null
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0 ? el : null
}

function frameOf(el) {
  const r = el.getBoundingClientRect()
  // Very tall targets (the card grid, the sidebar) are clipped to the screen
  const top = Math.max(r.top - PAD, 8)
  const bottom = Math.min(r.bottom + PAD, window.innerHeight - 8)
  return { left: r.left - PAD, top, width: r.width + PAD * 2, height: Math.max(bottom - top, 40) }
}

/** Where the explanation card goes: beside the lit frame, whichever side has room. */
function placeCard(f, cardH) {
  const vw = window.innerWidth, vh = window.innerHeight - BAR_SPACE
  const clampX = x => Math.min(Math.max(x, 12), vw - CARD_W - 12)
  const clampY = y => Math.min(Math.max(y, 12), vh - cardH - 12)
  if (f.top + f.height + GAP + cardH <= vh) return { left: clampX(f.left + f.width / 2 - CARD_W / 2), top: f.top + f.height + GAP }
  if (f.left + f.width + GAP + CARD_W <= vw) return { left: f.left + f.width + GAP, top: clampY(f.top) }
  if (f.left - GAP - CARD_W >= 0) return { left: f.left - GAP - CARD_W, top: clampY(f.top) }
  return { left: clampX(f.left + f.width / 2 - CARD_W / 2), top: clampY(f.top - GAP - cardH) }
}

/**
 * Spotlight tour: the page goes dark except one element, with a STEP card next
 * to it. Clicks on the page are blocked — the pictures show what would happen.
 */
export default function Tour({ steps, onClose }) {
  const live = useMemo(() => steps.filter(s => findTarget(s.target)), [steps])
  const [i, setI] = useState(0)
  const [frame, setFrame] = useState(null)
  const [cardH, setCardH] = useState(320)
  const step = live[i]

  const measure = useCallback(() => {
    const el = step && findTarget(step.target)
    if (el) setFrame(frameOf(el))
  }, [step])

  useLayoutEffect(() => {
    const el = step && findTarget(step.target)
    if (!el) return
    const r = el.getBoundingClientRect()
    if (r.top < 64 || r.top > window.innerHeight - 120) el.scrollIntoView({ block: 'center' })
    measure()
  }, [step, measure])

  useEffect(() => {
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => { window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true) }
  }, [measure])

  const next = useCallback(() => (i < live.length - 1 ? setI(i + 1) : onClose()), [i, live.length, onClose])
  const back = useCallback(() => setI(n => Math.max(0, n - 1)), [])

  useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight' || e.key === 'Enter') next()
      else if (e.key === 'ArrowLeft') back()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [next, back, onClose])

  useEffect(() => { if (!live.length) onClose() }, [live.length, onClose])
  if (!step || !frame) return null

  const card = placeCard(frame, cardH)
  const last = i === live.length - 1

  return createPortal(
    <div className="tour" role="dialog" aria-modal="true" aria-label={`ทัวร์แนะนำ ขั้นที่ ${i + 1}`}>
      <div className="tour__blocker" onClick={e => e.stopPropagation()} />
      <div className="tour__spot" style={frame} />
      <div className="tour__card" style={{ ...card, width: CARD_W }} ref={el => { if (el && Math.abs(el.offsetHeight - cardH) > 4) setCardH(el.offsetHeight) }}>
        <div className="tour__step">STEP {i + 1} <span>/ {live.length}</span></div>
        <h3 className="tour__title">{step.title}</h3>
        <p className="tour__body">{step.body}</p>
        {step.image && (
          <div className="tour__shot"><img src={step.image} alt={`ตัวอย่าง: ${step.title}`} onLoad={measure} /></div>
        )}
      </div>

      {/* Controls stay put at the bottom centre — only the card follows the highlight */}
      <div className="tour__bar">
        <div className="tour__dots" aria-hidden="true">{live.map((_, n) => <span key={n} className={n === i ? 'on' : n < i ? 'done' : ''} />)}</div>
        <button className={`tour__btn tour__btn--ghost${i > 0 ? '' : ' is-hidden'}`} onClick={back} disabled={i === 0} tabIndex={i > 0 ? 0 : -1}>ย้อนกลับ</button>
        <button className="tour__btn tour__btn--ghost" onClick={onClose}>ข้าม</button>
        <button className="tour__btn tour__btn--main" onClick={next} autoFocus>{last ? 'เริ่มใช้งาน' : 'ถัดไป'}</button>
      </div>
    </div>,
    document.body,
  )
}
