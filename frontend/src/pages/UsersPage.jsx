import Select from '../components/ui/Select'
import { useState, useEffect } from 'react'
import Modal from '../components/ui/Modal'
import AdminPage, { AdminCard, AdminSearch } from '../components/ui/AdminPage'
import { useApi } from '../hooks/useApi'
import { Avatar } from '../lib/yt'
import { useCompany } from '../contexts/CompanyContext'

const roleLabels = { admin: 'Admin', creator: 'กราฟฟิค', tester: 'การตลาด' }
const roleColors = { admin: '#7c3aed', creator: 'var(--link)', tester: 'var(--good)' }

const allPermissions = [
  { key: 'dashboard', label: 'แดชบอร์ด' },
  { key: 'my_clips', label: 'คลิปของฉัน' },
  { key: 'all_clips', label: 'คลิปทั้งหมด' },
  { key: 'active_tests', label: 'กำลังทดสอบ' },
  { key: 'results', label: 'ผลลัพธ์' },
  { key: 'reports', label: 'รายงาน' },
  { key: 'manage_data', label: 'จัดการข้อมูล' },
  { key: 'manage_team', label: 'จัดการพนักงาน (บริษัทตัวเอง)' },
]

// สงวนไว้สำหรับ role admin เท่านั้น (บังคับที่ backend ด้วย) — ไม่แสดง checkbox นี้ให้ role อื่น
const adminOnlyPermissions = [
  { key: 'manage_companies', label: 'จัดการบริษัท / สำรองข้อมูล' },
]

const defaultPerms = {
  admin: ['dashboard','my_clips','all_clips','active_tests','results','reports','manage_data','manage_team','manage_companies'],
  creator: ['dashboard','my_clips','all_clips','reports'],
  tester: ['dashboard','all_clips','active_tests','results','reports'],
}

