import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'

const ranges = [
  { label: 'ทั้งหมด', value: 'all' },
  { label: 'วันนี้', value: 'today' },
  { label: 'เมื่อวาน', value: 'yesterday' },
  { label: 'สัปดาห์นี้', value: 'this_week' },
  { label: 'เดือนนี้', value: 'this_month' },
  { label: 'เดือนที่แล้ว', value: 'last_month' },
  { label: '7 วันล่าสุด', value: 'last_7' },
  { label: '30 วันล่าสุด', value: 'last_30' }
]

function formatDateToString(d) {
  if (!d) return ''
  const t = new Date(d)
  if (isNaN(t)) return ''
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`
}

export default function DateRangePicker({ value, onChange }) {
  const [isOpen, setIsOpen] = useState(false)
  const buttonRef = useRef(null)
  
  // Local state for the popover
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [selectedPreset, setSelectedPreset] = useState('all')

  useEffect(() => {
    if (value) {
      setStart(value.start || '')
      setEnd(value.end || '')
      setSelectedPreset(value.preset || 'all')
    }
  }, [value])

  const handleApply = () => {
    onChange({ start, end, preset: selectedPreset })
    setIsOpen(false)
  }

  const applyPreset = (preset) => {
    setSelectedPreset(preset)
    const today = new Date()
    let s = new Date()
    let e = new Date()
    switch (preset) {
      case 'all':
        setStart(''); setEnd(''); return;
      case 'today':
        break;
      case 'yesterday':
        s.setDate(s.getDate() - 1); e.setDate(e.getDate() - 1);
        break;
      case 'this_week':
        const day = s.getDay()
        const diff = s.getDate() - day + (day === 0 ? -6 : 1) // align to Monday
        s.setDate(diff)
        break;
      case 'this_month':
        s = new Date(today.getFullYear(), today.getMonth(), 1)
        e = new Date(today.getFullYear(), today.getMonth() + 1, 0)
        break;
      case 'last_month':
        s = new Date(today.getFullYear(), today.getMonth() - 1, 1)
        e = new Date(today.getFullYear(), today.getMonth(), 0)
        break;
      case 'last_7':
        s.setDate(s.getDate() - 6)
        break;
      case 'last_30':
        s.setDate(s.getDate() - 29)
        break;
    }
    setStart(formatDateToString(s))
    setEnd(formatDateToString(e))
  }

  const getDisplayText = () => {
    if (value?.preset === 'all' || (!value?.start && !value?.end)) return 'ช่วงวันที่ทั้งหมด'
    if (value?.start && value?.end) {
      const sDate = new Date(value.start).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })
      let eDate = value.end
      if (value.start !== value.end) {
        eDate = new Date(value.end).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })
        return `${sDate} - ${eDate}`
      }
      return sDate
    }
    return 'เลือกช่วงวันที่'
  }

  return (
    <div style={{ position: 'relative' }}>
      <button 
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '8px',
          padding: '0 12px', height: 38, minWidth: 220, fontSize: '0.85rem', color: 'var(--ink)', cursor: 'pointer'
        }}
      >
        <span>{getDisplayText()}</span>
        <span style={{ color: 'var(--ink-3)' }}>▼</span>
      </button>

      {isOpen && createPortal(
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 9999 }} onClick={() => setIsOpen(false)} />
          <div 
            style={{
              position: 'absolute', zIndex: 10000,
              top: buttonRef.current?.getBoundingClientRect().bottom + 4 + window.scrollY,
              left: buttonRef.current?.getBoundingClientRect().left + window.scrollX,
              background: 'var(--surface)', borderRadius: '12px', padding: '16px',
              boxShadow: '0 10px 40px rgba(0,0,0,0.1)', border: '1px solid var(--line)',
              width: 340, animation: 'slideUp 0.15s ease'
            }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', gap: '12px', marginBottom: '16px' }}>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--ink-2)', marginBottom: '4px' }}>วันที่เริ่มต้น</label>
                <input type="date" value={start} max={end || undefined} onChange={e => { setStart(e.target.value); setSelectedPreset('custom') }} style={{ width: '100%', padding: '6px', borderRadius: '6px', border: '1px solid var(--line-strong)', fontSize: '0.85rem' }} />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--ink-2)', marginBottom: '4px' }}>วันที่สิ้นสุด</label>
                <input type="date" value={end} min={start || undefined} onChange={e => { setEnd(e.target.value); setSelectedPreset('custom') }} style={{ width: '100%', padding: '6px', borderRadius: '6px', border: '1px solid var(--line-strong)', fontSize: '0.85rem' }} />
              </div>
            </div>

            <p style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--ink)', margin: '0 0 10px 0' }}>เลือกช่วงเวลาด่วน:</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '8px', marginBottom: '16px' }}>
              {ranges.map(r => (
                <button
                  key={r.value}
                  onClick={() => applyPreset(r.value)}
                  style={{
                    padding: '8px', borderRadius: '6px', fontSize: '0.8rem', cursor: 'pointer',
                    background: selectedPreset === r.value ? 'var(--link-bg)' : 'var(--raised)',
                    color: selectedPreset === r.value ? 'var(--link)' : 'var(--ink-2)',
                    border: `1px solid ${selectedPreset === r.value ? 'var(--link-bg)' : 'var(--line)'}`,
                    fontWeight: selectedPreset === r.value ? 600 : 400
                  }}
                >
                  {r.label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '12px', borderTop: '1px solid var(--raised)' }}>
              <button 
                onClick={handleApply}
                style={{ background: 'var(--link)', color: 'var(--on-ink)', border: 'none', padding: '6px 16px', borderRadius: '6px', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer' }}
              >
                ตกลง
              </button>
            </div>
          </div>
        </>,
        document.body
      )}
    </div>
  )
}
