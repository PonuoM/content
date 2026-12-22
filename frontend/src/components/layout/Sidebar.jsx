import { NavLink, useLocation } from 'react-router-dom'
import { Avatar, Logo } from '../../lib/yt'
import AvatarEditor from '../ui/AvatarEditor'
import { useAuth } from '../../contexts/AuthContext'
import { useCompany } from '../../contexts/CompanyContext'

// SVG icon components
const I = (children) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
)
const icons = {
  home: I(<><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h5v-6h4v6h5V9.5"/></>),
  gallery: I(<><rect x="3" y="6" width="14" height="14" rx="2"/><path d="M7 3h12a2 2 0 0 1 2 2v12"/><path d="m8 10 5 3-5 3z"/></>),
  play: I(<><rect x="2" y="4" width="20" height="16" rx="4"/><path d="m10 9 5 3-5 3z"/></>),
  back: I(<polyline points="15 18 9 12 15 6"/>),
  gear: I(<><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></>),
  studio: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>
    </svg>
  ),
  dashboard: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
      <rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>
    </svg>
  ),
  myClips: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/>
      <polyline points="14 2 14 8 20 8"/>
      <circle cx="10" cy="13" r="2"/><path d="m20 17-1.09-1.09a2 2 0 0 0-2.82 0L10 22"/>
    </svg>
  ),
  allClips: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
    </svg>
  ),
  tests: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v11m0 0H3m6 0h12m0 0V9m0 6v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-6"/>
    </svg>
  ),
  results: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
    </svg>
  ),
  reports: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/>
      <line x1="6" y1="20" x2="6" y2="14"/>
    </svg>
  ),
  employeeReport: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>
      <circle cx="9" cy="7" r="4"/>
      <path d="M22 11l-3 3-2-2"/>
    </svg>
  ),
  contentTypes: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/>
      <line x1="7" y1="7" x2="7.01" y2="7"/>
    </svg>
  ),
  plants: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22V12"/><path d="M5 12C5 7 9 3 12 3c3 0 7 4 7 9"/>
      <path d="M5 12c-2 0-3 1-3 3s1 3 3 3h14c2 0 3-1 3-3s-1-3-3-3"/>
    </svg>
  ),
  products: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
    </svg>
  ),
  pages: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 4h16v2.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4z"/>
      <path d="M4 10h16"/><path d="M4 16h16"/><path d="M4 21h16"/>
    </svg>
  ),
  users: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
      <circle cx="9" cy="7" r="4"/>
      <path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
    </svg>
  ),
  backup: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
      <polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>
    </svg>
  ),
  company: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18"/>
      <path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/>
      <path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/>
      <path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/>
    </svg>
  ),
}

// Grouped like YouTube's guide: main, "คุณ", testing, reports
const menuGroups = [
  { title: null, items: [
    { path: '/',          icon: icons.dashboard, label: 'แดชบอร์ด',      perm: 'dashboard', end: true },
    { path: '/all-clips', icon: icons.home,      label: 'ผลงานทั้งหมด',  perm: 'all_clips' },
  ]},
  { title: 'คุณ', items: [
    { path: '/my-clips',  icon: icons.myClips,   label: 'ผลงานของฉัน',   perm: 'my_clips' },
    { path: '/my-clips?view=galleries', icon: icons.gallery, label: 'แกลเลอรี่ของฉัน', perm: 'my_clips', match: '/my-clips?view=galleries' },
  ]},
  { title: 'การทดสอบ', items: [
    { path: '/active-tests', icon: icons.tests,  label: 'กำลังทดสอบ',    perm: 'active_tests' },
    { path: '/results',   icon: icons.results,   label: 'ผลลัพธ์',        perm: 'results' },
  ]},
  { title: 'รายงาน', items: [
    { path: '/reports',   icon: icons.reports,   label: 'รายงานภาพรวม',  perm: 'reports', end: true },
    { path: '/reports/employee', icon: icons.employeeReport, label: 'รายงานพนักงาน', perm: 'reports' },
  ]},
]

