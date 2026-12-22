import { createContext, useContext, useState, useEffect } from 'react'
import { useAuth } from './AuthContext'

const CompanyContext = createContext(null)

export function CompanyProvider({ children }) {
  const { user } = useAuth()
  const [companies, setCompanies] = useState([])
  const [selectedCompanyId, setSelectedCompanyId] = useState(() => {
    return localStorage.getItem('selected_company_id') || null
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) { setLoading(false); return }

    // Re-arm loading: this effect can re-run after an earlier "no user yet" pass
    // already set loading=false, so it must flip back to true before the fetch
    // below — otherwise pages think company data is ready when it isn't yet.
    setLoading(true)

    // Non-admin users are locked to their own company
    if (user.role !== 'admin' && user.company_id) {
      const cid = String(user.company_id)
      setSelectedCompanyId(cid)
      localStorage.setItem('selected_company_id', cid)
    }

    // Load full company list for everyone (needed to resolve selectedCompany's flags,
    // e.g. uses_plant_field — non-admin just won't get a switcher UI for it)
    fetch('/backend/master/companies.php', { credentials: 'include' })
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          setCompanies(data.data)
          // Auto-select first company if none selected (admin only)
          if (user.role === 'admin' && !selectedCompanyId && data.data.length > 0) {
            const firstId = String(data.data[0].id)
            setSelectedCompanyId(firstId)
            localStorage.setItem('selected_company_id', firstId)
          }
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [user])

  const selectCompany = (id) => {
    const strId = String(id)
    setSelectedCompanyId(strId)
    localStorage.setItem('selected_company_id', strId)
  }

  const selectedCompany = companies.find(c => String(c.id) === String(selectedCompanyId))

  // Fallback to the value captured at login (session) while companies/list is still loading,
  // so fields don't flash visible before the real per-company flag resolves.
  const showPlantField = selectedCompany
    ? !!Number(selectedCompany.uses_plant_field)
    : (user?.company_uses_plant_field ?? true)

  return (
    <CompanyContext.Provider value={{ companies, selectedCompanyId, selectedCompany, selectCompany, showPlantField, loading }}>
      {children}
    </CompanyContext.Provider>
  )
}

export function useCompany() {
  const ctx = useContext(CompanyContext)
  if (!ctx) throw new Error('useCompany must be used within CompanyProvider')
  return ctx
}
