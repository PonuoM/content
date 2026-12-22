import Select from '../components/ui/Select'
import { useState, useEffect } from 'react'
import Modal from '../components/ui/Modal'
import { useApi } from '../hooks/useApi'
import { useAuth } from '../contexts/AuthContext'
import { useCompany } from '../contexts/CompanyContext'
import toast from 'react-hot-toast'
import { IdChip } from '../lib/yt'

const formatMoney = (n) => n ? `฿${new Intl.NumberFormat('th-TH').format(n)}` : '-'
const formatNum = (n) => n ? new Intl.NumberFormat('th-TH').format(n) : '-'

const getVideoSrc = (test) => {
  if (test.work_type !== 'video') return null
  if (test.backup_drive_id) return `/backend/content/stream.php?id=${test.backup_drive_id}`
  if (test.drive_file_id) return `/backend/content/stream.php?id=${test.drive_file_id}`
  if (test.file_path) return `/uploads/${test.file_path}`
  return null
}

const getThumbnailSrc = (test) => {
  if (test.thumbnail_path) return `/uploads/${test.thumbnail_path}`
  if (test.backup_drive_id) return `/backend/content/thumbnail.php?id=${test.backup_drive_id}`
  if (test.drive_file_id) return `/backend/content/thumbnail.php?id=${test.drive_file_id}`
  if (test.work_type !== 'video' && test.file_path) return `/uploads/${test.file_path}`
  return null
}

const renderThumbnail = (test) => {
  const src = getThumbnailSrc(test)
  if (test.work_type === 'video' && !src && test.file_path) {
    return <video src={`/uploads/${test.file_path}`} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '8px' }} muted preload="metadata" />
  }
  
  const placeholder = test.work_type === 'document' 
    ? 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI2NDAiIGhlaWdodD0iMzYwIiB2aWV3Qm94PSIwIDAgNjQwIDM2MCI+PHJlY3Qgd2lkdGg9IjY0MCIgaGVpZ2h0PSIzNjAiIGZpbGw9IiNmZWYzYzciLz48dGV4dCB4PSIzMjAiIHk9IjE4MCIgZm9udC1mYW1pbHk9InNhbnMtc2VyaWYiIGZvbnQtc2l6ZT0iMjQiIGZpbGw9IiM5MjQwMGUiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGZvbnQtd2VpZ2h0PSJib2xkIj5QREY8L3RleHQ+PC9zdmc+'
    : 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI2NDAiIGhlaWdodD0iMzYwIiB2aWV3Qm94PSIwIDAgNjQwIDM2MCI+PHJlY3Qgd2lkdGg9IjY0MCIgaGVpZ2h0PSIzNjAiIGZpbGw9IiMxZTI5M2IiLz48Y2lyY2xlIGN4PSIzMjAiIGN5PSIxNzAiIHI9IjM2IiBmaWxsPSJyZ2JhKDI1NSwyNTUsMjU1LDAuMTIpIi8+PHBvbHlnb24gcG9pbnRzPSIzMTAsMTUyIDMxMCwxODggMzQwLDE3MCIgZmlsbD0icmdiYSgyNTUsMjU1LDI1NSwwLjcpIi8+PHRleHQgeD0iMzIwIiB5PSIyMzAiIGZvbnQtZmFtaWx5PSJzYW5zLXNlcmlmIiBmb250LXNpemU9IjE0IiBmaWxsPSJyZ2JhKDI1NSwyNTUsMjU1LDAuMzUpIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIj5WaWRlbzwvdGV4dD48L3N2Zz4='
    
  return <img src={src || placeholder} alt={test.content_name} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '8px' }} onError={(e) => { e.target.onerror = null; e.target.src = placeholder }} />
}

function TestRowThumb({ test }) {
  const [isHovered, setIsHovered] = useState(false)
  const isVideo = test.work_type === 'video'
  const videoSrc = isVideo ? getVideoSrc(test) : null

  return (
    <div 
      className="test-row__thumb"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{ position: 'relative' }}
    >
      {renderThumbnail(test)}
      
      {isVideo && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: isHovered ? 'transparent' : 'rgba(0,0,0,0.3)', transition: 'background 0.2s', borderRadius: '8px', pointerEvents: 'none', zIndex: 1 }}>
          {!isHovered && <span className="material-symbols-outlined" style={{ color: 'white', fontSize: 24, filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.5))' }}>play_circle</span>}
        </div>
      )}

      {isVideo && isHovered && videoSrc && (
        <video 
          src={videoSrc}
          autoPlay muted loop playsInline
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', borderRadius: '8px', zIndex: 2, pointerEvents: 'none' }}
        />
      )}
    </div>
  )
}

