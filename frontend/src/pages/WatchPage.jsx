import Select from '../components/ui/Select'
import ProvinceField from '../components/content/ProvinceField'
import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom'
import SaveToGallery from '../components/content/SaveToGallery'
import TranscriptPanel from '../components/content/TranscriptPanel'
import PlantProductField from '../components/content/PlantProductField'
import DescriptionField from '../components/content/DescriptionField'
import { useImageSet, ImageStage, ImageStrip } from '../components/content/ImageSet'
import TagsField, { TagLinks } from '../components/content/TagsField'
import PlatformField from '../components/content/PlatformField'
import toast from 'react-hot-toast'
import ContentCard from '../components/content/ContentCard'
import ActiveTestersDisplay from '../components/content/ActiveTestersDisplay'
import StarRating from '../components/ui/StarRating'
import Modal from '../components/ui/Modal'
import { useApi } from '../hooks/useApi'
import { useAuth } from '../contexts/AuthContext'
import { useCompany } from '../contexts/CompanyContext'
import { Avatar, timeAgo, compactNumber, fileSrcOf, resolveExt, WORK_TYPE_LABEL, IdChip } from '../lib/yt'

const STATUS_TEXT = { available: 'ว่าง นำไปใช้ได้', testing: 'กำลังทดสอบ', completed: 'ทดสอบเสร็จแล้ว' }

function Player({ c, videoRef, startAt, images, imgIdx, onImgIdx }) {
  const src = fileSrcOf(c)
  if (!src) return <div className="yt-player__empty">ไม่พบไฟล์ต้นฉบับ</div>
  if (c.work_type === 'video') {
    // ?t=84 (from a speech-search hit) starts the clip where the words are said
    const jump = e => { if (startAt > 0 && e.currentTarget.duration) e.currentTarget.currentTime = Math.min(startAt, e.currentTarget.duration - 0.5) }
    return <video key={c.id} ref={videoRef} src={src} controls autoPlay playsInline poster={c.thumbnail_url || undefined} onLoadedMetadata={jump} />
  }
  if (c.work_type === 'document') {
    return (
      <object data={src} type="application/pdf">
        <div className="yt-player__empty">
          <a href={src} target="_blank" rel="noopener noreferrer" className="btn btn--primary">เปิดดูเอกสาร</a>
        </div>
      </object>
    )
  }
  if (images && images.length > 1) return <ImageStage images={images} index={imgIdx} onIndex={onImgIdx} alt={c.auto_name} />
  return (
    <img
      key={c.id}
      src={src}
      alt={c.auto_name || ''}
      onError={e => {
        // Full-size proxy failed -> fall back to the Drive-generated thumbnail
        if (c.storage !== 'drive' || e.currentTarget.dataset.fallback) return
        e.currentTarget.dataset.fallback = '1'
        e.currentTarget.src = `/backend/content/thumbnail.php?id=${c.view_url}`
      }}
    />
  )
}

