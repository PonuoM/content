import Select from '../ui/Select'
import { useState, useEffect } from 'react'
import { Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import Sidebar, { defaultPerms } from './Sidebar'
import { useAuth } from '../../contexts/AuthContext'
import { useCompany } from '../../contexts/CompanyContext'
import { Logo } from '../../lib/yt'
import AccountMenu from './AccountMenu'
import Onboarding from '../onboarding/Onboarding'

const NARROW = 1100

function useIsNarrow() {
  const [narrow, setNarrow] = useState(() => window.innerWidth < NARROW)
  useEffect(() => {
    const onResize = () => setNarrow(window.innerWidth < NARROW)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return narrow
}

export default function Layout() {
  const [miniSidebar, setMiniSidebar] = useState(() => localStorage.getItem('sidebar_mini') === '1')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [mobileSearch, setMobileSearch] = useState(false)

  const { user } = useAuth()
  const { companies, selectedCompanyId, selectCompany } = useCompany()
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const isNarrow = useIsNarrow()

  // Like YouTube: the watch page and small screens use a slide-in drawer instead of a fixed guide
  const isWatch = location.pathname.startsWith('/watch/')
  const isStudio = location.pathname === '/studio' || location.pathname.startsWith('/studio/')
  const isAdmin = location.pathname === '/manage' || location.pathname.startsWith('/manage/')
  const mode = isNarrow || isWatch ? 'drawer' : (miniSidebar ? 'mini' : 'full')

  const perms = user?.permissions || defaultPerms[user?.role] || defaultPerms.creator
  const canUpload = perms.includes('my_clips')

  // Header search box mirrors ?q= on the all-clips page
  const urlQ = location.pathname === '/all-clips' ? (searchParams.get('q') || '') : ''
  const [q, setQ] = useState(urlQ)
  useEffect(() => { setQ(urlQ) }, [urlQ])

  useEffect(() => { setDrawerOpen(false); setMobileSearch(false) }, [location.pathname])

  const toggleMenu = () => {
    if (mode === 'drawer') setDrawerOpen(o => !o)
    else setMiniSidebar(m => { localStorage.setItem('sidebar_mini', m ? '0' : '1'); return !m })
  }

  const submitSearch = e => {
    e?.preventDefault()
    const term = q.trim()
    navigate(term ? `/all-clips?q=${encodeURIComponent(term)}` : '/all-clips')
    setMobileSearch(false)
  }

  return (
    <>
      <header className={`header yt-header${mobileSearch ? ' is-searching' : ''}`}>
        <div className="yt-header__start">
          <button className="header__menu-btn" onClick={toggleMenu} title="เมนู" aria-label="เมนู">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
          </button>
          <Logo studio={isStudio} admin={isAdmin} onClick={() => navigate(isStudio ? '/studio' : isAdmin ? '/manage' : '/all-clips')} title={isStudio ? 'แดชบอร์ด Studio' : isAdmin ? 'ภาพรวมหลังบ้าน' : 'หน้าแรกผลงาน'} />
        </div>

        <form className="yt-search" data-tour="search" onSubmit={submitSearch} role="search">
          {mobileSearch && (
            <button type="button" className="header__menu-btn yt-search__back" onClick={() => setMobileSearch(false)} aria-label="กลับ">←</button>
          )}
          <div className="yt-search__box">
            <svg className="yt-search__icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input
              type="text"
              value={q}
              onChange={e => setQ(e.target.value)}
              placeholder="ค้นหาผลงาน ผู้สร้าง สินค้า หรือ #ID"
              aria-label="ค้นหา"
              autoFocus={mobileSearch}
            />
            {q && <button type="button" className="yt-search__clear" onClick={() => setQ('')} aria-label="ล้าง">✕</button>}
          </div>
          <button type="submit" className="yt-search__btn" title="ค้นหา" aria-label="ค้นหา">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          </button>
        </form>

        <div className="yt-header__end">
          <button className="header__menu-btn yt-search-toggle" onClick={() => setMobileSearch(true)} aria-label="ค้นหา">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          </button>
          {canUpload && (
            <button className="yt-create" data-tour="create" onClick={() => navigate(isStudio ? '/studio/content?upload=1' : '/my-clips?upload=1')} title="อัปโหลดผลงาน">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              <span>สร้าง</span>
            </button>
          )}
          {user?.role === 'admin' && companies.length > 1 && (
            <Select
              className="yt-company"
              value={selectedCompanyId || ''}
              onChange={e => {
                selectCompany(e.target.value)
                window.location.reload() // Reload to re-fetch all data with new company
              }}
              title="เลือกบริษัท"
            >
              {companies.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Select>
          )}
          <div data-tour="account" className="tour-anchor"><AccountMenu /></div>
        </div>
      </header>

      <div className="app">
        <Sidebar mode={mode} open={drawerOpen} onClose={() => setDrawerOpen(false)} studio={isStudio} admin={isAdmin} />
        {mode === 'drawer' && drawerOpen && <div className="yt-backdrop" onClick={() => setDrawerOpen(false)} />}
        <main className={`main-content main-content--${mode}${isWatch ? ' main-content--watch' : ''}`}>
          <div key={location.pathname} className="page-transition">
            <Outlet />
          </div>
        </main>
      </div>
      <Onboarding />
    </>
  )
}
