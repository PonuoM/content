import { useState, useRef, useEffect, useCallback } from 'react'
import { PickPopover, PickRow, usePopoverPosition } from './Select'

/**
 * ComboBox — Searchable dropdown with auto-create
 * - Type to filter existing options
 * - Select from dropdown
 * - If no match, creates new item on submit (only when onCreateNew is given)
 * - Without onCreateNew it's select-only: free text that matches nothing is discarded on blur
 */
export default function ComboBox({
  options = [],          // [{ id, name }]
  value,                 // selected id
  onChange,              // (id, name) => void
  onCreateNew,          // async (name) => { id, name } — called when user types a new value
  placeholder = 'เลือกหรือพิมพ์...',
  disabled = false,
  label,
  notFoundText = 'ไม่พบรายการ',  // shown when typed text matches nothing and creating is not allowed
}) {
  const [inputValue, setInputValue] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const wrapperRef = useRef(null)
  const inputRef = useRef(null)
  const popRef = useRef(null)
  const pos = usePopoverPosition(wrapperRef, isOpen && !disabled, { maxHeight: 280 })

  // Display the selected option name
  useEffect(() => {
    if (value) {
      const found = options.find(o => String(o.id) === String(value))
      if (found) setInputValue(found.name)
    } else {
      setInputValue('')
    }
  }, [value, options])

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target) && !(popRef.current && popRef.current.contains(e.target))) {
        setIsOpen(false)
        // Select-only mode: drop unmatched free text so the field never shows a value that isn't selected
        if (!onCreateNew) {
          const found = options.find(o => String(o.id) === String(value))
          setInputValue(found ? found.name : '')
        }
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [onCreateNew, options, value])

  const filtered = options.filter(o =>
    o.name.toLowerCase().includes(inputValue.toLowerCase())
  )

  const exactMatch = options.find(o =>
    o.name.toLowerCase() === inputValue.trim().toLowerCase()
  )

  const handleInputChange = (e) => {
    setInputValue(e.target.value)
    setIsOpen(true)
    // Clear selection if typing new text
    if (value) {
      const found = options.find(o => String(o.id) === String(value))
      if (found && found.name !== e.target.value) {
        onChange?.(null, '')
      }
    }
  }

  const handleSelect = (option) => {
    setInputValue(option.name)
    onChange?.(option.id, option.name)
    setIsOpen(false)
  }

  const handleCreateNew = useCallback(async () => {
    const name = inputValue.trim()
    if (!name || exactMatch || !onCreateNew) return

    setCreating(true)
    try {
      const result = await onCreateNew(name)
      if (result?.id) {
        onChange?.(result.id, name)
        setIsOpen(false)
      }
    } catch (e) {
      console.error('Create failed:', e)
    }
    setCreating(false)
  }, [inputValue, exactMatch, onCreateNew, onChange])

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      if (filtered.length === 1) {
        handleSelect(filtered[0])
      } else if (!exactMatch && inputValue.trim() && onCreateNew) {
        handleCreateNew()
      }
    }
    if (e.key === 'Escape') {
      setIsOpen(false)
    }
  }

  const handleFocus = () => {
    setIsOpen(true)
    // Select all text on focus for easy replacement
    inputRef.current?.select()
  }

  const selectedId = value == null ? null : String(value)
  // Show everything when the box still shows the selected name; filter only while typing
  const typed = !(selectedId && options.find(o => String(o.id) === selectedId)?.name === inputValue)
  const list = typed ? filtered : options

  return (
    <div ref={wrapperRef} className="pick-combo">
      <input
        ref={inputRef}
        type="text"
        className={`form-input pick-combo__input${isOpen ? ' is-open' : ''}`}
        value={inputValue}
        onChange={handleInputChange}
        onFocus={handleFocus}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={disabled || creating}
        autoComplete="off"
        aria-label={label}
      />
      <button
        type="button"
        className="pick-combo__btn"
        tabIndex={-1}
        aria-label={value ? 'ล้าง' : 'เปิดรายการ'}
        onMouseDown={e => e.preventDefault()}
        onClick={() => {
          if (value) { onChange?.(null, ''); setInputValue('') }
          setIsOpen(true)
          inputRef.current?.focus()
        }}
      >
        {value
          ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="6" y1="6" x2="18" y2="18" /><line x1="18" y1="6" x2="6" y2="18" /></svg>
          : <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M7 10l5 5 5-5z" /></svg>}
      </button>

      {isOpen && !disabled && (
        <PickPopover pos={pos} popRef={popRef}>
          {list.map((option, oi) => (
            <PickRow key={`${option.id}-${oi}`} selected={String(option.id) === selectedId} onPick={() => handleSelect(option)}>
              {option.name}
            </PickRow>
          ))}
          {inputValue.trim() && !exactMatch && onCreateNew && (
            <PickRow action onPick={handleCreateNew}>
              {creating ? 'กำลังสร้าง...' : <>+ สร้าง "{inputValue.trim()}"</>}
            </PickRow>
          )}
          {inputValue.trim() && list.length === 0 && !onCreateNew && (
            <div className="pick-pop__empty">{notFoundText}</div>
          )}
          {list.length === 0 && !inputValue.trim() && (
            <div className="pick-pop__empty">ยังไม่มีรายการ</div>
          )}
        </PickPopover>
      )}
    </div>
  )
}
