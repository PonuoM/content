import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import StarRating from '../components/ui/StarRating'
import { useApi } from '../hooks/useApi'
import { useCompany } from '../contexts/CompanyContext'
import { Link } from 'react-router-dom'
import { fileSrcOf, WORK_TYPE_LABEL, IdChip } from '../lib/yt'

export default function ReportsPage() {
  const [report, setReport] = useState(null)
  const [selectedContent, setSelectedContent] = useState(null)
  const [testDetails, setTestDetails] = useState(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [piece, setPiece] = useState(null) // the work itself (file, cover), for the preview in the dialog
  const { showPlantField } = useCompany()
  const api = useApi()

  useEffect(() => {
    api.get('/reports/summary.php')
      .then(d => setReport(d.data))
      .catch(() => {})
  }, [])

  const showDetail = async (content) => {
    setSelectedContent(content)
    setPiece(null)
    setLoadingDetail(true)
    api.get(`/content/list.php?id=${content.id}&limit=1`).then(d => setPiece(d.data?.items?.[0] || null)).catch(() => {})
    try {
      const res = await api.get(`/tests/start.php?content_id=${content.id}`)
      setTestDetails(res.data || [])
    } catch {
      setTestDetails([])
    }
    setLoadingDetail(false)
  }

  const closeDetail = () => {
    setSelectedContent(null)
    setTestDetails(null)
    setPiece(null)
  }

  if (!report) {
    return (
      <div className="flex-center" style={{ minHeight: 300 }}>
        <p className="text-secondary">กำลังโหลดรายงาน...</p>
      </div>
    )
  }

  const formatNum = (n) => {
    if (n == null) return '-'
    return new Intl.NumberFormat('th-TH').format(n)
  }

  const formatMoney = (n) => {
    if (n == null) return '-'
    return `฿${new Intl.NumberFormat('th-TH').format(n)}`
  }

  const fmtDate = (d) => d ? new Date(d).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'

  return (
    <>
      <div className="page-header">
        <h1 className="page-header__title">รายงานภาพรวม</h1>
      </div>

      {/* Stats Cards */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-card__label">คอนเทนต์ทั้งหมด</div>
          <div className="stat-card__value">{formatNum(report.stats.total_contents)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-card__label">ว่าง</div>
          <div className="stat-card__value" style={{ color: 'var(--accent-green)' }}>
            {formatNum(report.stats.available)}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-card__label">กำลังทดสอบ</div>
          <div className="stat-card__value" style={{ color: 'var(--accent)' }}>
            {formatNum(report.stats.testing)}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-card__label">ทดสอบแล้ว</div>
          <div className="stat-card__value">{formatNum(report.stats.tested_contents)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-card__label">คะแนน AI เฉลี่ย</div>
          <div className="stat-card__value">
            {report.stats.avg_score
              ? <StarRating score={Math.round(report.stats.avg_score)} />
              : '-'}
          </div>
        </div>
      </div>

      {/* Top Performing Content */}
      <div style={{ marginBottom: 'var(--space-8)' }}>
        <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 600, marginBottom: 'var(--space-4)' }}>
          คอนเทนต์ที่ทำผลงานดีที่สุด
        </h2>

        {report.top_content.length === 0 ? (
          <p className="text-sm text-secondary">ยังไม่มีข้อมูล</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>ชื่อคอนเทนต์</th>
                <th>ยอดขาย</th>
                <th>งบใช้ไป</th>
                <th>ROAS</th>
                <th>ทัก</th>
                <th>ออเดอร์</th>
                <th>คะแนน AI</th>
              </tr>
            </thead>
            <tbody>
              {report.top_content.map((item, i) => (
                <tr 
                  key={item.id}
                  onClick={() => showDetail(item)}
                  style={{ cursor: 'pointer', transition: 'background 0.15s' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-secondary)'}
                  onMouseLeave={e => e.currentTarget.style.background = ''}
                >
                  <td>{i + 1}</td>
                  <td>
                    <div className="rp-row">
                      <div className="rp-row__thumb">
                        {item.thumbnail_url ? <img src={item.thumbnail_url} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = 'none' }} /> : <span>{WORK_TYPE_LABEL[item.work_type] || 'ไฟล์'}</span>}
                      </div>
                      <div className="rp-row__text">
                    <span className="font-bold"><IdChip id={item.id} /> {item.auto_name}</span>
                    {item.ai_insight && (
                      <p className="text-xs text-secondary" style={{ marginTop: 2 }}>
                        {item.ai_insight}
                      </p>
                    )}
                      </div>
                    </div>
                  </td>
                  <td className="text-success font-bold">{formatMoney(item.total_revenue)}</td>
                  <td>{formatMoney(item.total_spend)}</td>
                  <td className="font-bold">{parseFloat(item.roas).toFixed(2)}x</td>
                  <td>{formatNum(item.total_leads)}</td>
                  <td>{formatNum(item.total_orders)}</td>
                  <td><StarRating score={item.ai_score || 0} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* By Content Type */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-6)' }}>
        <div>
          <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 600, marginBottom: 'var(--space-4)' }}>
            ตามประเภทคอนเทนต์
          </h2>
          {report.by_type.length === 0 ? (
            <p className="text-sm text-secondary">ยังไม่มีข้อมูล</p>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>ประเภท</th>
                  <th>จำนวน</th>
                  <th>ยอดขาย</th>
                  <th>ทัก</th>
                  <th>คะแนน</th>
                </tr>
              </thead>
              <tbody>
                {report.by_type.map(item => (
                  <tr key={item.content_type}>
                    <td className="font-bold">{item.content_type || '-'}</td>
                    <td>{formatNum(item.count)}</td>
                    <td className="text-success">{formatMoney(item.total_revenue)}</td>
                    <td>{formatNum(item.total_leads)}</td>
                    <td>{item.avg_score ? `${parseFloat(item.avg_score).toFixed(1)}/5` : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {showPlantField && (
          <div>
            <h2 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 600, marginBottom: 'var(--space-4)' }}>
              ตามพืชหลัก
            </h2>
            {report.by_plant.length === 0 ? (
              <p className="text-sm text-secondary">ยังไม่มีข้อมูล</p>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>พืช</th>
                    <th>จำนวน</th>
                    <th>ยอดขาย</th>
                    <th>ทัก</th>
                    <th>คะแนน</th>
                  </tr>
                </thead>
                <tbody>
                  {report.by_plant.map((item, i) => (
                    <tr key={`${item.plant_id ?? item.plant_name}-${i}`}>
                      <td className="font-bold">{item.plant_name}</td>
                      <td>{formatNum(item.count)}</td>
                      <td className="text-success">{formatMoney(item.total_revenue)}</td>
                      <td>{formatNum(item.total_leads)}</td>
                      <td>{item.avg_score ? `${parseFloat(item.avg_score).toFixed(1)}/5` : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selectedContent && createPortal(
        <div 
          style={{
            position: 'fixed', inset: 0, zIndex: 1000,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
          onClick={closeDetail}
        >
          {/* Backdrop */}
          <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }} />

          {/* Modal Card */}
          <div 
            onClick={e => e.stopPropagation()}
            style={{
              position: 'relative', background: 'var(--bg-primary)', borderRadius: '24px',
              width: '100%', maxWidth: 760, maxHeight: '90vh', overflow: 'hidden',
              display: 'flex', flexDirection: 'column',
              boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)',
              transform: 'scale(0.98)', animation: 'scaleUp 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards'
            }}
          >
            <style>{`
              @keyframes scaleUp { to { transform: scale(1); opacity: 1; } }
            `}</style>
            
            {/* Header Area (Sticky) */}
            <div style={{ padding: 'var(--space-6) var(--space-8)', borderBottom: '1px solid var(--border)', background: 'var(--bg-secondary)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 'var(--space-4)', gap: 16 }}>
                <div className="rp-piece">
                  <PiecePreview piece={piece} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="rp-piece__meta">
                    <IdChip id={selectedContent.id} />
                    {piece && <span>{WORK_TYPE_LABEL[piece.work_type] || ''}{piece.creator_name ? ` · ${piece.creator_name}` : ''}</span>}
                    <Link to={`/watch/${selectedContent.id}`} className="rp-piece__open" onClick={closeDetail}>เปิดหน้าดูผลงาน ›</Link>
                  </div>
                  <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="material-symbols-outlined" style={{ color: 'var(--accent)', fontSize: 24 }}>insert_chart</span>
                    {selectedContent.auto_name}
                  </h2>
                  <div style={{ display: 'flex', gap: 'var(--space-5)', flexWrap: 'wrap', alignItems: 'center' }}>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>ยอดขายรวม</span>
                      <strong style={{ fontSize: '1rem', color: 'var(--success)', lineHeight: 1.2 }}>{formatMoney(selectedContent.total_revenue)}</strong>
                    </div>
                    <div style={{ width: 1, height: 24, background: 'var(--border)' }}></div>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>งบรวม</span>
                      <strong style={{ fontSize: '1rem', color: 'var(--text-primary)', lineHeight: 1.2 }}>{formatMoney(selectedContent.total_spend)}</strong>
                    </div>
                    <div style={{ width: 1, height: 24, background: 'var(--border)' }}></div>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>ROAS รวม</span>
                      <strong style={{ fontSize: '1rem', color: 'var(--text-primary)', lineHeight: 1.2 }}>{parseFloat(selectedContent.roas).toFixed(2)}x</strong>
                    </div>
                  </div>
                </div>
                <button 
                  onClick={closeDetail}
                  style={{
                    width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: 'var(--bg-hover)', border: 'none', borderRadius: '50%', cursor: 'pointer',
                    color: 'var(--text-secondary)', transition: 'background 0.2s', marginTop: -8, marginRight: -8
                  }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--border)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'var(--bg-hover)'}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 20 }}>close</span>
                </button>
              </div>
            </div>

            {/* Scrollable Content Area */}
            <div style={{ padding: 'var(--space-6) var(--space-8)', overflowY: 'auto', flex: 1, background: 'var(--bg-primary)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 'var(--space-5)' }}>
                <span className="material-symbols-outlined" style={{ color: 'var(--text-secondary)', fontSize: 20 }}>history</span>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0 }}>ประวัติการทดสอบ ({testDetails?.length || 0} ครั้ง)</h3>
              </div>

              {loadingDetail ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: 'var(--space-8)', color: 'var(--text-secondary)' }}>
                  <span className="material-symbols-outlined" style={{ animation: 'spin 1s linear infinite', fontSize: 32, marginBottom: 8 }}>progress_activity</span>
                  <p style={{ margin: 0, fontWeight: 500 }}>กำลังโหลดข้อมูล...</p>
                </div>
              ) : !testDetails?.length ? (
                <div style={{ textAlign: 'center', padding: 'var(--space-8)', background: 'var(--bg-secondary)', borderRadius: 16, border: '1px dashed var(--border)' }}>
                  <span className="material-symbols-outlined" style={{ fontSize: 48, color: 'var(--border)', marginBottom: 12 }}>inbox</span>
                  <p style={{ margin: 0, color: 'var(--text-secondary)' }}>ยังไม่มีข้อมูลการทดสอบ</p>
                </div>
              ) : (
                <div style={{ 
                  display: 'flex', 
                  gap: 'var(--space-4)', 
                  overflowX: 'auto', 
                  paddingBottom: 'var(--space-4)', /* Space for scrollbar */
                  // Smooth scrolling and snap
                  scrollBehavior: 'smooth',
                  scrollSnapType: 'x mandatory',
                  WebkitOverflowScrolling: 'touch'
                }}>
                  {testDetails.map((test, i) => (
                    <div 
                      key={test.id}
                      style={{
                        background: 'var(--surface)',
                        border: '1px solid var(--border)', 
                        borderRadius: 16,
                        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03)',
                        overflow: 'hidden',
                        minWidth: 320, // Fixed width for horizontal scrolling
                        maxWidth: 320,
                        scrollSnapAlign: 'start',
                        display: 'flex', flexDirection: 'column'
                      }}
                    >
                      {/* Compact Header */}
                      <div style={{ 
                        padding: '12px 16px', 
                        borderBottom: '1px solid var(--border)',
                        background: 'var(--bg-secondary)',
                        display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start'
                      }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            {test.status !== 'active' && (
                              <span style={{
                                background: 'var(--bad-bg)', color: 'var(--bad)', fontSize: '11px', fontWeight: 700,
                                padding: '2px 8px', borderRadius: 12
                              }}>อันดับที่ {testDetails.filter(t => t.status !== 'active').findIndex(t => t.id === test.id) + 1}</span>
                            )}
                            <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>{test.tester_name}</span>
                          </div>
                          <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{fmtDate(test.created_at)}</span>
                        </div>
                        <div style={{
                          background: test.status === 'active' ? 'var(--bad)' : test.status === 'completed' ? 'var(--link-bg)' : 'var(--raised)',
                          color: test.status === 'active' ? 'white' : test.status === 'completed' ? 'var(--link)' : 'var(--ink-2)',
                          fontSize: '11px', fontWeight: 600, padding: '4px 10px', borderRadius: 12,
                          display: 'flex', alignItems: 'center', gap: 4
                        }}>
                          {test.status === 'active' && <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'white', animation: 'pulse 2s infinite' }} />}
                          {test.status === 'active' ? 'กำลังทดสอบ' : test.platform}
                        </div>
                      </div>

                      {/* Page Info */}
                      <div style={{ 
                        padding: '8px 16px', 
                        borderBottom: '1px solid var(--border)',
                        background: 'var(--raised)',
                        display: 'flex', alignItems: 'center', gap: 6,
                        fontSize: '12px', color: 'var(--text-secondary)'
                      }}>
                        <span className="material-symbols-outlined" style={{ fontSize: 14 }}>web</span>
                        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          เพจ: <strong style={{ color: 'var(--text-primary)' }}>{test.page_name}</strong>
                        </span>
                      </div>

                      {/* Compact Data Rows */}
                      {test.revenue != null ? (
                        <div style={{ padding: '0 16px', background: 'var(--surface)', fontSize: '13px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid var(--border)' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>ยอดขาย</span>
                            <strong style={{ color: 'var(--text-primary)' }}>{formatMoney(test.revenue)}</strong>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid var(--border)' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>งบแอด</span>
                            <strong style={{ color: 'var(--text-primary)' }}>{formatMoney(test.ad_spend)}</strong>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid var(--border)' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Impressions</span>
                            <strong style={{ color: 'var(--text-primary)' }}>{formatNum(test.impressions)}</strong>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid var(--border)' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Leads</span>
                            <strong style={{ color: 'var(--text-primary)' }}>{formatNum(test.leads)}</strong>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>ออเดอร์</span>
                            <strong style={{ color: 'var(--text-primary)' }}>{formatNum(test.orders)}</strong>
                          </div>
                        </div>
                      ) : (
                        <div style={{ 
                          padding: '32px 16px', flex: 1,
                          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                          color: 'var(--text-secondary)', textAlign: 'center', background: 'var(--surface)'
                        }}>
                          <span className="material-symbols-outlined" style={{ fontSize: 24, marginBottom: 8, color: 'var(--border)' }}>pending_actions</span>
                          <span style={{ fontSize: '12px', fontStyle: 'italic' }}>ยังไม่ได้บันทึกผลลัพธ์</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  )
}

/** The work itself inside the report dialog: plays a video, shows an image, or the cover of a PDF. */
function PiecePreview({ piece }) {
  if (!piece) return <div className="rp-piece__box rp-piece__box--loading" />
  const src = fileSrcOf(piece)
  if (piece.work_type === 'video' && src) {
    return <div className="rp-piece__box"><video src={src} controls playsInline preload="metadata" poster={piece.thumbnail_url || undefined} /></div>
  }
  const img = piece.work_type === 'image' ? (piece.thumbnail_url || src) : piece.thumbnail_url
  if (img) {
    return (
      <a className="rp-piece__box" href={src || img} target="_blank" rel="noopener noreferrer" title="เปิดไฟล์เต็ม">
        <img src={img} alt={piece.auto_name || ''} />
      </a>
    )
  }
  return <div className="rp-piece__box rp-piece__box--empty">{piece.work_type === 'document' ? 'PDF' : 'ไม่มีไฟล์'}</div>
}
