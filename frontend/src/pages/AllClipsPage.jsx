import Select from '../components/ui/Select'
import { PROVINCES } from '../lib/provinces'
import { useState, useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import ContentCard from '../components/content/ContentCard'
import CustomSelect from '../components/ui/CustomSelect'
import { PLATFORMS, PlatformLogo } from '../lib/platforms'
import DateRangePicker from '../components/ui/DateRangePicker'
import ChipBar from '../components/ui/ChipBar'
import { useLoadMoreSentinel, appendUnique } from '../lib/yt'
import SaveToGallery from '../components/content/SaveToGallery'
import GalleryShelf from '../components/content/GalleryShelf'
import { useApi } from '../hooks/useApi'
import { useAuth } from '../contexts/AuthContext'
import { useCompany } from '../contexts/CompanyContext'
import toast from 'react-hot-toast'

const MEDIA_CHIPS = [
  { key: 'วิดีโอ', label: 'วิดีโอ' },
  { key: 'รูปภาพ', label: 'รูปภาพ' },
  { key: 'เอกสาร', label: 'เอกสาร' },
]

export default function AllClipsPage() {
  const [contents, setContents] = useState([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(24)
  const [isLoading, setIsLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const reqSeq = useRef(0)
  const [activeType, setActiveType] = useState('ทั้งหมด')
  const [activeMedia, setActiveMedia] = useState('ทั้งหมด')
  const [activeStatus, setActiveStatus] = useState('')
  const [activePlant, setActivePlant] = useState('')
  const [activeProduct, setActiveProduct] = useState('')
  const [activeCreator, setActiveCreator] = useState('')
  const [activePlatform, setActivePlatform] = useState('')
  const [activeGallery, setActiveGallery] = useState('')
  const [activeProvince, setActiveProvince] = useState('')
  const [galleries, setGalleries] = useState([])
  const [activeSort, setActiveSort] = useState('recent')
  const [activeScores, setActiveScores] = useState([])
  const [activeDateRange, setActiveDateRange] = useState({ start: '', end: '', preset: 'all' })
  // Search lives in the URL (?q=) so the header search box drives it
  const [searchParams, setSearchParams] = useSearchParams()
  const activeSearch = (searchParams.get('q') || '').trim()
  const activeTag = (searchParams.get('tag') || '').trim()
  const [popularTags, setPopularTags] = useState([])
  const [showFilters, setShowFilters] = useState(false)
  const navigate = useNavigate()

  const [contentTypeFilters, setContentTypeFilters] = useState(['ทั้งหมด'])
  const [plants, setPlants] = useState([])
  const [products, setProducts] = useState([])
  const [creators, setCreators] = useState([])
  const { user } = useAuth()
  const { showPlantField, loading: companyLoading } = useCompany()
  const api = useApi()
  // Bulk edit (เลือกหลายชิ้น → เปลี่ยนประเภท) — admin or users granted manage_data
  const canBulkEdit = user?.role === 'admin' || (user?.permissions || []).includes('manage_data')
  const [selectMode, setSelectMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState([])
  const [bulkType, setBulkType] = useState('')
  const [bulkNewMode, setBulkNewMode] = useState(false)   // typing a brand-new type name
  const [bulkSaving, setBulkSaving] = useState(false)
  const [merging, setMerging] = useState(false)

  // "แกลเลอรี่" chip switches the grid from works to galleries
  const [view, setView] = useState('clips')
  const [showSaveMany, setShowSaveMany] = useState(false)

  const fetchContents = async () => {
    const seq = ++reqSeq.current
    const append = page > 1
    if (append) setLoadingMore(true); else setIsLoading(true)
    try {
      const params = new URLSearchParams()
      params.set('page', page)
      params.set('limit', limit)
      if (activeType !== 'ทั้งหมด') params.set('content_type', activeType)
      if (activeMedia === 'รูปภาพ') params.set('work_type', 'image')
      if (activeMedia === 'วิดีโอ') params.set('work_type', 'video')
      if (activeMedia === 'เอกสาร') params.set('work_type', 'document')
      if (activeStatus) params.set('status', activeStatus)
      if (activePlant) params.set('plant_id', activePlant)
      if (activeProduct) params.set('product_id', activeProduct)
      if (activeCreator) params.set('creator_id', activeCreator)
      if (activePlatform) params.set('platform', activePlatform)
      if (activeGallery) params.set('gallery_id', activeGallery)
      if (activeProvince) params.set('province', activeProvince)
      if (activeTag) params.set('tag', activeTag)
      if (activeSort) params.set('sort', activeSort)
      if (activeScores.length > 0) params.set('scores', activeScores.join(','))
      if (activeDateRange.start) params.set('start_date', activeDateRange.start)
      if (activeDateRange.end) params.set('end_date', activeDateRange.end)
      if (activeSearch) params.set('search', activeSearch)

      const data = await api.get(`/content/list.php?${params}`)
      if (seq !== reqSeq.current) return   // a newer request (filter change) already replaced this one
      const items = data.data.items || []
      setContents(prev => append ? appendUnique(prev, items) : items)
      setTotal(data.data.total || 0)
      setTotalPages(data.data.pages || 1)
    } catch (e) {}
    if (seq === reqSeq.current) { setIsLoading(false); setLoadingMore(false) }
  }

  // Reset to first page whenever any filter changes
  useEffect(() => {
    setPage(1)
  }, [activeType, activeMedia, activeStatus, activePlant, activeProduct, activeCreator, activePlatform, activeGallery, activeProvince, activeTag, activeSort, activeScores, activeDateRange, activeSearch, limit])

  useEffect(() => {
    // Wait for CompanyContext to resolve first — fetching before that risks a
    // flash of the wrong company's content (see race-condition fix in AuthContext)
    if (companyLoading) return
    const timer = setTimeout(() => fetchContents(), 150)
    return () => clearTimeout(timer)
  }, [companyLoading, page, limit, activeType, activeMedia, activeStatus, activePlant, activeProduct, activeCreator, activePlatform, activeGallery, activeProvince, activeTag, activeSort, activeScores, activeDateRange, activeSearch])

  // YouTube-style: the next 24 load by themselves near the bottom; after AUTO_PAGES the user
  // asks for more, so the page never grows to thousands of cards without them choosing it.
  const AUTO_PAGES = 10
  const hasMore = page < totalPages
  const canAutoLoad = !isLoading && !loadingMore && hasMore && page < AUTO_PAGES && view === 'clips'
  const sentinelRef = useLoadMoreSentinel(() => setPage(p => p + 1), canAutoLoad)

  useEffect(() => {
    if (companyLoading) return
    api.get('/master/plants.php').then(d => setPlants(d.data || [])).catch(() => {})
    api.get('/master/products.php').then(d => setProducts(d.data || [])).catch(() => {})
    api.get('/master/creators.php').then(d => setCreators(d.data || [])).catch(() => {})
    api.get('/content/galleries.php').then(d => setGalleries(d.data || [])).catch(() => {})
    api.get('/master/content-types.php').then(d => {
      setContentTypeFilters(['ทั้งหมด', ...(d.data || []).map(t => t.name)])
    }).catch(() => {})
  }, [companyLoading])

  const toggleScore = (star) => {
    setActiveScores(prev => 
      prev.includes(star) ? prev.filter(s => s !== star) : [...prev, star]
    )
  }

  const clearFilters = () => {
    setActiveType('ทั้งหมด')
    setActiveMedia('ทั้งหมด')
    setActiveStatus('')
    setActivePlant('')
    setActiveProduct('')
    setActiveCreator('')
    setActivePlatform('')
    setActiveGallery('')
    setActiveProvince('')
    setActiveSort('recent')
    setActiveScores([])
    setActiveDateRange({ start: '', end: '', preset: 'all' })
    if (activeSearch || activeTag) setSearchParams({})
  }

  // Most-used tags, offered as one-click filters in the filter panel
  useEffect(() => {
    if (companyLoading || !showFilters) return
    api.get('/content/tags.php?limit=24').then(d => setPopularTags(d.data || [])).catch(() => {})
  }, [companyLoading, showFilters])
  const setTag = t => setSearchParams(prev => { const p = new URLSearchParams(prev); if (t) p.set('tag', t); else p.delete('tag'); return p })

  const hasActiveFilters = activeType !== 'ทั้งหมด' || activeMedia !== 'ทั้งหมด' || activeStatus !== '' || activePlant !== '' || activeProduct !== '' || activeCreator !== '' || activePlatform !== '' || activeGallery !== '' || activeProvince !== '' || activeTag !== '' || activeSort !== 'recent' || activeScores.length > 0 || activeDateRange.start || activeDateRange.end || activeSearch !== ''

  const toggleSelect = (id) => setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  const pageIds = contents.map(c => c.id)
  const allPageSelected = pageIds.length > 0 && pageIds.every(id => selectedIds.includes(id))
  const togglePageSelection = () => setSelectedIds(prev =>
    allPageSelected ? prev.filter(id => !pageIds.includes(id)) : [...new Set([...prev, ...pageIds])])
  // Fold several separate image works into one (the first one picked keeps its ID)
  const handleMerge = async () => {
    if (selectedIds.length < 2 || merging) return
    const [mainId, ...rest] = selectedIds
    if (!window.confirm(`รวม ${selectedIds.length} ชิ้นเป็นผลงานเดียว?\n\n#${mainId} จะเป็นรูปหลักและเก็บเลข ID ไว้\n${rest.map(i => '#' + i).join(', ')} จะกลายเป็นรูปเพิ่มเติมของ #${mainId} (เลขเดิมจะหายไป)\n\nรวมได้เฉพาะรูปภาพที่ยังไม่เคยถูกนำไปทดสอบ`)) return
    setMerging(true)
    try {
      await api.post('/content/images.php', { action: 'merge', main_id: mainId, ids: rest })
      toast.success(`รวมเป็น #${mainId} แล้ว`)
      setSelectedIds([])
      setContents(list => list.filter(c => !rest.includes(c.id)).map(c => c.id === mainId ? { ...c, image_count: Number(c.image_count || 1) + rest.length } : c))
      setTotal(t => Math.max(0, t - rest.length))
    } catch (e) { toast.error(e.message) }
    setMerging(false)
  }

  const exitSelectMode = () => { setSelectMode(false); setSelectedIds([]); setBulkType(''); setBulkNewMode(false) }

  const handleBulkChangeType = async () => {
    const typeName = bulkType.trim()
    if (!typeName || selectedIds.length === 0 || bulkSaving) return
    const isNew = !contentTypeFilters.includes(typeName)
    const msg = isNew
      ? `สร้างประเภทใหม่ "${typeName}" และเปลี่ยนผลงาน ${selectedIds.length} ชิ้นเป็นประเภทนี้ ?`
      : `เปลี่ยนประเภทของผลงาน ${selectedIds.length} ชิ้น เป็น "${typeName}" ?`
    if (!confirm(msg)) return
    setBulkSaving(true)
    try {
      const res = await api.put('/content/list.php', { action: 'bulk_content_type', ids: selectedIds, content_type: typeName, create_type: isNew })
      toast.success(res.message || 'เปลี่ยนประเภทสำเร็จ')
      if (isNew) setContentTypeFilters(prev => [...prev, typeName])
      setSelectedIds([])
      setBulkType('')
      setBulkNewMode(false)
      if (page === 1) fetchContents(); else setPage(1)
    } catch (e) { toast.error(e.message) }
    setBulkSaving(false)
  }

  // Number of panel filters in use (shown on the "ตัวกรอง" button)
  const panelFilterCount = [activeStatus, activePlant, activeProduct, activeCreator, activePlatform, activeGallery, activeProvince, activeTag].filter(Boolean).length
    + (activeScores.length > 0 ? 1 : 0) + (activeDateRange.start || activeDateRange.end ? 1 : 0)

  const chips = [
    { key: 'all', label: 'ทั้งหมด', active: view === 'clips' && activeMedia === 'ทั้งหมด' && activeType === 'ทั้งหมด' },
    { key: 'gallery', label: 'แกลเลอรี่', active: view === 'galleries' },
    ...MEDIA_CHIPS.map(m => ({ ...m, key: 'm:' + m.key, active: activeMedia === m.key })),
    { key: 'div', divider: true },
    ...contentTypeFilters.filter(t => t !== 'ทั้งหมด').map(t => ({ key: 't:' + t, label: t, active: activeType === t })),
  ]
  const onChip = key => {
    if (key === 'gallery') { setView(v => v === 'galleries' ? 'clips' : 'galleries'); return }
    setView('clips')
    if (key === 'all') { setActiveMedia('ทั้งหมด'); setActiveType('ทั้งหมด'); return }
    if (key.startsWith('m:')) { const m = key.slice(2); setActiveMedia(prev => prev === m ? 'ทั้งหมด' : m); return }
    if (key.startsWith('t:')) { const t = key.slice(2); setActiveType(prev => prev === t ? 'ทั้งหมด' : t) }
  }

  return (
    <>
      <ChipBar chips={chips} onChange={onChip} />

      {view === 'galleries' ? <GalleryShelf /> : <>

      <div className="yt-toolbar">
        <div className="yt-toolbar__title">
          {activeTag && !activeSearch ? (
            <>แท็ก <b>#{activeTag}</b> · {total} รายการ
              <button className="yt-link" onClick={() => setTag('')}>ล้าง</button></>
          ) : activeSearch ? (
            <>ผลการค้นหา “<b>{activeSearch}</b>”{activeTag && <> ในแท็ก <b>#{activeTag}</b></>} · {total} รายการ
              <button className="yt-link" onClick={() => setSearchParams({})}>ล้าง</button></>
          ) : (
            <>ผลงานทั้งหมด · {total} รายการ</>
          )}
        </div>
        <div className="yt-toolbar__actions">
          <CustomSelect
            value={activeSort}
            onChange={setActiveSort}
            minWidth={170}
            options={[
              { value: 'recent', label: 'ใหม่ล่าสุด' },
              { value: 'oldest', label: 'เก่าสุด' },
              { value: 'views', label: 'ยอดวิวสูงสุด' },
              { value: 'downloads', label: 'นำไปทดสอบสูงสุด' }
            ]}
          />
          <button data-tour="filters" className={`yt-pill${showFilters || panelFilterCount ? ' yt-pill--on' : ''}`} onClick={() => setShowFilters(s => !s)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="4" y1="6" x2="20" y2="6"/><line x1="7" y1="12" x2="17" y2="12"/><line x1="10" y1="18" x2="14" y2="18"/></svg>
            ตัวกรอง{panelFilterCount > 0 && <span className="yt-pill__count">{panelFilterCount}</span>}
          </button>
          {(
            selectMode ? (
              <>
                <button className="yt-pill" onClick={togglePageSelection}>{allPageSelected ? 'ไม่เลือกทั้งหน้า' : 'เลือกทั้งหน้า'}</button>
                <button className="yt-pill" onClick={exitSelectMode}>ปิดโหมดเลือก</button>
              </>
            ) : (
              <button className="yt-pill" onClick={() => setSelectMode(true)}>เลือกหลายชิ้น</button>
            )
          )}
          {hasActiveFilters && (
            <button className="yt-pill yt-pill--danger" onClick={clearFilters}>ล้างทั้งหมด</button>
          )}
        </div>
      </div>

      {showFilters && (
        <div className="yt-filter-panel">
          <DateRangePicker value={activeDateRange} onChange={setActiveDateRange} />
          <CustomSelect
            value={activeStatus}
            onChange={setActiveStatus}
            minWidth={160}
            options={[
              { value: '', label: 'ทุกสถานะ' },
              { value: 'available', label: 'ว่างนำไปใช้ได้' },
              { value: 'testing', label: 'กำลังทดสอบ' },
              { value: 'completed', label: 'ทดสอบเสร็จแล้ว' }
            ]}
          />
          {showPlantField && (
            <CustomSelect
              value={activePlant}
              onChange={setActivePlant}
              minWidth={150}
              options={[{ value: '', label: 'ทุกพืช' }, ...plants.map(p => ({ value: p.id, label: p.name }))]}
            />
          )}
          <CustomSelect
            value={activeProduct}
            onChange={setActiveProduct}
            minWidth={150}
            options={[{ value: '', label: 'ทุกสินค้า' }, ...products.map(p => ({ value: p.id, label: p.name }))]}
          />
          <CustomSelect
            value={activeCreator}
            onChange={setActiveCreator}
            minWidth={160}
            options={[{ value: '', label: 'ทุกผู้สร้าง' }, ...creators.map(c => ({ value: c.id, label: c.name }))]}
          />
          <CustomSelect
            value={activeProvince}
            onChange={setActiveProvince}
            minWidth={150}
            options={[{ value: '', label: 'ทุกจังหวัด' }, ...PROVINCES.map(p => ({ value: p, label: p }))]}
          />
          {galleries.length > 0 && (
            <CustomSelect
              value={activeGallery}
              onChange={setActiveGallery}
              minWidth={170}
              options={[{ value: '', label: 'ทุกแกลเลอรี่' }, ...galleries.map(g => ({ value: g.id, label: `${g.name} (${g.item_count ?? g.items_count ?? 0})` }))]}
            />
          )}
          {(popularTags.length > 0 || activeTag) && (
            <div className="tag-filter" role="group" aria-label="แท็ก">
              <span className="tag-filter__label">แท็กยอดนิยม</span>
              {activeTag && !popularTags.some(t => t.name === activeTag) && (
                <button type="button" className="tag-filter__btn is-on" onClick={() => setTag('')}>#{activeTag} ✕</button>
              )}
              {popularTags.map(t => (
                <button key={t.name} type="button" className={`tag-filter__btn${activeTag === t.name ? ' is-on' : ''}`}
                  aria-pressed={activeTag === t.name} onClick={() => setTag(activeTag === t.name ? '' : t.name)}>
                  #{t.name}<span>{t.count}</span>
                </button>
              ))}
            </div>
          )}
          <div className="pf-filter" role="group" aria-label="ช่องทาง">
            {PLATFORMS.map(p => (
              <button key={p.key} type="button" className={`pf-filter__btn${activePlatform === p.key ? ' is-on' : ''}`}
                title={`ลงได้ใน ${p.label}`} aria-pressed={activePlatform === p.key}
                onClick={() => setActivePlatform(v => v === p.key ? '' : p.key)}>
                <PlatformLogo name={p.key} size={20} /><span>{p.label}</span>
              </button>
            ))}
          </div>
          <div className="yt-stars">
            <span>AI Score:</span>
            {[1, 2, 3, 4, 5].map(star => (
              <button key={star} onClick={() => toggleScore(star)} className={activeScores.includes(star) ? 'on' : ''} title={`${star} ดาว`}>★</button>
            ))}
          </div>
        </div>
      )}

      {selectMode && (
        <p className="text-sm text-secondary" style={{ margin: '0 0 1rem' }}>
          คลิกที่ผลงานเพื่อติ๊กเลือก — เปลี่ยนหน้า/ตัวกรองได้ ที่เลือกไว้ยังอยู่
        </p>
      )}

      {isLoading ? (
        <div className="yt-grid">
          {[...Array(12)].map((_, i) => (
            <div key={i} className="yt-card">
              <div className="yt-card__thumb yt-skeleton" />
              <div className="yt-card__body">
                <div className="yt-skeleton" style={{ width: 36, height: 36, borderRadius: '50%', flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <div className="yt-skeleton" style={{ height: 16, width: '90%', marginBottom: 8 }} />
                  <div className="yt-skeleton" style={{ height: 12, width: '55%' }} />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : contents.length === 0 ? (
        <div className="empty-state">
          <h3 className="empty-state__title">{activeSearch ? `ไม่พบผลงานที่ตรงกับ "${activeSearch}"` : 'ยังไม่มีผลงาน'}</h3>
        </div>
      ) : (
        <div className="yt-grid" data-tour="feed">
          {contents.map(item => {
            if (!selectMode) return <ContentCard key={item.id} content={item} onClick={() => navigate(`/watch/${item.id}`)} />
            const ticked = selectedIds.includes(item.id)
            return (
              <div key={item.id} className={`yt-select${ticked ? ' is-on' : ''}`}>
                <ContentCard content={item} onClick={() => toggleSelect(item.id)} />
                <input type="checkbox" checked={ticked} onChange={() => toggleSelect(item.id)} aria-label="เลือกผลงานนี้" />
              </div>
            )
          })}
        </div>
      )}

      {!isLoading && contents.length > 0 && (
        <div className="feed-end">
          <div ref={sentinelRef} className="feed-end__sentinel" />
          {loadingMore ? (
            <div className="feed-end__spinner" role="status" aria-label="กำลังโหลด" />
          ) : hasMore && page >= AUTO_PAGES ? (
            <button className="yt-pill" onClick={() => setPage(p => p + 1)}>แสดงเพิ่ม ({(total - contents.length).toLocaleString('th-TH')} รายการ)</button>
          ) : !hasMore ? (
            <span className="feed-end__done">แสดงครบ {total.toLocaleString('th-TH')} รายการแล้ว</span>
          ) : null}
        </div>
      )}

      </>}

      {/* Bulk action bar */}
      {selectMode && selectedIds.length > 0 && (
        <div style={{
          position: 'sticky', bottom: 16, zIndex: 20, margin: '1rem auto 0', maxWidth: 760,
          display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap',
          padding: '0.75rem 1rem', background: 'var(--bg-primary, #fff)',
          border: '1px solid var(--primary, var(--link))', borderRadius: 16, boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
        }}>
          <span className="text-sm">เลือก <b>{selectedIds.length}</b> ชิ้น</span>
          <button className="btn btn--primary btn--sm" onClick={() => setShowSaveMany(true)}>บันทึกลงแกลเลอรี่</button>
          {selectedIds.length > 1 && (
            <button className="btn btn--secondary btn--sm" onClick={handleMerge} disabled={merging}
              title="รวมรูปที่เลือกเป็นผลงานเดียว — ชิ้นแรกที่เลือกเป็นรูปหลักและเก็บเลข ID ไว้">
              {merging ? 'กำลังรวม...' : `รวม ${selectedIds.length} รูปเป็นผลงานเดียว`}
            </button>
          )}
          {canBulkEdit && <>
          <span className="text-sm text-secondary">เปลี่ยนประเภทเป็น</span>
          <div style={{ flex: '1 1 200px' }}>
            {bulkNewMode ? (
              <div style={{ display: 'flex', gap: 6 }}>
                <input type="text" className="form-input" autoFocus maxLength={100} value={bulkType}
                  onChange={e => setBulkType(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') handleBulkChangeType(); if (e.key === 'Escape') { setBulkNewMode(false); setBulkType('') } }}
                  placeholder="พิมพ์ชื่อประเภทใหม่..." style={{ width: '100%' }} />
                <button className="btn btn--ghost btn--sm" title="กลับไปเลือกจากรายการ" onClick={() => { setBulkNewMode(false); setBulkType('') }}>↩</button>
              </div>
            ) : (
              <Select className="form-input" value={bulkType} style={{ width: '100%' }}
                onChange={e => {
                  if (e.target.value === '__new__') { setBulkNewMode(true); setBulkType('') }
                  else setBulkType(e.target.value)
                }}>
                <option value="">— เลือกประเภท —</option>
                {contentTypeFilters.filter(t => t !== 'ทั้งหมด').map(t => <option key={t} value={t}>{t}</option>)}
                <option value="__new__">สร้างประเภทใหม่...</option>
              </Select>
            )}
          </div>
          <button className="btn btn--primary btn--sm" onClick={handleBulkChangeType} disabled={!bulkType.trim() || bulkSaving}>
            {bulkSaving ? 'กำลังบันทึก...' : bulkNewMode ? 'สร้างและเปลี่ยน' : 'เปลี่ยน'}
          </button>
          </>}
          <button className="btn btn--ghost btn--sm" onClick={() => setSelectedIds([])}>ล้างที่เลือก</button>
        </div>
      )}

      {showSaveMany && <SaveToGallery contentIds={selectedIds} onClose={() => setShowSaveMany(false)} />}
    </>
  )
}
