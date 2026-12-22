import { useEffect, useRef, useState } from 'react'
import { useApi } from '../../hooks/useApi'

export const MAX_TAGS = 15
const MAX_LEN = 30

/** 'a,b' | ['a','b'] | null → ['a','b'] */
export const tagList = v => (Array.isArray(v) ? v : String(v || '').split(','))
  .map(t => t.trim()).filter(Boolean)

const clean = t => t.replace(/^[#＃]+/, '').replace(/,/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_LEN)

/**
 * Tag field like YouTube Studio's: type, press Enter or comma to add a chip,
 * Backspace on an empty field removes the last one, suggestions come from
 * tags already used in this company (most-used first).
 */
export default function TagInput({ value, onChange, autoFocus = false, placeholder = 'พิมพ์แท็กแล้วกด Enter' }) {
  const api = useApi()
  const tags = tagList(value)
  const [text, setText] = useState('')
  const [sugs, setSugs] = useState([])
  const [open, setOpen] = useState(false)
  const [hi, setHi] = useState(0)
  const [picked, setPicked] = useState(false) // moved through suggestions with the arrow keys
  const inputRef = useRef(null)
  const timer = useRef(null)

  // Suggestions (debounced)
  useEffect(() => {
    clearTimeout(timer.current)
    if (!open) return
    timer.current = setTimeout(() => {
      api.get(`/content/tags.php?limit=8&q=${encodeURIComponent(clean(text))}`)
        .then(d => { setSugs(d.data || []); setHi(0) })
        .catch(() => setSugs([]))
    }, 150)
    return () => clearTimeout(timer.current)
  }, [text, open])

  const has = t => tags.some(x => x.toLowerCase() === t.toLowerCase())
  const add = raw => {
    const parts = String(raw).split(',').map(clean).filter(Boolean)
    const next = [...tags]
    for (const t of parts) {
      if (next.length >= MAX_TAGS) break
      if (!next.some(x => x.toLowerCase() === t.toLowerCase())) next.push(t)
    }
    if (next.length !== tags.length) onChange(next)
    setText('')
  }
  const remove = i => onChange(tags.filter((_, j) => j !== i))

  const visible = sugs.filter(s => !has(s.name))
  const onKey = e => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      if (open && visible[hi] && (picked || !clean(text))) add(visible[hi].name)
      else if (clean(text)) add(text)
      setPicked(false)
    } else if (e.key === 'Backspace' && !text && tags.length) {
      remove(tags.length - 1)
    } else if (e.key === 'ArrowDown' && visible.length) {
      e.preventDefault(); setOpen(true); setPicked(true); setHi(h => picked ? Math.min(visible.length - 1, h + 1) : 0)
    } else if (e.key === 'ArrowUp' && visible.length) {
      e.preventDefault(); setPicked(true); setHi(h => Math.max(0, h - 1))
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  const full = tags.length >= MAX_TAGS
  return (
    <div className="tagin">
      <div className="tagin__box" onClick={() => inputRef.current?.focus()}>
        {tags.map((t, i) => (
          <span key={t + i} className="tagin__chip">
            {t}
            <button type="button" onClick={e => { e.stopPropagation(); remove(i) }} aria-label={`ลบแท็ก ${t}`}>✕</button>
          </span>
        ))}
        {!full && (
          <input ref={inputRef} value={text} autoFocus={autoFocus}
            onChange={e => { const v = e.target.value; if (v.includes(',')) add(v); else setText(v); setOpen(true); setPicked(false) }}
            onKeyDown={onKey} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => { setOpen(false); if (clean(text)) add(text) }, 150)}
            placeholder={tags.length ? '' : placeholder} aria-label="เพิ่มแท็ก" />
        )}
      </div>
      <div className="tagin__foot">
        <span>กด Enter หรือจุลภาค ( , ) เพื่อเพิ่มแท็ก</span>
        <span>{tags.length}/{MAX_TAGS}</span>
      </div>
      {open && visible.length > 0 && (
        <div className="tagin__menu" role="listbox">
          {visible.map((s, i) => (
            <button type="button" key={s.name} role="option" aria-selected={i === hi}
              className={`tagin__opt${i === hi && (picked || !clean(text)) ? ' is-hi' : ''}`}
              onMouseDown={e => e.preventDefault()} onMouseEnter={() => setHi(i)} onClick={() => add(s.name)}>
              <span>#{s.name}</span><span className="tagin__n">{s.count} ชิ้น</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
