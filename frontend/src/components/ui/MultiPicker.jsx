import { useMemo } from 'react'
import ComboBox from './ComboBox'

/** "3,7" | [3,7] → ['3','7'] (strings, no duplicates). */
export function idList(value) {
  const raw = Array.isArray(value) ? value : String(value ?? '').split(',')
  const out = []
  raw.forEach(v => { const t = String(v).trim(); if (t && t !== 'null' && !out.includes(t)) out.push(t) })
  return out
}

/**
 * Pick several items from a list: chips for the chosen ones + a search box to add more.
 * options: [{ id, name }], value: id[] (strings or numbers), onChange(id[] as strings).
 */
export default function MultiPicker({ options = [], value, onChange, placeholder = 'เลือก...', morePlaceholder = 'เพิ่มอีก', notFoundText = 'ไม่พบรายการ', max = 10 }) {
  const picked = idList(value)
  const byId = useMemo(() => Object.fromEntries(options.map(o => [String(o.id), o.name])), [options])
  const left = useMemo(() => options.filter(o => !picked.includes(String(o.id))), [options, picked.join(',')])
  const add = id => { const k = String(id ?? ''); if (k && !picked.includes(k) && picked.length < max) onChange([...picked, k]) }
  const remove = k => onChange(picked.filter(x => x !== k))

  return (
    <div className="prov-pick">
      {picked.length > 0 && (
        <div className="prov-pick__chips">
          {picked.map(k => (
            <span key={k} className="prov-pick__chip">
              {byId[k] || `#${k}`}
              <button type="button" onClick={e => { e.stopPropagation(); remove(k) }} aria-label={`เอา ${byId[k] || k} ออก`}>✕</button>
            </span>
          ))}
        </div>
      )}
      {picked.length < max && (
        <ComboBox key={picked.join(',')} options={left} value="" onChange={id => add(id)}
          notFoundText={notFoundText} placeholder={picked.length ? morePlaceholder : placeholder} />
      )}
    </div>
  )
}
