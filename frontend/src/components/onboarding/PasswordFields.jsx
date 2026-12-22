import { useState } from 'react'
import { PASSWORD_RULES, passwordErrors } from '../../lib/passwordPolicy'

const EMPTY = { current: '', next: '', confirm: '' }
export const emptyPasswords = () => ({ ...EMPTY })

/** True when the three fields are filled, the new one passes every rule and both copies match. */
export function passwordsReady(v, username) {
  return !!v.current && !!v.next && v.next === v.confirm && v.next !== v.current && passwordErrors(v.next, username).length === 0
}

function Eye({ open }) {
  return open
    ? <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
    : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
}

function Field({ label, value, onChange, autoFocus, autoComplete, invalid }) {
  const [show, setShow] = useState(false)
  return (
    <label className={`pwf__field${invalid ? ' is-invalid' : ''}`}>
      <span className="pwf__label">{label}</span>
      <input type={show ? 'text' : 'password'} value={value} autoFocus={autoFocus} autoComplete={autoComplete}
        onChange={e => onChange(e.target.value)} />
      <button type="button" className="pwf__eye" onClick={() => setShow(s => !s)} aria-label={show ? 'ซ่อนรหัส' : 'แสดงรหัส'}><Eye open={show} /></button>
    </label>
  )
}

/** Current / new / confirm, with the live rule checklist and a strength bar. */
export default function PasswordFields({ value, onChange, username = '', autoFocus = false }) {
  const set = k => v => onChange({ ...value, [k]: v })
  const errors = passwordErrors(value.next, username)
  const passed = PASSWORD_RULES.length - errors.length
  const typed = value.next.length > 0
  const mismatch = value.confirm.length > 0 && value.confirm !== value.next
  const sameAsOld = typed && value.next === value.current
  const level = !typed ? 0 : errors.length === 0 ? (value.next.length >= 12 ? 4 : 3) : passed >= 5 ? 2 : 1
  const levelText = ['', 'อ่อนมาก', 'ยังไม่ผ่าน', 'ใช้ได้', 'แข็งแรง'][level]

  return (
    <div className="pwf">
      <Field label="รหัสผ่านปัจจุบัน" value={value.current} onChange={set('current')} autoFocus={autoFocus} autoComplete="current-password" />
      <Field label="รหัสผ่านใหม่" value={value.next} onChange={set('next')} autoComplete="new-password" invalid={sameAsOld} />
      {typed && (
        <div className={`pwf__meter pwf__meter--${level}`} aria-live="polite">
          <div className="pwf__bars">{[1, 2, 3, 4].map(i => <span key={i} className={i <= level ? 'on' : ''} />)}</div>
          <span className="pwf__level">{levelText}</span>
        </div>
      )}
      <ul className="pwf__rules">
        {PASSWORD_RULES.map(r => {
          const ok = typed && !errors.includes(r.code)
          return (
            <li key={r.code} className={ok ? 'ok' : typed ? 'bad' : ''}>
              <span className="pwf__tick" aria-hidden="true">
                {ok ? <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg> : null}
              </span>
              {r.label}
            </li>
          )
        })}
        {sameAsOld && <li className="bad"><span className="pwf__tick" />ต้องไม่ซ้ำกับรหัสเดิม</li>}
      </ul>
      <Field label="ยืนยันรหัสผ่านใหม่" value={value.confirm} onChange={set('confirm')} autoComplete="new-password" invalid={mismatch} />
      {mismatch && <div className="pwf__error">รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน</div>}
    </div>
  )
}