// Back office ("ตั้งค่าหลังบ้าน") — entered from the profile menu, like Studio
export const adminItems = [
  { path: '/manage/content-types', icon: icons.contentTypes, label: 'ประเภทคอนเทนต์', desc: 'หมวดของผลงาน เช่น TOF, MOF', perm: 'manage_data', group: 'ข้อมูลหลัก' },
  { path: '/manage/plants',   icon: icons.plants,   label: 'พืช',     desc: 'รายชื่อพืชที่ผลงานอ้างถึง', perm: 'manage_data', group: 'ข้อมูลหลัก' },
  { path: '/manage/products', icon: icons.products, label: 'สินค้า',  desc: 'สินค้าและพืชที่ใช้ได้', perm: 'manage_data', group: 'ข้อมูลหลัก' },
  { path: '/manage/pages',    icon: icons.pages,    label: 'เพจ',     desc: 'เพจ/ช่องทางที่ใช้ทดสอบผลงาน', perm: 'manage_data', group: 'ข้อมูลหลัก' },
  { path: '/manage/users',    icon: icons.users,    label: 'ผู้ใช้',   desc: 'บัญชีพนักงาน บทบาท และสิทธิ์เมนู', perm: 'manage_team', group: 'ทีม' },
  { path: '/manage/companies', icon: icons.company,  label: 'บริษัท', desc: 'บริษัทในระบบ', perm: 'manage_companies', group: 'ทีม' },
  { path: '/manage/backup',   icon: icons.backup,   label: 'สำรองข้อมูล', desc: 'สำรองไฟล์ขึ้น Google Drive', perm: 'manage_companies', group: 'ระบบ' },
]

/** Back-office items this user may open (manage_companies is admin-role-only, like the backend). */
export function backOfficeItems(user, showPlantField = true) {
  const perms = user?.permissions || defaultPerms[user?.role] || defaultPerms.creator
  return adminItems
    .filter(item => perms.includes(item.perm))
    .filter(item => showPlantField || item.path !== '/manage/plants')
    .filter(item => item.perm !== 'manage_companies' || user?.role === 'admin')
}
export const canUseBackOffice = user => backOfficeItems(user).length > 0

// manage_team = จัดการพนักงาน scoped ตามบริษัทตัวเอง (ให้ role อื่นนอกจาก admin ขอเพิ่มได้)
// manage_companies = จัดการบริษัท/สำรองข้อมูล — สงวนไว้สำหรับ admin เท่านั้น (บังคับที่ backend ด้วย)
export const defaultPerms = {
  admin:   ['dashboard','my_clips','all_clips','active_tests','results','reports','manage_data','manage_team','manage_companies'],
  tester:  ['dashboard','all_clips','active_tests','results','reports'],
  creator: ['dashboard','my_clips','all_clips','reports'],
}

const studioItems = [
  { path: '/studio',          icon: icons.dashboard, label: 'แดชบอร์ด',     end: true },
  { path: '/studio/content',  icon: icons.myClips,   label: 'เนื้อหา' },
  { path: '/studio/insights', icon: icons.reports,   label: 'ข้อมูลเชิงลึก' },
]
const ROLE_LABEL = { admin: 'ผู้ดูแลระบบ', creator: 'ผู้สร้างคอนเทนต์', tester: 'ผู้ทดสอบ' }

