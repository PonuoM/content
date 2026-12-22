import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApi } from '../hooks/useApi'
import { useAuth } from '../contexts/AuthContext'
import { useCompany } from '../contexts/CompanyContext'
import { adminItems, backOfficeItems } from '../components/layout/Sidebar'
import AdminPage from '../components/ui/AdminPage'

// Where each section's count comes from (the same endpoints its page uses)
const SOURCES = {
  '/manage/content-types': ['/master/content-types.php', 'ประเภท'],
  '/manage/plants': ['/master/plants.php', 'ชนิด'],
  '/manage/products': ['/master/products.php', 'รายการ'],
  '/manage/pages': ['/master/pages.php', 'เพจ'],
  '/manage/users': ['/admin/users.php', 'บัญชี'],
  '/manage/companies': ['/master/companies.php', 'บริษัท'],
}

/** "ตั้งค่าหลังบ้าน" landing page — one card per section the user may open, with a live count. */
export default function ManageHomePage() {
  const api = useApi()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { showPlantField, selectedCompany, loading: companyLoading } = useCompany()
  const items = backOfficeItems(user, showPlantField)
  const [counts, setCounts] = useState({})

  useEffect(() => {
    if (companyLoading) return
    items.forEach(item => {
      const src = SOURCES[item.path]
      if (!src) return
      api.get(src[0]).then(d => {
        const list = Array.isArray(d.data) ? d.data : (d.data?.items || d.data?.users || [])
        setCounts(c => ({ ...c, [item.path]: list.length }))
      }).catch(() => {})
    })
  }, [companyLoading])

  const groups = ['ข้อมูลหลัก', 'ทีม', 'ระบบ']
    .map(g => ({ name: g, items: items.filter(i => i.group === g) }))
    .filter(g => g.items.length)

  return (
    <AdminPage title="ภาพรวมหลังบ้าน" desc={`ตั้งค่าข้อมูลที่ใช้ทั้งระบบ${selectedCompany?.name ? ` · บริษัท ${selectedCompany.name}` : ''}`}>
      {groups.map(g => (
        <section key={g.name} className="bo-home__group">
          <h2 className="bo-home__h">{g.name}</h2>
          <div className="bo-home__grid">
            {g.items.map(item => {
              const src = SOURCES[item.path]
              const n = counts[item.path]
              return (
                <button key={item.path} className="bo-card" onClick={() => navigate(item.path)}>
                  <span className="bo-card__icon">{item.icon}</span>
                  <span className="bo-card__text">
                    <span className="bo-card__title">{item.label}</span>
                    <span className="bo-card__desc">{item.desc}</span>
                  </span>
                  {src && <span className="bo-card__count">{n === undefined ? '–' : n.toLocaleString('th-TH')} <small>{src[1]}</small></span>}
                </button>
              )
            })}
          </div>
        </section>
      ))}
      {items.length < adminItems.length && (
        <p className="bo-home__note">บางส่วนไม่แสดง เพราะบัญชีของคุณไม่มีสิทธิ์เข้าถึง</p>
      )}
    </AdminPage>
  )
}
