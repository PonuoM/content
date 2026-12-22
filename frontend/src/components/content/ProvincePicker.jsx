import { useMemo } from 'react'
import ComboBox from '../ui/ComboBox'
import { PROVINCES } from '../../lib/provinces'

/** "a,b" | ['a','b'] | null → ['a','b'] (valid provinces only, no duplicates). */
export function provinceList(value) {
  const raw = Array.isArray(value) ? value : String(value || '').split(',')
  const out = []
  raw.forEach(v => { const t = String(v).trim(); if (t && PROVINCES.includes(t) && !out.includes(t)) out.push(t) })
  return out
}

/** Pick several provinces: chips for the chosen ones + a search box to add more. value: string[]. */
export default function ProvincePicker({ value, onChange, placeholder = 'พิมพ์เพื่อค้นหาจังหวัด เช่น จันทบุรี' }) {
  const picked = provinceList(value)
  const options = useMemo(
    () => PROVINCES.filter(p => !picked.includes(p)).map(p => ({ id: p, name: p })),
    [picked.join(',')]
  )
  const add = id => { if (id && !picked.includes(id)) onChange([...picked, id]) }
  const remove = p => onChange(picked.filter(x => x !== p))

  return (
    <div className="prov-pick">
      {picked.length > 0 && (
        <div className="prov-pick__chips">
          {picked.map(p => (
            <span key={p} className="prov-pick__chip">
              {p}
              <button type="button" onClick={e => { e.stopPropagation(); remove(p) }} aria-label={`เอา ${p} ออก`}>✕</button>
            </span>
          ))}
        </div>
      )}
      {/* key resets the box after each pick so it is ready for the next one */}
      <ComboBox key={picked.join(',')} options={options} value="" onChange={id => add(id)}
        notFoundText="ไม่พบจังหวัดนี้" placeholder={picked.length ? 'เพิ่มจังหวัดอื่น' : placeholder} />
    </div>
  )
}