export default function Sidebar({ mode = 'full', open = false, onClose, studio = false, admin = false }) {
  const collapsed = mode === 'mini'
  const { user } = useAuth()
  const { showPlantField, selectedCompany } = useCompany()
  const location = useLocation()
  const perms = user?.permissions || defaultPerms[user?.role] || defaultPerms.creator

  const groups = menuGroups
    .map(g => ({ ...g, items: g.items.filter(item => perms.includes(item.perm)) }))
    .filter(g => g.items.length)
  const visibleAdminItems = backOfficeItems(user, showPlantField)

  // "แกลเลอรี่ของฉัน" lives on /my-clips?view=galleries, so query-aware matching is needed
  const here = location.pathname + location.search
  const isActive = item => {
    if (item.match) return here === item.match
    if (item.path === '/my-clips') return location.pathname === '/my-clips' && !location.search.includes('view=galleries')
    return item.end ? location.pathname === item.path : (location.pathname === item.path || location.pathname.startsWith(item.path + '/'))
  }

  const Item = ({ item }) => (
    <NavLink to={item.path} title={collapsed ? item.label : undefined}
      className={() => `sidebar__item${isActive(item) ? ' active' : ''}`}>
      <span className="sidebar__item-icon">{item.icon}</span>
      <span className="sidebar__item-label">{item.label}</span>
    </NavLink>
  )

  return (
    <aside data-tour="nav" className={`sidebar sidebar--${mode}${collapsed ? ' collapsed' : ''}${mode === 'drawer' && open ? ' open' : ''}`} style={{ display: 'flex', flexDirection: 'column' }}>
      {mode === 'drawer' && (
        <div className="sidebar__drawer-head">
          <button className="header__menu-btn" onClick={onClose} aria-label="ปิดเมนู">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
          </button>
          <Logo studio={studio} admin={admin} />
        </div>
      )}
      <div className="sidebar__scroll">
        {admin ? (
          <>
            {!collapsed && (
              <div className="bo-side">
                <div className="bo-side__icon">{icons.gear}</div>
                <div className="bo-side__title">ตั้งค่าหลังบ้าน</div>
                <div className="bo-side__sub">{selectedCompany?.name || 'ทุกบริษัท'}</div>
              </div>
            )}
            <Item item={{ path: '/manage', icon: icons.dashboard, label: 'ภาพรวม', end: true }} />
            {['ข้อมูลหลัก', 'ทีม', 'ระบบ'].map(gname => {
              const items = visibleAdminItems.filter(i => i.group === gname)
              if (!items.length) return null
              return (
                <div key={gname} className="sidebar__group">
                  <div className="sidebar__divider" />
                  {!collapsed && <div className="sidebar__section-title">{gname}</div>}
                  {items.map(item => <Item key={item.path} item={item} />)}
                </div>
              )
            })}
            <div className="sidebar__divider" />
            <Item item={{ path: '/all-clips', icon: icons.back, label: 'ออกจากหลังบ้าน', match: '__never' }} />
          </>
        ) : studio ? (
          <>
            <div className={`studio-side${collapsed ? ' studio-side--mini' : ''}`}>
              {collapsed
                ? <Avatar name={user?.display_name} src={user?.avatar} size={32} />
                : <>
                    <AvatarEditor size={112} />
                    <div className="studio-side__label">ช่องของคุณ</div>
                    <div className="studio-side__name">{user?.display_name}</div>
                    <div className="studio-side__sub">{ROLE_LABEL[user?.role] || user?.role}{selectedCompany ? ` · ${selectedCompany.name}` : ''}</div>
                  </>}
            </div>
            {studioItems.map(item => <Item key={item.path} item={item} />)}
            <div className="sidebar__divider" />
            <Item item={{ path: '/all-clips', icon: icons.back, label: 'ออกจาก Studio', match: '__never' }} />
          </>
        ) : (
          <>
            {groups.map((g, gi) => (
              <div key={gi} className="sidebar__group">
                {gi > 0 && <div className="sidebar__divider" />}
                {g.title && !collapsed && <div className="sidebar__section-title">{g.title}{g.title === 'คุณ' && <span aria-hidden> ›</span>}</div>}
                {g.items.map(item => <Item key={item.path} item={item} />)}
              </div>
            ))}
          </>
        )}
        {!collapsed && (
          <div className="sidebar__foot">
            {selectedCompany?.name ? `${selectedCompany.name} · ` : ''}Content Tracker<br />© {new Date().getFullYear()} Prima49
          </div>
        )}
      </div>
    </aside>
  )
}
