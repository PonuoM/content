import { Children, isValidElement, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

/**
 * One dropdown look for the whole system (same as the gallery picker):
 * a rounded popover with 40px rows, hover highlight, a check mark on the selected row,
 * an optional pill search box. Rendered in a portal with fixed position so it is never
 * clipped by a dialog, and it flips upward when there is no room below.
 */

const CHECK = (
  <svg className="pick-row__check" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
)
const CARET = (
  <svg className="pick-trigger__caret" width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M7 10l5 5 5-5z" /></svg>
)

/** Keeps a fixed popover glued to its anchor, flipping up if needed. */
export function usePopoverPosition(anchorRef, open, { maxHeight = 320, minWidth = 0, align = 'left' } = {}) {
  const [pos, setPos] = useState(null)
  useLayoutEffect(() => {
    if (!open) { setPos(null); return }
    const place = () => {
      const el = anchorRef.current
      if (!el) return
      const r = el.getBoundingClientRect()
      const below = window.innerHeight - r.bottom - 12
      const above = r.top - 12
      const up = below < Math.min(maxHeight, 220) && above > below
      const height = Math.max(120, Math.min(maxHeight, up ? above : below))
      const width = Math.max(r.width, minWidth)
      let left = align === 'right' ? r.right - width : r.left
      left = Math.max(8, Math.min(left, window.innerWidth - width - 8))
      setPos(up
        ? { left, width, bottom: window.innerHeight - r.top + 4, maxHeight: height }
        : { left, width, top: r.bottom + 4, maxHeight: height })
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true) }
  }, [open, anchorRef, maxHeight, minWidth, align])
  return pos
}

/** Closes when clicking outside every ref given. */
export function useOutside(refs, open, onClose) {
  useEffect(() => {
    if (!open) return
    const h = e => { if (!refs.some(r => r.current && r.current.contains(e.target))) onClose() }
    const k = e => { if (e.key === 'Escape') onClose() }
    document.addEventListener('mousedown', h)
    document.addEventListener('keydown', k)
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k) }
  }, [open, onClose])
}

/** The popover body shared by Select, CustomSelect and ComboBox. */
export function PickPopover({ pos, popRef, children, search, onSearch, searchPlaceholder = 'ค้นหา', autoFocusSearch = true }) {
  if (!pos) return null
  return createPortal(
    <div ref={popRef} className="pick-pop" style={pos} onMouseDown={e => e.stopPropagation()}>
      {onSearch && (
        <label className="pick-pop__search">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
          <input value={search} onChange={e => onSearch(e.target.value)} placeholder={searchPlaceholder} autoFocus={autoFocusSearch} />
        </label>
      )}
      <div className="pick-pop__list" role="listbox">{children}</div>
    </div>,
    document.body,
  )
}

export function PickRow({ selected, disabled, onPick, children, muted, action }) {
  return (
    <div
      role="option"
      aria-selected={!!selected}
      className={`pick-row${selected ? ' is-selected' : ''}${disabled ? ' is-disabled' : ''}${muted ? ' is-muted' : ''}${action ? ' is-action' : ''}`}
      onMouseDown={e => e.preventDefault()}
      onClick={() => { if (!disabled) onPick() }}
    >
      <span className="pick-row__label">{children}</span>
      {selected && CHECK}
    </div>
  )
}

/**
 * Drop-in replacement for a native <select>: same props (value, onChange(event), disabled,
 * className, style, children <option>), so pages only swap the tag name.
 */
export default function Select({ value, onChange, children, disabled, className = '', style, title, placeholder, searchable }) {
  const options = []
  const walk = nodes => Children.forEach(nodes, ch => {
    if (!isValidElement(ch)) return
    if (ch.type === 'option') options.push({ value: ch.props.value ?? '', label: ch.props.children, disabled: ch.props.disabled })
    else if (ch.props?.children) walk(ch.props.children)
  })
  walk(children)
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const btnRef = useRef(null)
  const popRef = useRef(null)
  const pos = usePopoverPosition(btnRef, open, { minWidth: 180 })
  useOutside([btnRef, popRef], open, () => setOpen(false))
  useEffect(() => { if (!open) setQ('') }, [open])

  const current = options.find(o => String(o.value) === String(value ?? ''))
  const showSearch = searchable ?? options.length > 8
  const shown = q ? options.filter(o => String(o.label).toLowerCase().includes(q.toLowerCase())) : options
  const pick = v => { setOpen(false); onChange?.({ target: { value: v }, currentTarget: { value: v } }) }
  const isEmpty = !current || current.value === ''

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className={`pick-trigger ${className}${open ? ' is-open' : ''}${isEmpty ? ' is-empty' : ''}`}
        style={style}
        disabled={disabled}
        title={title}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(o => !o)}
        onKeyDown={e => {
          if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
          e.preventDefault()
          const list = options.filter(o => !o.disabled)
          const i = list.findIndex(o => String(o.value) === String(value ?? ''))
          const next = list[Math.max(0, Math.min(list.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]
          if (next) pick(next.value)
        }}
      >
        <span className="pick-trigger__label">{current ? current.label : (placeholder || 'เลือก')}</span>
        {CARET}
      </button>
      {open && (
        <PickPopover pos={pos} popRef={popRef} search={q} onSearch={showSearch ? setQ : null}>
          {shown.map((o, i) => (
            <PickRow key={`${o.value}-${i}`} selected={String(o.value) === String(value ?? '')} disabled={o.disabled} muted={o.value === ''} onPick={() => pick(o.value)}>
              {o.label}
            </PickRow>
          ))}
          {shown.length === 0 && <div className="pick-pop__empty">ไม่พบรายการ</div>}
        </PickPopover>
      )}
    </>
  )
}