export default function UsersPage() {
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [users, setUsers] = useState([])
  const [showModal, setShowModal] = useState(false)
  const [editUser, setEditUser] = useState(null)
  const [form, setForm] = useState({ username: '', password: '', display_name: '', role: 'creator', permissions: null, is_active: true, extra_company_ids: [] })
  const [useCustomPerms, setUseCustomPerms] = useState(false)
  const [companies, setCompanies] = useState([])
  const api = useApi()
  const { selectedCompany } = useCompany()

  const fetchUsers = async () => {
    try {
      const data = await api.get('/admin/users.php')
      setUsers(data.data || [])
    } catch (e) {}
  }

  const fetchCompanies = async () => {
    try {
      const data = await api.get('/master/companies.php')
      setCompanies(data.data || [])
    } catch (e) {}
  }

  useEffect(() => { fetchUsers(); fetchCompanies() }, [])

  const openCreate = () => {
    setEditUser(null)
    setForm({ username: '', password: '', display_name: '', role: 'creator', permissions: null, is_active: true, extra_company_ids: [] })
    setUseCustomPerms(false)
    setShowModal(true)
  }

  const openEdit = (user) => {
    setEditUser(user)
    setForm({
      username: user.username,
      password: '',
      display_name: user.display_name,
      role: user.role,
      permissions: user.permissions,
      is_active: !!user.is_active,
      company_id: user.company_id ? String(user.company_id) : '',
      extra_company_ids: user.extra_company_ids || [],
    })
    setUseCustomPerms(!!user.permissions)
    setShowModal(true)
  }

  const handleRoleChange = (role) => {
    setForm(p => ({ ...p, role }))
    if (!useCustomPerms) {
      setForm(p => ({ ...p, permissions: null }))
    }
  }

  const togglePerm = (key) => {
    const current = form.permissions || defaultPerms[form.role] || []
    const next = current.includes(key) ? current.filter(k => k !== key) : [...current, key]
    setForm(p => ({ ...p, permissions: next }))
  }

  const toggleCustomPerms = () => {
    if (useCustomPerms) {
      setUseCustomPerms(false)
      setForm(p => ({ ...p, permissions: null }))
    } else {
      setUseCustomPerms(true)
      setForm(p => ({ ...p, permissions: defaultPerms[p.role] || [] }))
    }
  }

  const toggleExtraCompany = (id) => {
    setForm(p => ({ ...p, extra_company_ids: p.extra_company_ids.includes(id) ? p.extra_company_ids.filter(c => c !== id) : [...p.extra_company_ids, id] }))
  }

  const handleSubmit = async () => {
    try {
      if (editUser) {
        const body = { id: editUser.id, display_name: form.display_name, role: form.role, permissions: useCustomPerms ? form.permissions : null, is_active: form.is_active }
        if (form.role !== 'admin') body.extra_company_ids = form.extra_company_ids
        if (form.password) body.password = form.password
        const moving = form.company_id && form.company_id !== String(editUser.company_id ?? '')
        if (moving) {
          const target = companies.find(c => String(c.id) === form.company_id)?.name
          if (!confirm(`ย้าย "${form.display_name}" ไปบริษัท "${target}"?\nหลังย้าย user นี้จะไม่แสดงในรายการของบริษัทนี้แล้ว`)) return
          body.company_id = Number(form.company_id)
        }
        await api.put('/admin/users.php', body)
      } else {
        if (!form.username || !form.password || !form.display_name) return alert('กรุณากรอกข้อมูลให้ครบ')
        await api.post('/admin/users.php', { username: form.username, password: form.password, display_name: form.display_name, role: form.role, permissions: useCustomPerms ? form.permissions : null, extra_company_ids: form.role === 'admin' ? [] : form.extra_company_ids })
      }
      setShowModal(false)
      fetchUsers()
    } catch (e) { alert(e.message) }
  }

  const handleDeactivate = async (user) => {
    const action = user.is_active ? 'ปิดการใช้งาน' : 'เปิดการใช้งาน'
    if (!confirm(`${action} "${user.display_name}"?`)) return
    try {
      await api.put('/admin/users.php', { id: user.id, is_active: !user.is_active })
      fetchUsers()
    } catch (e) { alert(e.message) }
  }

  // The user's own company: always visible to them, so its box is ticked and locked
  const ownCompanyId = editUser ? form.company_id : String(selectedCompany?.id ?? '')
  const companyNames = ids => ids.map(id => companies.find(c => Number(c.id) === Number(id))?.name).filter(Boolean)

  const effectivePerms = useCustomPerms ? (form.permissions || []) : (defaultPerms[form.role] || [])

  const uq = search.trim().toLowerCase()
  const shownUsers = users
    .filter(u => roleFilter === 'all' || (roleFilter === 'off' ? !u.is_active : (u.is_active && u.role === roleFilter)))
    .filter(u => !uq || `${u.display_name} ${u.username}`.toLowerCase().includes(uq))
  const roleCount = r => users.filter(u => r === 'off' ? !u.is_active : (u.is_active && u.role === r)).length

  return (
    <AdminPage
      title="ผู้ใช้"
      desc="บัญชีพนักงาน บทบาท และสิทธิ์เข้าถึงเมนู"
      actions={<button className="btn btn--primary" onClick={openCreate}>เพิ่มผู้ใช้</button>}
      toolbar={<>
        <AdminSearch value={search} onChange={setSearch} placeholder="ค้นหาชื่อหรือ username" />
        <div className="yt-chiprow">
          {[['all', 'ทั้งหมด', users.length], ['admin', 'Admin', roleCount('admin')], ['creator', 'กราฟฟิค', roleCount('creator')], ['tester', 'การตลาด', roleCount('tester')], ['off', 'ปิดใช้งาน', roleCount('off')]]
            .filter(([k, , n]) => k === 'all' || n > 0)
            .map(([k, label, n]) => (
              <button key={k} className={`yt-chip${roleFilter === k ? ' active' : ''}`} onClick={() => setRoleFilter(k)}>{label} <span className="yt-chip__n">{n}</span></button>
            ))}
        </div>
      </>}
    >
      <AdminCard>
      <table className="data-table bo-table">
        <thead>
          <tr>
            <th>ผู้ใช้</th>
            <th>บทบาท</th>
            <th>บริษัท</th>
            <th>สิทธิ์เมนู</th>
            <th>สถานะ</th>
            <th style={{ width: 200 }}></th>
          </tr>
        </thead>
        <tbody>
          {shownUsers.length === 0 && (
            <tr><td colSpan={6} className="bo-table__empty">ไม่พบผู้ใช้ที่ตรงกับการค้นหา</td></tr>
          )}
          {shownUsers.map(user => (
            <tr key={user.id} className="yt-row">
              <td>
                <div className="yt-who">
                  <Avatar name={user.display_name} src={user.avatar} size={36} />
                  <div style={{ opacity: user.is_active ? 1 : 0.55 }}>
                    <div className="yt-who__name">{user.display_name}</div>
                    <div className="yt-who__sub">@{user.username}</div>
                  </div>
                </div>
              </td>
              <td>{roleLabels[user.role]}</td>
              <td>
                {companies.find(c => String(c.id) === String(user.company_id))?.name || '—'}
                {user.role !== 'admin' && user.extra_company_ids?.length > 0 && (
                  <div className="yt-who__sub">ดูได้อีก: {companyNames(user.extra_company_ids).join(', ')}</div>
                )}
              </td>
              <td className="text-secondary">
                {user.permissions ? `กำหนดเอง (${user.permissions.length})` : `ค่าเริ่มต้น (${(user.effective_permissions || []).length})`}
              </td>
              <td><span className={`yt-tag ${user.is_active ? 'yt-tag--on' : 'yt-tag--off'}`}>{user.is_active ? 'ใช้งานอยู่' : 'ปิดใช้งาน'}</span></td>
              <td>
                <div className="yt-row__actions">
                  <button className="btn btn--secondary btn--sm" onClick={() => openEdit(user)}>แก้ไข</button>
                  <button className="btn btn--secondary btn--sm" onClick={() => handleDeactivate(user)}>
                    {user.is_active ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </AdminCard>

      {/* Create/Edit Modal */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editUser ? `แก้ไข: ${editUser.display_name}` : 'เพิ่ม User ใหม่'}
        footer={<>
          <button className="btn btn--primary" onClick={handleSubmit} disabled={api.loading}>
            {api.loading ? '...' : (editUser ? 'บันทึก' : 'สร้าง')}
          </button>
          <button className="btn btn--secondary" onClick={() => setShowModal(false)}>ยกเลิก</button>
        </>}
      >
        <div>
          {/* Username */}
          <div className="form-group">
            <label className="form-label">Username *</label>
            <input className="form-input" value={form.username} onChange={e => setForm(p => ({ ...p, username: e.target.value }))}
              disabled={!!editUser} placeholder="ชื่อเข้าสู่ระบบ" />
          </div>

          {/* Password */}
          <div className="form-group">
            <label className="form-label">{editUser ? 'รหัสผ่านใหม่ (เว้นว่างถ้าไม่เปลี่ยน)' : 'รหัสผ่าน *'}</label>
            <input className="form-input" type="password" value={form.password} onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
              placeholder={editUser ? 'เว้นว่างถ้าไม่เปลี่ยน' : 'รหัสผ่าน'} />
          </div>

          {/* Display Name */}
          <div className="form-group">
            <label className="form-label">ชื่อแสดง *</label>
            <input className="form-input" value={form.display_name} onChange={e => setForm(p => ({ ...p, display_name: e.target.value }))}
              placeholder="ชื่อที่แสดงในระบบ" />
          </div>

          {/* Company — new users always join the currently selected company;
              existing users can be moved to another company when editing. */}
          <div className="form-group">
            <label className="form-label">บริษัท</label>
            {editUser ? (
              <Select className="form-input" value={form.company_id} onChange={e => setForm(p => ({ ...p, company_id: e.target.value }))}>
                {!form.company_id && <option value="">— ไม่ระบุ —</option>}
                {companies.filter(c => Number(c.is_active) || String(c.id) === form.company_id).map(c =><option key={c.id} value={String(c.id)}>{c.name}</option>)}
              </Select>
            ) : (
              <div className="form-input" style={{ background: 'var(--bg-secondary)', color: 'var(--text-secondary)', cursor: 'not-allowed' }}>
                {selectedCompany?.name || '—'}
              </div>
            )}
          </div>

          {/* Role */}
          <div className="form-group">
            <label className="form-label">Role</label>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {Object.entries(roleLabels).map(([key, label]) => (
                <button key={key} type="button"
                  className={`filter-chip${form.role === key ? ' active' : ''}`}
                  onClick={() => handleRoleChange(key)}
                  style={form.role === key ? { background: 'var(--ink)', color: 'var(--on-ink)' } : {}}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Companies this user may switch between */}
          <div className="form-group">
            <label className="form-label">บริษัทที่ดูได้</label>
            {form.role === 'admin' ? (
              <span className="form-hint">Admin ดูได้ทุกบริษัทอยู่แล้ว</span>
            ) : (<>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.375rem', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border)' }}>
                {companies.filter(c => Number(c.is_active) || String(c.id) === ownCompanyId).map(c => {
                  const own = String(c.id) === ownCompanyId
                  const on = own || form.extra_company_ids.includes(Number(c.id))
                  return (
                    <label key={c.id} style={{
                      display: 'flex', alignItems: 'center', gap: '0.375rem',
                      padding: '0.25rem 0.5rem', borderRadius: '6px', fontSize: '0.8rem', cursor: own ? 'default' : 'pointer',
                      background: on ? 'var(--link-bg)' : 'transparent', color: on ? 'var(--link)' : 'var(--text-secondary)',
                    }}>
                      <input type="checkbox" checked={on} disabled={own} onChange={() => toggleExtraCompany(Number(c.id))} />
                      {c.name}{own ? ' (ประจำ)' : ''}
                    </label>
                  )
                })}
              </div>
              <span className="form-hint">ติ๊กมากกว่า 1 บริษัท แล้วผู้ใช้จะมีช่องสลับบริษัทมุมขวาบน</span>
            </>)}
          </div>

          {/* Active */}
          {editUser && (
            <div className="form-group">
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={form.is_active} onChange={e => setForm(p => ({ ...p, is_active: e.target.checked }))} />
                <span className="form-label" style={{ marginBottom: 0 }}>เปิดใช้งาน</span>
              </label>
            </div>
          )}

          {/* Permissions */}
          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <label className="form-label" style={{ marginBottom: 0 }}>Permissions เมนู</label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', fontSize: '0.75rem', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                <input type="checkbox" checked={useCustomPerms} onChange={toggleCustomPerms} />
                กำหนดเอง
              </label>
            </div>

            <div style={{
              display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.375rem',
              padding: '0.75rem', borderRadius: '8px',
              background: useCustomPerms ? 'var(--bg-primary)' : 'var(--bg-secondary)',
              border: `1px solid ${useCustomPerms ? 'var(--accent)' : 'var(--border)'}`,
              opacity: useCustomPerms ? 1 : 0.7,
            }}>
              {[...allPermissions, ...(form.role === 'admin' ? adminOnlyPermissions : [])].map(perm => (
                <label key={perm.key} style={{
                  display: 'flex', alignItems: 'center', gap: '0.375rem',
                  padding: '0.25rem 0.5rem', borderRadius: '6px', fontSize: '0.8rem',
                  cursor: useCustomPerms ? 'pointer' : 'default',
                  background: effectivePerms.includes(perm.key) ? 'var(--link-bg)' : 'transparent',
                  color: effectivePerms.includes(perm.key) ? 'var(--link)' : 'var(--text-secondary)',
                }}>
                  <input type="checkbox" checked={effectivePerms.includes(perm.key)}
                    onChange={() => togglePerm(perm.key)} disabled={!useCustomPerms} />
                  {perm.label}
                </label>
              ))}
            </div>
            {!useCustomPerms && <span className="form-hint">ใช้ default ตาม role — เปิด "กำหนดเอง" เพื่อปรับ</span>}
          </div>
        </div>
      </Modal>
    </AdminPage>
  )
}
