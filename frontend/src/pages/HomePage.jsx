import Select from '../components/ui/Select'
import { useState, useEffect } from 'react'
import ContentGrid from '../components/content/ContentGrid'
import Modal from '../components/ui/Modal'
import StarRating from '../components/ui/StarRating'
import { useApi } from '../hooks/useApi'
import { useAuth } from '../contexts/AuthContext'

const contentTypes = ['ทั้งหมด', 'คลิปขาย', 'ให้ความรู้', 'โปรโมชั่น', 'รีวิว']
const statusFilter = [
  { value: '', label: 'ทุกสถานะ' },
  { value: 'available', label: 'ว่าง' },
  { value: 'testing', label: 'กำลังทดสอบ' },
  { value: 'completed', label: 'ทดสอบแล้ว' },
]

export default function HomePage() {
  const [contents, setContents] = useState([])
  const [total, setTotal] = useState(0)
  const [activeType, setActiveType] = useState('ทั้งหมด')
  const [activeStatus, setActiveStatus] = useState('')
  const [selectedContent, setSelectedContent] = useState(null)
  const [pages, setPages] = useState([])
  const [testSetup, setTestSetup] = useState({ page_id: '', test_days: 7 })
  const [showTestModal, setShowTestModal] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const api = useApi()
  const { user } = useAuth()

  const fetchContents = async () => {
    try {
      const params = new URLSearchParams()
      if (activeType !== 'ทั้งหมด') params.set('content_type', activeType)
      if (activeStatus) params.set('status', activeStatus)
      const data = await api.get(`/content/list.php?${params}`)
      setContents(data.data.items || [])
      setTotal(data.data.total || 0)
    } catch (e) {}
  }

  const fetchPages = async () => {
    try {
      const data = await api.get('/master/pages.php')
      setPages(data.data || [])
    } catch (e) {}
  }

  useEffect(() => { fetchContents() }, [activeType, activeStatus])
  useEffect(() => { fetchPages() }, [])

  const handleCardClick = (content) => {
    setSelectedContent(content)
  }

  const handleStartTest = () => {
    setShowTestModal(true)
  }

  const handleSubmitTest = async () => {
    if (!testSetup.page_id || testSetup.test_days < 1) return
    try {
      await api.post('/tests/start.php', {
        content_id: selectedContent.id,
        page_id: testSetup.page_id,
        test_days: testSetup.test_days,
      })
      setShowTestModal(false)
      setSelectedContent(null)
      setTestSetup({ page_id: '', test_days: 7 })
      fetchContents()
    } catch (e) {}
  }

  const handleAiAnalyze = async () => {
    try {
      const data = await api.post('/ai/analyze.php', { content_id: selectedContent.id })
      setSelectedContent(prev => ({
        ...prev,
        ai_score: data.data.score,
        ai_insight: data.data.insight,
      }))
      fetchContents()
    } catch (e) {}
  }

  const handleDelete = async () => {
    if (!selectedContent) return
    if (!confirm(`ยืนยันลบคอนเทนต์ "${selectedContent.auto_name}" ?`)) return
    setDeleting(true)
    try {
      await api.del('/content/list.php', { id: selectedContent.id })
      setSelectedContent(null)
      fetchContents()
    } catch (e) {
      alert(e.message || 'ลบไม่สำเร็จ')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <div className="page-header">
        <h1 className="page-header__title">คอนเทนต์ทั้งหมด ({total})</h1>
      </div>

      {/* Filter Bar */}
      <div className="filter-bar">
        {contentTypes.map(type => (
          <button
            key={type}
            className={`filter-chip${activeType === type ? ' active' : ''}`}
            onClick={() => setActiveType(type)}
          >
            {type}
          </button>
        ))}
        <Select
          className="form-select"
          style={{ width: 'auto', marginLeft: 'auto' }}
          value={activeStatus}
          onChange={e => setActiveStatus(e.target.value)}
        >
          {statusFilter.map(s => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </Select>
      </div>

      {/* Content Grid */}
      <ContentGrid items={contents} onCardClick={handleCardClick} />

      {/* Content Detail Modal */}
      <Modal
        isOpen={!!selectedContent}
        onClose={() => setSelectedContent(null)}
        title={selectedContent?.auto_name || ''}
        footer={
          <>
            {selectedContent?.status === 'available' && (
              <button className="btn btn--primary" onClick={handleStartTest}>
                ดาวน์โหลด & เริ่มทดสอบ
              </button>
            )}
            {selectedContent?.status === 'completed' && !selectedContent?.ai_score && (
              <button className="btn btn--primary" onClick={handleAiAnalyze} disabled={api.loading}>
                {api.loading ? 'กำลังวิเคราะห์...' : 'AI วิเคราะห์'}
              </button>
            )}
            {user && selectedContent && (user.role === 'admin' || parseInt(selectedContent.creator_id) === parseInt(user.id)) && (
              <button className="btn btn--danger" onClick={handleDelete} disabled={deleting}>
                {deleting ? 'กำลังลบ...' : 'ลบ'}
              </button>
            )}
            <button className="btn btn--secondary" onClick={() => setSelectedContent(null)}>
              ปิด
            </button>
          </>
        }
      >
        {selectedContent && (
          <div>
            {/* Preview */}
            <div style={{ marginBottom: 'var(--space-4)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
              {selectedContent.work_type === 'video' ? (
                <video
                  src={`/uploads/${selectedContent.file_path}`}
                  controls
                  style={{ width: '100%', maxHeight: 300 }}
                />
              ) : (
                <img
                  src={`/uploads/${selectedContent.file_path}`}
                  alt={selectedContent.auto_name}
                  style={{ width: '100%', maxHeight: 300, objectFit: 'contain' }}
                />
              )}
            </div>

            {/* Info */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1rem' }}>
              <div>
                <span className="text-sm text-secondary">ประเภทงาน</span>
                <p className="font-bold">{selectedContent.work_type === 'video' ? 'วิดีโอ' : 'ภาพ'}</p>
              </div>
              <div>
                <span className="text-sm text-secondary">ประเภทคอนเทนต์</span>
                <p className="font-bold">{selectedContent.content_type}</p>
              </div>
              <div>
                <span className="text-sm text-secondary">พืชหลัก</span>
                <p className="font-bold">{selectedContent.plant_name || '-'}</p>
              </div>
              <div>
                <span className="text-sm text-secondary">สินค้า</span>
                <p className="font-bold">{selectedContent.product_name || '-'}</p>
              </div>
              <div>
                <span className="text-sm text-secondary">ผู้สร้าง</span>
                <p className="font-bold">{selectedContent.creator_name}</p>
              </div>
              <div>
                <span className="text-sm text-secondary">ยอดวิว</span>
                <p className="font-bold">{selectedContent.view_count}</p>
              </div>
            </div>

            {/* AI Insight */}
            {selectedContent.ai_score > 0 && (
              <div className="ai-insight">
                <div className="ai-insight__header">
                  <div className="ai-insight__icon">AI</div>
                  <span className="ai-insight__title">AI วิเคราะห์</span>
                  <StarRating score={selectedContent.ai_score} />
                </div>
                <p className="ai-insight__text">{selectedContent.ai_insight}</p>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Test Setup Modal */}
      <Modal
        isOpen={showTestModal}
        onClose={() => setShowTestModal(false)}
        title="ตั้งค่าการทดสอบ"
        footer={
          <>
            <button className="btn btn--primary" onClick={handleSubmitTest} disabled={api.loading}>
              {api.loading ? 'กำลังบันทึก...' : 'เริ่มทดสอบ'}
            </button>
            <button className="btn btn--secondary" onClick={() => setShowTestModal(false)}>
              ยกเลิก
            </button>
          </>
        }
      >
        <div className="form-group">
          <label className="form-label">เพจที่จะทดสอบ</label>
          <Select
            className="form-select"
            value={testSetup.page_id}
            onChange={e => setTestSetup(prev => ({ ...prev, page_id: e.target.value }))}
          >
            <option value="">เลือกเพจ</option>
            {pages.map(p => (
              <option key={p.id} value={p.id}>{p.name} ({p.platform})</option>
            ))}
          </Select>
        </div>
        <div className="form-group">
          <label className="form-label">จำนวนวันทดสอบ</label>
          <input
            type="number"
            className="form-input"
            min={1}
            max={365}
            value={testSetup.test_days}
            onChange={e => setTestSetup(prev => ({ ...prev, test_days: parseInt(e.target.value) || 1 }))}
          />
          <span className="form-hint">
            เริ่มต้น: {new Date().toLocaleString('th-TH', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })} →
            สิ้นสุด: {new Date(Date.now() + (testSetup.test_days || 1) * 86400000).toLocaleString('th-TH', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
      </Modal>
    </>
  )
}