export default function ResultsPage() {
  const [tests, setTests] = useState([])
  const [selectedTest, setSelectedTest] = useState(null)
  const [selectedTester, setSelectedTester] = useState('')
  const [selectedCreator, setSelectedCreator] = useState('')
  const [resultForm, setResultForm] = useState({
    ad_spend: '', impressions: '', leads: '', orders: '', revenue: '',
  })
  const api = useApi()
  const { user } = useAuth()
  const { loading: companyLoading } = useCompany()

  const fetchTests = async () => {
    try {
      const data = await api.get('/tests/start.php?action=completed')
      setTests(data.data || [])
    } catch (e) {
      toast.error('ไม่สามารถโหลดข้อมูลการทดสอบได้')
    }
  }

  useEffect(() => {
    if (companyLoading) return
    fetchTests()
  }, [companyLoading])

  const uniqueTesters = [...new Set(tests.map(t => t.tester_name).filter(Boolean))].sort()
  const uniqueCreators = [...new Set(tests.map(t => t.creator_name).filter(Boolean))].sort()
  const filteredTests = tests.filter(test => {
    if (selectedTester && test.tester_name !== selectedTester) return false
    if (selectedCreator && test.creator_name !== selectedCreator) return false
    return true
  })

  const handleSubmitResults = async () => {
    try {
      await api.post('/tests/results.php', {
        test_id: selectedTest.id,
        ad_spend: parseFloat(resultForm.ad_spend) || 0,
        impressions: parseInt(resultForm.impressions) || 0,
        leads: parseInt(resultForm.leads) || 0,
        orders: parseInt(resultForm.orders) || 0,
        revenue: parseFloat(resultForm.revenue) || 0,
      })
      toast.success('บันทึกผลลัพธ์สำเร็จ')
      setSelectedTest(null)
      setResultForm({ ad_spend: '', impressions: '', leads: '', orders: '', revenue: '' })
      fetchTests()
    } catch (e) {
      toast.error(e?.message || 'เกิดข้อผิดพลาดในการบันทึกข้อมูล')
    }
  }

  const hasResults = (test) => test.ad_spend != null || test.revenue != null

  return (
    <>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <h1 className="page-header__title">ผลลัพธ์การทดสอบ</h1>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <Select 
            className="form-input" 
            style={{ width: 'auto', minWidth: '180px' }}
            value={selectedCreator}
            onChange={(e) => setSelectedCreator(e.target.value)}
          >
            <option value="">พนักงานทุกคน</option>
            {uniqueCreators.map(creator => (
              <option key={creator} value={creator}>{creator}</option>
            ))}
          </Select>

          <Select 
            className="form-input" 
            style={{ width: 'auto', minWidth: '180px' }}
            value={selectedTester}
            onChange={(e) => setSelectedTester(e.target.value)}
          >
            <option value="">ผู้ทดสอบทุกคน</option>
            {uniqueTesters.map(tester => (
              <option key={tester} value={tester}>{tester}</option>
            ))}
          </Select>
        </div>
      </div>

      {filteredTests.length === 0 ? (
        <div className="empty-state">
          <h3 className="empty-state__title">ยังไม่มีผลลัพธ์</h3>
          <p className="empty-state__desc">การทดสอบที่จบหรือหยุดจะแสดงที่นี่</p>
        </div>
      ) : (
        <div className="test-list">
          {filteredTests.map(test => (
            <div key={test.id} className="test-row" style={{ cursor: 'pointer' }} onClick={() => { setSelectedTest(test); if (hasResults(test)) { setResultForm({ ad_spend: test.ad_spend || '', impressions: test.impressions || '', leads: test.leads || '', orders: test.orders || '', revenue: test.revenue || '' }) } else { setResultForm({ ad_spend: '', impressions: '', leads: '', orders: '', revenue: '' }) } }}>
              <TestRowThumb test={test} />

              <div className="test-row__info">
                <h3 className="test-row__title"><IdChip id={test.content_id} /> {test.content_name}</h3>
                <div className="test-row__meta">
                  <span>ผู้สร้าง {test.creator_name || 'ไม่ระบุ'}</span>
                  <span className="content-card__meta-dot" />
                  <span>ผู้ทดสอบ {test.tester_name || 'ไม่ระบุ'}</span>
                  <span className="content-card__meta-dot" />
                  <span>{test.page_name} ({test.platform})</span>
                  <span className="content-card__meta-dot" />
                  <span>{test.start_date} → {test.end_date}</span>
                  <span className="content-card__meta-dot" />
                  <span className={`yt-tag ${test.status === 'stopped' ? 'yt-tag--off' : 'yt-tag--on'}`}>
                    {test.status === 'stopped' ? 'หยุดก่อนกำหนด' : 'ครบกำหนด'}
                  </span>
                </div>
              </div>

              {hasResults(test) ? (
                <div style={{ textAlign: 'right', minWidth: 120 }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>ยอดขาย</div>
                  <div className="font-bold">{formatMoney(test.revenue)}</div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>งบ: {formatMoney(test.ad_spend)}</div>
                </div>
              ) : (
                <button className="btn btn--primary btn--sm" onClick={e => { e.stopPropagation(); setSelectedTest(test); setResultForm({ ad_spend: '', impressions: '', leads: '', orders: '', revenue: '' }) }}>กรอกผลลัพธ์</button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Results Entry Modal */}
      <Modal isOpen={!!selectedTest} onClose={() => setSelectedTest(null)} title="กรอกผลประกอบการ"
        footer={<>
          <button className="btn btn--primary" onClick={handleSubmitResults} disabled={api.loading}>
            {api.loading ? 'กำลังบันทึก...' : 'บันทึกผลลัพธ์'}
          </button>
          <button className="btn btn--secondary" onClick={() => setSelectedTest(null)}>ยกเลิก</button>
        </>}
      >
        {selectedTest && (
          <div>
            {selectedTest.work_type === 'video' && getVideoSrc(selectedTest) && (
              <div style={{ marginBottom: '1.5rem', borderRadius: '12px', overflow: 'hidden', background: '#000', border: '1px solid var(--border)' }}>
                <video 
                  src={getVideoSrc(selectedTest)} 
                  controls 
                  autoPlay 
                  style={{ width: '100%', maxHeight: '320px', display: 'block' }} 
                />
              </div>
            )}
            
            <div className="ai-insight" style={{ marginBottom: '1.5rem', background: 'var(--bg-primary)', border: '1px solid var(--border)', padding: '1rem', borderRadius: '8px' }}>
              <p className="font-bold" style={{ marginBottom: '0.5rem' }}><IdChip id={selectedTest.content_id} /> {selectedTest.content_name}</p>
              <p className="text-sm text-secondary" style={{ lineHeight: '1.5' }}>
                <span style={{ display: 'inline-block', marginRight: '1rem' }}>พนักงาน: {selectedTest.creator_name || 'ไม่ระบุ'}</span>
                <span style={{ display: 'inline-block' }}>ผู้ทดสอบ: {selectedTest.tester_name || 'ไม่ระบุ'}</span>
                <br/>
                เพจ: {selectedTest.page_name} • {selectedTest.start_date} → {selectedTest.end_date}
                {selectedTest.status === 'stopped' && ' (หยุดก่อนกำหนด)'}
              </p>
            </div>

            <div className="form-group">
              <label className="form-label">จำนวนเงิน (Ad Spend)</label>
              <input type="number" className="form-input" placeholder="เช่น 5000"
                value={resultForm.ad_spend} onChange={e => setResultForm(p => ({ ...p, ad_spend: e.target.value }))} />
              <span className="form-hint">หน่วย: บาท</span>
            </div>

            <div className="form-group">
              <label className="form-label">อิมเพรสชั่น (Impressions)</label>
              <input type="number" className="form-input" placeholder="เช่น 50000"
                value={resultForm.impressions} onChange={e => setResultForm(p => ({ ...p, impressions: e.target.value }))} />
            </div>

            <div className="form-group">
              <label className="form-label">ทัก (Leads)</label>
              <input type="number" className="form-input" placeholder="เช่น 120"
                value={resultForm.leads} onChange={e => setResultForm(p => ({ ...p, leads: e.target.value }))} />
            </div>

            <div className="form-group">
              <label className="form-label">จำนวนการซื้อ (Orders)</label>
              <input type="number" className="form-input" placeholder="เช่น 30"
                value={resultForm.orders} onChange={e => setResultForm(p => ({ ...p, orders: e.target.value }))} />
            </div>

            <div className="form-group">
              <label className="form-label">ยอดขาย (Revenue)</label>
              <input type="number" className="form-input" placeholder="เช่น 15000"
                value={resultForm.revenue} onChange={e => setResultForm(p => ({ ...p, revenue: e.target.value }))} />
              <span className="form-hint">หน่วย: บาท</span>
            </div>
          </div>
        )}
      </Modal>
    </>
  )
}
