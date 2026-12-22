import { useEffect, useMemo, useRef, useState } from 'react'
import { useApi } from '../../hooks/useApi'

/** 0 → "0:00", 84.2 → "1:24", 3725 → "1:02:05" */
export function clipTime(sec) {
  sec = Math.max(0, Math.floor(Number(sec) || 0))
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60
  return `${h ? h + ':' : ''}${h ? String(m).padStart(2, '0') : m}:${String(s).padStart(2, '0')}`
}

/** Wraps every case-insensitive occurrence of `q` in <mark>. */
export function Highlight({ text, q }) {
  if (!q) return text
  const lower = text.toLowerCase(), needle = q.toLowerCase()
  const out = []
  let i = 0, at
  while ((at = lower.indexOf(needle, i)) !== -1) {
    if (at > i) out.push(text.slice(i, at))
    out.push(<mark key={at}>{text.slice(at, at + q.length)}</mark>)
    i = at + q.length
  }
  out.push(text.slice(i))
  return out
}

/**
 * YouTube-style "Transcript" panel for the watch page: every line with its time,
 * click to jump there, the line being spoken stays highlighted, and a search box
 * to find a word inside this clip.
 */
export default function TranscriptPanel({ contentId, videoRef, initialQuery = '', defaultOpen = false }) {
  const api = useApi()
  const [data, setData] = useState(null) // { status, segments }
  const [open, setOpen] = useState(defaultOpen)
  const [q, setQ] = useState(initialQuery)
  const [now, setNow] = useState(0)
  const listRef = useRef(null)
  const follow = useRef(true)

  useEffect(() => {
    let alive = true
    setData(null)
    api.get(`/content/transcripts.php?content_id=${contentId}`)
      .then(d => alive && setData(d.data || { status: 'none', segments: [] }))
      .catch(() => alive && setData({ status: 'none', segments: [] }))
    return () => { alive = false }
  }, [contentId])

  useEffect(() => { setQ(initialQuery) }, [initialQuery])
  useEffect(() => { if (defaultOpen) setOpen(true) }, [defaultOpen])

  // Track the playhead so the current line lights up
  useEffect(() => {
    const v = videoRef.current
    if (!v || !open) return
    const tick = () => setNow(v.currentTime)
    const evs = ['timeupdate', 'seeking', 'seeked', 'loadedmetadata']
    evs.forEach(e => v.addEventListener(e, tick))
    tick() // the player may already have jumped to ?t= before this panel loaded
    return () => evs.forEach(e => v.removeEventListener(e, tick))
  }, [videoRef, open, data])

  const segments = data?.segments || []
  const needle = q.trim()
  const matches = useMemo(
    () => needle ? segments.filter(s => s.text.toLowerCase().includes(needle.toLowerCase())).length : 0,
    [segments, needle]
  )
  const current = segments.findIndex((s, i) => now >= s.start && (now < s.end || (segments[i + 1] ? now < segments[i + 1].start : true)))

  // Keep the spoken line in view while playing (unless the user is scrolling the list)
  useEffect(() => {
    if (!open || current < 0 || !follow.current || needle) return
    const el = listRef.current?.querySelector(`[data-i="${current}"]`)
    if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [current, open, needle])

  const seek = t => {
    const v = videoRef.current
    if (!v) return
    v.currentTime = t
    v.play?.().catch(() => {})
    follow.current = true
  }

  // Only clips that were actually transcribed get the panel (transcription is not running for now)
  if (!data || (data.status !== 'done' && data.status !== 'no_speech')) return null
  const done = data.status === 'done' && segments.length > 0

  return (
    <section className={`tx${open ? ' is-open' : ''}`}>
      <button type="button" className="tx__head" onClick={() => setOpen(o => !o)} aria-expanded={open}>
        <span className="tx__title">ข้อความถอดเสียง</span>
        <span className="tx__sub">
          {done ? `${segments.length} ช่วง` : data.status === 'no_speech' ? 'ไม่มีเสียงพูด' : 'ยังไม่ได้ถอดเสียง'}
        </span>
        <svg className="tx__chev" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="m6 9 6 6 6-6" /></svg>
      </button>

      {open && (done ? (
        <>
          <div className="tx__search">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="ค้นหาในคลิปนี้" aria-label="ค้นหาในข้อความถอดเสียง" />
            {needle && <span className="tx__count">{matches ? `${matches} ช่วง` : 'ไม่พบ'}</span>}
            {needle && <button type="button" className="tx__clear" onClick={() => setQ('')} aria-label="ล้างคำค้น">✕</button>}
          </div>
          <div className="tx__list" ref={listRef} onWheel={() => { follow.current = false }}>
            {segments.map((s, i) => {
              const hit = needle && s.text.toLowerCase().includes(needle.toLowerCase())
              if (needle && !hit) return null
              return (
                <button type="button" key={i} data-i={i} className={`tx__row${i === current ? ' is-current' : ''}`} onClick={() => seek(s.start)}>
                  <span className="tx__time">{clipTime(s.start)}</span>
                  <span className="tx__text"><Highlight text={s.text} q={needle} /></span>
                </button>
              )
            })}
          </div>
        </>
      ) : (
        <p className="tx__empty">
          {data.status === 'no_speech'
            ? 'คลิปนี้ไม่มีเสียงพูด (มีแต่เพลงหรือเสียงประกอบ)'
            : 'ระบบจะถอดเสียงคลิปนี้ให้อัตโนมัติ เมื่อเสร็จแล้วจะค้นหาจากคำพูดในคลิปได้'}
        </p>
      ))}
    </section>
  )
}
