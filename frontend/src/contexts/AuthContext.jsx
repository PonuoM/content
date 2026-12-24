import { createContext, useContext, useState, useEffect, useCallback } from 'react'

const AuthContext = createContext(null)

// Set localStorage's selected_company_id BEFORE React commits/mounts any page,
// so the very first data fetch (plants/products/content-types/list) is already
// scoped correctly. Without this, a stale value left over from a previous
// session/company on the same browser causes a flash of the wrong company's
// data — CompanyContext's own useEffect fixes it too late (child pages mount
// and fire their fetches before an ancestor's effect runs).
function syncCompanyIdToStorage(user) {
  if (user && user.role !== 'admin' && user.company_id) {
    // Keep the company they last switched to, as long as they may still see it
    const allowed = (user.company_ids || [user.company_id]).map(String)
    if (!allowed.includes(localStorage.getItem('selected_company_id'))) {
      localStorage.setItem('selected_company_id', String(user.company_id))
    }
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Check existing session
    fetch('/backend/auth/login.php', { credentials: 'include' })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          syncCompanyIdToStorage(data.data)
          setUser(data.data)
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const login = useCallback(async (username, password, remember) => {
    const res = await fetch('/backend/auth/login.php', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, remember }),
    })
    const data = await res.json()
    if (data.success) {
      syncCompanyIdToStorage(data.data)
      setUser(data.data)
      return { success: true, user: data.data }
    }
    return { success: false, error: data.error }
  }, [])

  const logout = useCallback(async () => {
    await fetch('/backend/auth/login.php?action=logout', { method: 'POST', credentials: 'include' })
    setUser(null)
  }, [])

  const updateUser = useCallback((updates) => {
    setUser(prev => prev ? { ...prev, ...updates } : prev)
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