export default function WatchPage() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const galleryId = searchParams.get('g')
  const startAt = Number(searchParams.get('t')) || 0
  const spokenQuery = searchParams.get('q') || ''
  const videoRef = useRef(null)
  const [gallery, setGallery] = useState(null)
  const [galleryItems, setGalleryItems] = useState([])
  const [showSave, setShowSave] = useState(false)
  const navigate = useNavigate()
  const api = useApi()
  const { user } = useAuth()
  const { showPlantField, loading: companyLoading } = useCompany()
  const isTester = user?.role === 'tester' || user?.role === 'admin'

  const [content, setContent] = useState(null)
  const [notFound, setNotFound] = useState(false)
  const [related, setRelated] = useState([])
  const [relatedTab, setRelatedTab] = useState('all')
  const [relatedLoading, setRelatedLoading] = useState(true)

  // Opened from a gallery (?g=): load it once for the playlist panel
  useEffect(() => {
    if (!galleryId) { setGallery(null); setGalleryItems([]); return }
    api.get(`/content/galleries.php?id=${galleryId}`).then(d => setGallery(d.data)).catch(() => setGallery(null))
    api.get(`/content/list.php?gallery_id=${galleryId}&sort=gallery&limit=50`).then(d => setGalleryItems(d.data?.items || [])).catch(() => {})
  }, [galleryId])
  const [descOpen, setDescOpen] = useState(false)
  const canEditMeta = !!content && (content.creator_id == user?.id || user?.role === 'admin')
  const { images, reload: reloadImages } = useImageSet(content)
  const [imgIdx, setImgIdx] = useState(0)
  useEffect(() => { setImgIdx(0) }, [content?.id])
  const [creatorTotal, setCreatorTotal] = useState(null)
  const [myDownloadCount, setMyDownloadCount] = useState(0)
  const [downloaded, setDownloaded] = useState(false)

  const [pages, setPages] = useState([])
  const [showTestModal, setShowTestModal] = useState(false)
  const [testSetup, setTestSetup] = useState({ page_id: '', test_days: 7, is_scheduled: false, start_date: '' })
  const [submittingTest, setSubmittingTest] = useState(false)
  const viewed = useRef(null)

  // Load the item
  useEffect(() => {
    if (companyLoading) return
    let alive = true
    setContent(null); setNotFound(false); setDescOpen(false); setDownloaded(false); setRelatedTab('all')
    window.scrollTo({ top: 0 })
    api.get(`/content/list.php?id=${encodeURIComponent(id)}&limit=1`).then(d => {
      if (!alive) return
      const item = d.data?.items?.[0]
      if (!item) { setNotFound(true); return }
      setContent(item)
      if (viewed.current !== item.id) {
        viewed.current = item.id
        api.post('/content/view.php', { content_id: item.id }).catch(() => {})
      }
      api.get('/content/download.php?content_id=' + item.id).then(r => setMyDownloadCount(r.data?.my_downloads || 0)).catch(() => {})
      api.get(`/content/list.php?creator_id=${item.creator_id}&limit=1`).then(r => setCreatorTotal(r.data?.total ?? null)).catch(() => {})
    }).catch(() => alive && setNotFound(true))
    return () => { alive = false }
  }, [id, companyLoading])

  useEffect(() => {
    if (companyLoading || !isTester) return
    api.get('/master/pages.php').then(d => setPages(d.data || [])).catch(() => {})
  }, [companyLoading])

  // "Up next" list
  useEffect(() => {
    if (!content) return
    let alive = true
    setRelatedLoading(true)
    const p = new URLSearchParams({ limit: 20, exclude_id: content.id })
    if (relatedTab === 'product' && content.product_id) p.set('product_id', content.product_id)
    if (relatedTab === 'creator') p.set('creator_id', content.creator_id)
    if (relatedTab === 'type') p.set('content_type', content.content_type)
    if (relatedTab === 'all') p.set('work_type', content.work_type)
    api.get(`/content/list.php?${p}`).then(d => alive && setRelated(d.data?.items || [])).catch(() => {})
      .finally(() => alive && setRelatedLoading(false))
    return () => { alive = false }
  }, [content?.id, relatedTab])

  const handleDownload = () => {
    if (!content) return
    const ext = resolveExt(content)
    const safeName = (content.auto_name || 'content').replace(/[^a-zA-Z0-9\u0E00-\u0E7F\s-]/g, '').trim().replace(/\s+/g, '_')
    const filename = safeName + '.' + ext
    const cur = images.length > 1 && imgIdx > 0 ? images[imgIdx] : null
    const url = cur
      ? (cur.src.includes('stream.php') ? cur.src + '&download=1&filename=' + encodeURIComponent(safeName + '_' + (imgIdx + 1) + '.' + ext) : cur.src)
      : content.storage === 'drive'
      ? '/backend/content/stream.php?id=' + content.view_url + '&download=1&filename=' + encodeURIComponent(filename)
      : (content.view_url || '/uploads/' + content.file_path)
    const a = document.createElement('a')
    a.href = url; a.download = filename; a.target = '_blank'
    document.body.appendChild(a); a.click(); document.body.removeChild(a)
    setDownloaded(true)
    setMyDownloadCount(n => n + 1)
    api.post('/content/download.php', { content_id: content.id, action: 'download' }).catch(() => {})
    toast.success('เริ่มดาวน์โหลดแล้ว!')
  }

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      toast.success('คัดลอกลิงก์แล้ว')
    } catch { toast.error('คัดลอกไม่สำเร็จ') }
  }

  const handleSubmitTest = async () => {
    if (!testSetup.page_id || testSetup.test_days < 1 || submittingTest) return
    setSubmittingTest(true)
    try {
      await api.post('/tests/start.php', {
        content_id: content.id,
        page_id: testSetup.page_id,
        test_days: testSetup.test_days,
        start_date: testSetup.is_scheduled ? testSetup.start_date : null,
      })
      api.post('/content/download.php', { content_id: content.id, action: 'test' }).catch(() => {})
      toast.success('เริ่มทดสอบสำเร็จ!')
      setShowTestModal(false)
      setTestSetup({ page_id: '', test_days: 7, is_scheduled: false, start_date: '' })
      setContent(c => ({ ...c, status: 'testing', active_tests: Number(c.active_tests || 0) + 1, download_count: Number(c.download_count || 0) + 1 }))
    } catch (e) {
      toast.error(e.message || 'เกิดข้อผิดพลาด')
    }
    setSubmittingTest(false)
  }

  if (notFound) {
    return (
      <div className="empty-state">
        <h3 className="empty-state__title">ไม่พบผลงานนี้</h3>
        <p className="empty-state__desc">อาจถูกลบ หรืออยู่ในบริษัทอื่น</p>
        <Link to="/all-clips" className="btn btn--primary" style={{ marginTop: '1rem' }}>กลับไปหน้าผลงานทั้งหมด</Link>
      </div>
    )
  }

  const startDate = (testSetup.is_scheduled && testSetup.start_date) ? new Date(testSetup.start_date) : new Date()
  const endDate = new Date(startDate.getTime() + (testSetup.test_days || 1) * 86400000)

  const relatedTabs = content ? [
    { key: 'all', label: `${WORK_TYPE_LABEL[content.work_type] || 'ทั้งหมด'}อื่นๆ` },
    content.product_id && { key: 'product', label: `${content.product_name || 'สินค้าเดียวกัน'}` },
    { key: 'creator', label: `จาก ${content.creator_name || 'ผู้สร้างนี้'}` },
    content.content_type && { key: 'type', label: content.content_type },
  ].filter(Boolean) : []

  return (
    <div className="yt-watch">
      <div className="yt-watch__primary">
        <div className={`yt-player yt-player--${content?.work_type || 'loading'}`}>
          {content ? <Player c={content} videoRef={videoRef} startAt={startAt} images={images} imgIdx={imgIdx} onImgIdx={setImgIdx} /> : <div className="yt-skeleton" style={{ position: 'absolute', inset: 0 }} />}
        </div>
        {content?.work_type === 'image' && (
          <ImageStrip content={content} images={images} index={imgIdx} onIndex={setImgIdx} canEdit={canEditMeta}
            onChanged={async mainChanged => {
              await reloadImages()
              if (mainChanged) api.get(`/content/list.php?id=${content.id}&limit=1`).then(d => { const it = d.data?.items?.[0]; if (it) setContent(it) }).catch(() => {})
            }} />
        )}

        {content ? (
          <>
            <TagLinks value={content.tags} limit={3} className="tag-links tag-links--above" />
            <h1 className="yt-watch__title"><IdChip id={content.id} /> {content.auto_name}</h1>

            <div className="yt-watch__row">
              <div className="yt-watch__owner">
                <Link to={`/channel/${content.creator_id}`} className="yt-watch__ownerlink" title="ไปที่ช่อง">
                  <Avatar name={content.creator_name} src={content.creator_avatar} size={40} />
                </Link>
                <div>
                  <Link to={`/channel/${content.creator_id}`} className="yt-watch__channel">{content.creator_name || 'ไม่ระบุ'}</Link>
                  {creatorTotal !== null && <div className="yt-watch__subs">ผลงาน {creatorTotal} ชิ้น</div>}
                </div>
                <button className="yt-pill yt-pill--ghost" onClick={() => navigate(`/channel/${content.creator_id}?tab=clips`)}>ดูผลงานทั้งหมด</button>
              </div>

              <div className="yt-watch__actions">
                <button className={`yt-pill${downloaded ? ' yt-pill--done' : ''}`} onClick={handleDownload}>
                  {downloaded ? '✓ ดาวน์โหลดแล้ว' : 'ดาวน์โหลด'}
                  {myDownloadCount > 0 && <span className="yt-pill__count">{myDownloadCount}</span>}
                </button>
                <button className="yt-pill" onClick={handleShare}>แชร์</button>
                <button className="yt-pill" onClick={() => setShowSave(true)}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M4 6h12v2H4zm0 4h12v2H4zm0 4h8v2H4zm14 0v-3h-2v3h-3v2h3v3h2v-3h3v-2z"/></svg>
                  บันทึก
                </button>
                {isTester && (
                  <button className="yt-pill yt-pill--primary" onClick={() => setShowTestModal(true)}>นำไปทดสอบ</button>
                )}
              </div>
            </div>

            <div className={`yt-desc${descOpen ? ' open' : ''}`} onClick={() => !descOpen && setDescOpen(true)}>
              <div className="yt-desc__head">
                <b>{compactNumber(content.view_count)} ครั้ง</b>
                <b>{timeAgo(content.created_at)}</b>
                <span className="yt-desc__tags">
                  {content.content_type && <span>#{content.content_type}</span>}
                  {String(content.product_name || '').split(', ').filter(Boolean).map(n => <span key={'pr' + n}>#{n}</span>)}
                  {showPlantField && String(content.plant_name || '').split(', ').filter(Boolean).map(n => <span key={'pl' + n}>#{n}</span>)}
                </span>
              </div>
              <div className={`yt-desc__text${descOpen ? ' open' : ''}`} onClick={e => descOpen && e.stopPropagation()}>
                {content.description
                  ? <p>{content.description}</p>
                  : <p className="yt-desc__muted">ยังไม่มี Description</p>}
                <span onClick={e => e.stopPropagation()}>
                  <DescriptionField content={content} canEdit={canEditMeta} showText={false}
                    onSaved={v => setContent(c => ({ ...c, description: v }))} />
                </span>
              </div>
              <div className="yt-desc__list">
                <div className="yt-desc__row"><span>สถานะ</span><b>{STATUS_TEXT[content.status] || content.status}</b></div>
                <div className="yt-desc__row"><span>ประเภทงาน</span><b>{WORK_TYPE_LABEL[content.work_type]} · {content.content_type || '-'}</b></div>
                <div className="yt-desc__row" onClick={e => e.stopPropagation()}><span>{showPlantField ? 'พืช / สินค้า' : 'สินค้า'}</span>
                  <PlantProductField content={content} canEdit={canEditMeta} onSaved={v => setContent(c => ({ ...c, ...v }))} />
                </div>
                <div className="yt-desc__row"><span>อัปโหลดเมื่อ</span><b>{new Date(String(content.created_at).replace(' ', 'T')).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })}</b></div>
                <div className="yt-desc__row" onClick={e => e.stopPropagation()}><span>จังหวัด</span>
                  <ProvinceField content={content} canEdit={canEditMeta} onSaved={v => setContent(c => ({ ...c, province: v }))} />
                </div>
                <div className="yt-desc__row"><span>นำไปทดสอบ</span><b>{content.download_count || 0} ครั้ง</b></div>
                <div className="yt-desc__row" onClick={e => e.stopPropagation()}><span>ช่องทาง</span>
                  <PlatformField content={content} canEdit={canEditMeta} onSaved={v => setContent(c => ({ ...c, platforms: v }))} />
                </div>
                {content.ai_score > 0
                  ? <div className="yt-desc__row"><span>AI Score</span><StarRating score={content.ai_score} /></div>
                  : <div className="yt-desc__row"><span>AI Score</span><b className="yt-desc__muted">-</b></div>}
                <div className="yt-desc__row yt-desc__row--wide" onClick={e => e.stopPropagation()}><span>แท็ก</span>
                  <TagsField content={content} canEdit={canEditMeta} onSaved={v => setContent(c => ({ ...c, tags: v }))} />
                </div>
              </div>
              {descOpen && content.ai_insight && (
                <div className="yt-desc__insight"><b>AI Insight</b><p>{content.ai_insight}</p></div>
              )}
              {(content.ai_insight || (content.description || '').length > 180 || (content.description || '').split('\n').length > 3) && (
                <button className="yt-desc__more" onClick={e => { e.stopPropagation(); setDescOpen(o => !o) }}>
                  {descOpen ? 'แสดงน้อยลง' : '...เพิ่มเติม'}
                </button>
              )}
            </div>

            <section className="yt-watch__tests">
              <h2>ประวัติการทดสอบ <span>{content.download_count || 0} ครั้ง</span></h2>
              <ActiveTestersDisplay key={content.id} contentId={content.id} />
            </section>
          </>
        ) : (
          <div style={{ marginTop: 16 }}>
            <div className="yt-skeleton" style={{ height: 24, width: '70%', marginBottom: 12 }} />
            <div className="yt-skeleton" style={{ height: 40, width: '40%' }} />
          </div>
        )}
      </div>

      <aside className="yt-watch__secondary">
        {content?.work_type === 'video' && (
          <TranscriptPanel key={content.id} contentId={content.id} videoRef={videoRef}
            initialQuery={spokenQuery} defaultOpen={!!(startAt || spokenQuery)} />
        )}
        {gallery && (() => {
          const idx = galleryItems.findIndex(x => String(x.id) === String(id))
          const next = galleryItems[idx + 1]
          return (
            <div className="gal-panel">
              <div className="gal-panel__head">
                <Link to={`/gallery/${gallery.id}`} className="gal-panel__title">{gallery.name}</Link>
                <div className="gal-panel__meta">{gallery.owner_name} · {idx >= 0 ? idx + 1 : '-'}/{galleryItems.length}</div>
                {next && <button className="gal-panel__next" onClick={() => navigate(`/watch/${next.id}?g=${gallery.id}`)}>ถัดไป ›</button>}
              </div>
              <div className="gal-panel__list">
                {galleryItems.map((item, i) => (
                  <button key={item.id} className={`gal-panel__row${String(item.id) === String(id) ? ' is-current' : ''}`}
                    onClick={() => navigate(`/watch/${item.id}?g=${gallery.id}`)}>
                    <span className="gal-panel__num">{String(item.id) === String(id) ? '▶' : i + 1}</span>
                    <span className="gal-panel__thumb">{item.thumbnail_url && <img src={item.thumbnail_url} alt="" loading="lazy" />}</span>
                    <span className="gal-panel__text">
                      <span className="gal-panel__name"><IdChip id={item.id} /> {item.auto_name}</span>
                      <span className="gal-panel__by">{item.creator_name}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )
        })()}
        {content && (
          <div className="yt-chips__row yt-chips__row--wrap" style={{ marginBottom: 12 }}>
            {relatedTabs.map(t => (
              <button key={t.key} className={`yt-chip${relatedTab === t.key ? ' active' : ''}`} onClick={() => setRelatedTab(t.key)}>{t.label}</button>
            ))}
          </div>
        )}
        <div className="yt-upnext">
          {relatedLoading
            ? [...Array(6)].map((_, i) => (
              <div key={i} className="yt-card yt-card--compact">
                <div className="yt-card__thumb yt-skeleton" />
                <div className="yt-card__body" style={{ flex: 1 }}>
                  <div className="yt-skeleton" style={{ height: 14, width: '90%', marginBottom: 6 }} />
                  <div className="yt-skeleton" style={{ height: 12, width: '60%' }} />
                </div>
              </div>
            ))
            : related.length === 0
              ? <p className="text-sm text-secondary" style={{ padding: '1rem 0' }}>ไม่มีผลงานอื่นในหมวดนี้</p>
              : related.map(item => (
                <ContentCard key={item.id} content={item} variant="compact" onClick={() => navigate(`/watch/${item.id}`)} />
              ))}
        </div>
      </aside>

      {showSave && content && <SaveToGallery contentIds={[content.id]} onClose={() => setShowSave(false)} />}

      {/* Start-test modal */}
      <Modal isOpen={showTestModal} onClose={() => setShowTestModal(false)} title="ดาวน์โหลด & เริ่มทดสอบ"
        footer={<>
          <button className="btn btn--primary" onClick={handleSubmitTest} disabled={submittingTest || !testSetup.page_id || !testSetup.test_days || testSetup.test_days < 1}>
            {submittingTest ? 'กำลังบันทึก...' : 'เริ่มทดสอบ'}
          </button>
          <button className="btn btn--secondary" onClick={() => setShowTestModal(false)}>ยกเลิก</button>
        </>}
      >
        {content && (
          <div>
            <div className="ai-insight" style={{ marginBottom: '1rem', background: 'var(--bg-primary)', border: '1px solid var(--border)' }}>
              <p className="font-bold">{content.auto_name}</p>
              <p className="text-sm text-secondary">โดย {content.creator_name}</p>
            </div>
            <div className="form-group">
              <label className="form-label">ใช้ในเพจ *</label>
              <Select className="form-select" value={testSetup.page_id} onChange={e => setTestSetup(p => ({ ...p, page_id: e.target.value }))}>
                <option value="">เลือกเพจ</option>
                {pages.map(p => <option key={p.id} value={p.id}>{p.name} ({p.platform})</option>)}
              </Select>
            </div>
            <div className="form-group">
              <label className="form-label">จำนวนวันทดสอบ</label>
              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem', flexWrap: 'wrap' }}>
                {[10, 30, 60].map(d => (
                  <button key={d} className={`yt-chip${testSetup.test_days === d ? ' active' : ''}`} onClick={() => setTestSetup(p => ({ ...p, test_days: d }))}>{d} วัน</button>
                ))}
              </div>
              <input type="number" className="form-input" min={1} max={365} value={testSetup.test_days}
                onChange={e => setTestSetup(p => ({ ...p, test_days: e.target.value === '' ? '' : parseInt(e.target.value) || '' }))} />
              <div style={{ marginTop: '0.5rem', padding: '0.5rem 0.75rem', borderRadius: 8, background: 'var(--link-bg)', border: '1px solid var(--link)', fontSize: '0.8rem', color: 'var(--link)' }}>
                <strong>เริ่ม:</strong> {startDate.toLocaleString('th-TH', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                &nbsp;→&nbsp;
                <strong>สิ้นสุด:</strong> {endDate.toLocaleString('th-TH', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                &nbsp;({testSetup.test_days} วัน)
              </div>
            </div>
            <div className="form-group" style={{ marginTop: '1rem', borderTop: '1px solid var(--border)', paddingTop: '1rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontWeight: 600 }}>
                <input type="checkbox" checked={testSetup.is_scheduled || false} onChange={e => setTestSetup(p => ({ ...p, is_scheduled: e.target.checked }))} style={{ width: 16, height: 16 }} />
                ตั้งเวลาทดสอบล่วงหน้า
              </label>
              {testSetup.is_scheduled && (
                <div style={{ marginTop: '0.75rem', padding: '0.75rem', background: 'var(--raised)', border: '1px solid var(--line)', borderRadius: 8 }}>
                  <label className="form-label" style={{ marginBottom: 4 }}>วันที่และเวลาเริ่ม</label>
                  <input type="datetime-local" className="form-input" value={testSetup.start_date || ''} onChange={e => setTestSetup(p => ({ ...p, start_date: e.target.value }))} />
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
