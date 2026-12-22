import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import Modal from '../ui/Modal'
import { Avatar } from '../../lib/yt'
import { useApi } from '../../hooks/useApi'
import { useAuth } from '../../contexts/AuthContext'
import { useCompany } from '../../contexts/CompanyContext'
import { getThemePref, setThemePref } from '../../lib/theme'
import { canUseBackOffice } from './Sidebar'
import PasswordFields, { emptyPasswords, passwordsReady } from '../onboarding/PasswordFields'
import { START_TOUR_EVENT } from '../onboarding/Onboarding'

const ROLE_LABEL = { admin: 'ผู้ดูแลระบบ', creator: 'ผู้สร้างคอนเทนต์', tester: 'ผู้ทดสอบ' }
const I = (d) => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{d}</svg>

/** Avatar in the header → account menu, like YouTube (channel, Studio, password, sign out). */
export default function AccountMenu() {
  const { user, logout, updateUser } = useAuth()
  const { selectedCompany } = useCompany()
  const navigate = useNavigate()
  const api = useApi()
  const [open, setOpen] = useState(false)
  const [panel, setPanel] = useState('main') // 'main' | 'theme'
  const [theme, setTheme] = useState(getThemePref)
  const backOffice = canUseBackOffice(user)
  const [pwOpen, setPwOpen] = useState(false)
  const [pw, setPw] = useState(emptyPasswords)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const close = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    const esc = e => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc) }
  }, [open])

  useEffect(() => { if (!open) setPanel('main') }, [open])
  const go = path => { setOpen(false); navigate(path) }
  const pickTheme = t => { setThemePref(t); setTheme(t) }
  const THEMES = [['system', 'ใช้ธีมของอุปกรณ์'], ['dark', 'ธีมมืด'], ['light', 'ธีมสว่าง']]
  const themeLabel = THEMES.find(([k]) => k === theme)?.[1]

  const savePassword = async () => {
    if (!passwordsReady(pw, user?.username)) return
    try {
      await api.put('/auth/password.php', { current_password: pw.current, new_password: pw.next })
      toast.success('เปลี่ยนรหัสผ่านสำเร็จ')
      updateUser({ password_weak: false })
      setPwOpen(false)
      setPw(emptyPasswords())
    } catch (e) { toast.error(e.message || 'เปลี่ยนรหัสผ่านไม่สำเร็จ') }
  }

  return (
    <div className="acct" ref={ref}>
      <Avatar name={user?.display_name} src={user?.avatar} size={32} title="บัญชีของคุณ" onClick={() => setOpen(o => !o)} />
      {open && (
        <div className="acct__menu" role="menu">
          {panel === 'theme' ? (
            <>
              <div className="acct__panel-head">
                <button className="acct__back" onClick={() => setPanel('main')} aria-label="กลับ">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><line x1="20" y1="12" x2="4" y2="12" /><polyline points="10 6 4 12 10 18" /></svg>
                </button>
                <span>รูปลักษณ์</span>
              </div>
              <div className="acct__sep" />
              <div className="acct__note">การตั้งค่าจะใช้กับเบราว์เซอร์นี้เท่านั้น</div>
              {THEMES.map(([k, label]) => (
                <button key={k} className="acct__item" role="menuitemradio" aria-checked={theme === k} onClick={() => pickTheme(k)}>
                  <span className="acct__check">{theme === k && <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="5 12 10 17 19 7" /></svg>}</span>
                  {label}
                </button>
              ))}
            </>
          ) : (
            <>
              <div className="acct__head">
                <Avatar name={user?.display_name} src={user?.avatar} size={40} />
                <div className="acct__who">
                  <div className="acct__name">{user?.display_name}</div>
                  <div className="acct__sub">@{user?.username} · {ROLE_LABEL[user?.role] || user?.role}</div>
                  <button className="acct__link" onClick={() => go(`/channel/${user?.id}`)}>ดูช่องของคุณ</button>
                </div>
              </div>
              <div className="acct__sep" />
              <button className="acct__item" onClick={() => go('/studio')}>{I(<><rect x="2" y="4" width="20" height="16" rx="4"/><path d="m10 9 5 3-5 3z"/></>)}Studio ของฉัน</button>
              <button className="acct__item" onClick={() => go('/my-clips?view=galleries')}>{I(<><rect x="3" y="6" width="14" height="14" rx="2"/><path d="M7 3h12a2 2 0 0 1 2 2v12"/></>)}แกลเลอรี่ของฉัน</button>
              {backOffice && (
                <button className="acct__item" onClick={() => go('/manage')}>{I(<><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></>)}ตั้งค่าหลังบ้าน</button>
              )}
              <div className="acct__sep" />
              <button className="acct__item" onClick={() => setPanel('theme')}>
                {I(<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>)}
                <span className="acct__grow">รูปลักษณ์: {themeLabel}</span>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><polyline points="9 6 15 12 9 18" /></svg>
              </button>
              <button className="acct__item" onClick={() => { setOpen(false); setPwOpen(true) }}>{I(<><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></>)}เปลี่ยนรหัสผ่าน</button>
              <button className="acct__item" onClick={() => { setOpen(false); window.dispatchEvent(new Event(START_TOUR_EVENT)) }}>{I(<><circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></>)}ดูทัวร์แนะนำ</button>
              <button className="acct__item" onClick={logout}>{I(<><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></>)}ออกจากระบบ</button>
              {selectedCompany?.name && <><div className="acct__sep" /><div className="acct__meta">บริษัท: {selectedCompany.name}</div></>}
            </>
          )}
        </div>
      )}

      <Modal isOpen={pwOpen} onClose={() => setPwOpen(false)} title="เปลี่ยนรหัสผ่าน"
        footer={<>
          <button className="btn btn--secondary" onClick={() => setPwOpen(false)}>ยกเลิก</button>
          <button className="btn btn--primary" onClick={savePassword} disabled={api.loading || !passwordsReady(pw, user?.username)}>{api.loading ? 'กำลังบันทึก...' : 'บันทึก'}</button>
        </>}>
        {pwOpen && <PasswordFields value={pw} onChange={setPw} username={user?.username} autoFocus />}
      </Modal>
    </div>
  )
}
