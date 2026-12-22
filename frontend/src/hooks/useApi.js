import { useState } from 'react'

const API_BASE = '/backend'

function injectCompanyId(url) {
  const companyId = localStorage.getItem('selected_company_id')
  if (!companyId) return url
  const sep = url.includes('?') ? '&' : '?'
  return `${url}${sep}company_id=${companyId}`
}

export function useApi() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const request = async (url, options = {}) => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`${API_BASE}${url}`, {
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...options.headers },
        ...options,
      })
      const data = await res.json()
      if (!res.ok || data.error) {
        throw new Error(data.error || 'เกิดข้อผิดพลาด')
      }
      return data
    } catch (err) {
      setError(err.message)
      throw err
    } finally {
      setLoading(false)
    }
  }

  const get = (url) => request(injectCompanyId(url))
  const post = (url, body) => {
    const companyId = localStorage.getItem('selected_company_id')
    const bodyWithCompany = companyId ? { ...body, company_id: companyId } : body
    return request(injectCompanyId(url), { method: 'POST', body: JSON.stringify(bodyWithCompany) })
  }
  const upload = async (url, formData) => {
    setLoading(true)
    setError(null)
    try {
      const companyId = localStorage.getItem('selected_company_id')
      if (companyId) formData.append('company_id', companyId)

      const res = await fetch(`${API_BASE}${url}`, {
        method: 'POST',
        credentials: 'include',
        body: formData,
      })
      const data = await res.json()
      if (!res.ok || data.error) {
        throw new Error(data.error || 'เกิดข้อผิดพลาด')
      }
      return data
    } catch (err) {
      setError(err.message)
      throw err
    } finally {
      setLoading(false)
    }
  }

  const del = (url, body) => request(injectCompanyId(url), { method: 'DELETE', body: JSON.stringify(body) })
  const put = (url, body) => request(injectCompanyId(url), { method: 'PUT', body: JSON.stringify(body) })

  return { loading, error, get, post, upload, del, put }
}
