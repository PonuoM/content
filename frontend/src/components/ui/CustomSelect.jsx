import Select from './Select'

/** Pill dropdown used in filter bars — same popover as every other list in the system. */
export default function CustomSelect({ value, onChange, options = [], placeholder = 'เลือก...', style = {}, minWidth = 140 }) {
  return (
    <Select
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      className="pick-trigger--pill"
      style={{ minWidth, ...style }}
    >
      {options.map((o, i) => <option key={i} value={o.value}>{o.label}</option>)}
    </Select>
  )
}
