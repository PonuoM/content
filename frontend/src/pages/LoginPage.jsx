import { useRef, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { Logo } from '../lib/yt'

/** Sign-in page — plain, follows the site theme. */
export default function LoginPage() {
  const { login } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [remember, setRemember] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [caps, setCaps] = useState(false)
  const passRef = useRef(null)

  const onCaps = e => { if (e.getModifierState) setCaps(e.getModifierState('CapsLock')) }

  const handleSubmit = async e => {
    e.preventDefault()
    setError('')
    setLoading(true)
    const result = await login(username, password, remember)
    if (!result.success) {
      setError(result.error || 'เข้าสู่ระบบไม่สำเร็จ')
      setPassword('')
      passRef.current?.focus()
    }
    setLoading(false)
  }

  return (
    <div className="signin">
      <form className="signin__card" onSubmit={handleSubmit}>
        <Logo />

        <h1 className="signin__title">ลงชื่อเข้าใช้</h1>
        <p className="signin__sub">เพื่อไปยัง Content Tracker</p>

        {error && <div className="signin__error" role="alert">{error}</div>}

        <label className="studio-field signin__field">
          <span className="studio-field__label">ชื่อผู้ใช้</span>
          <input id="username" name="username" autoComplete="username" type="text" value={username}
            onChange={e => setUsername(e.target.value)} required autoFocus />
        </label>

        <label className="studio-field signin__field signin__field--pw">
          <span className="studio-field__label">รหัสผ่าน</span>
          <input ref={passRef} id="password" name="password" autoComplete="current-password" type={showPw ? 'text' : 'password'} value={password}
            onBlur={() => setCaps(false)}
            onKeyDown={onCaps} onKeyUp={onCaps}
            onChange={e => setPassword(e.target.value)} required />
          <button type="button" className="signin__eye" onMouseDown={e => e.preventDefault()}
            onClick={() => { setShowPw(v => !v); passRef.current?.focus() }}
            aria-label={showPw ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'} title={showPw ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}>
            {showPw
              ? <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
              : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>}
          </button>
        </label>
        {caps && (
          <div className="signin__caps" role="status">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4 4 13h5v7h6v-7h5z"/></svg>
            เปิด Caps Lock อยู่
          </div>
        )}

        <div className="signin__actions">
          <label className="signin__remember"><input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} /> จดจำไว้ 30 วัน</label>
          <button type="submit" className="btn btn--primary" disabled={loading}>{loading ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}</button>
        </div>
      </form>
    </div>
  )
}
