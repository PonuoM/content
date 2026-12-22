import { useState, useEffect, useRef } from 'react'
import ProvinceField from '../components/content/ProvinceField'
import ProvincePicker from '../components/content/ProvincePicker'
import MultiPicker from '../components/ui/MultiPicker'
import PlantProductField from '../components/content/PlantProductField'
import DescriptionField, { DescriptionInput } from '../components/content/DescriptionField'

const namesOf = (list, ids) => (ids || []).map(id => list.find(x => String(x.id) === String(id))?.name).filter(Boolean).join(', ')
import { createPortal } from 'react-dom'
import { useSearchParams, useNavigate, useLocation } from 'react-router-dom'
import ChipBar from '../components/ui/ChipBar'
import { useApi } from '../hooks/useApi'
import { uploadToDrive, driveConfigured } from '../lib/driveUpload'
import { useAuth } from '../contexts/AuthContext'
import { useCompany } from '../contexts/CompanyContext'
import ContentCard from '../components/content/ContentCard'
import Modal from '../components/ui/Modal'
import ComboBox from '../components/ui/ComboBox'
import CustomSelect from '../components/ui/CustomSelect'
import DateRangePicker from '../components/ui/DateRangePicker'
import ActiveTestersDisplay from '../components/content/ActiveTestersDisplay'
import { useLoadMoreSentinel, appendUnique, IdChip } from '../lib/yt'
import { Avatar, timeAgo, compactNumber, useScrollLock } from '../lib/yt'
import GalleryPicker from '../components/content/GalleryPicker'
import { PlatformPicker, PlatformBadges } from '../lib/platforms'
import PlatformField from '../components/content/PlatformField'
import TagInput from '../components/content/TagInput'
import toast from 'react-hot-toast'
import TagsField from '../components/content/TagsField'

import GalleryShelf from '../components/content/GalleryShelf'

const mediaTypes = ['ทั้งหมด', 'รูปภาพ', 'วิดีโอ', 'เอกสาร']
// Upload steps, most important first: what it is → how it looks → where it goes → check
const UPLOAD_STEPS = ['ข้อมูลหลัก', 'ภาพปก', 'ช่องทาง & จัดเก็บ', 'ตรวจสอบ']
const REVIEW_STEP = UPLOAD_STEPS.length - 1

export default function MyClipsPage() {
  const [contents, setContents] = useState([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(24)
  const [activeType, setActiveType] = useState('ทั้งหมด')
  const [activeMedia, setActiveMedia] = useState('ทั้งหมด')
  const [activeStatus, setActiveStatus] = useState('')
  const [activePlant, setActivePlant] = useState('')
  const [activeProduct, setActiveProduct] = useState('')
  const [activeSort, setActiveSort] = useState('recent')
  const [activeScores, setActiveScores] = useState([])
  const [activeDateRange, setActiveDateRange] = useState({ start: '', end: '', preset: 'all' })

  const [showUpload, setShowUpload] = useState(false)
  useScrollLock(showUpload)
  const [showFilters, setShowFilters] = useState(false)
  const [searchParams, setSearchParams] = useSearchParams()
  // ?view=galleries opens the gallery tab (linked from the sidebar / account menu)
  const view = searchParams.get('view') === 'galleries' ? 'galleries' : 'clips'
  const setView = next => {
    const v = typeof next === 'function' ? next(view) : next
    setSearchParams(p => { const n = new URLSearchParams(p); if (v === 'galleries') n.set('view', 'galleries'); else n.delete('view'); return n }, { replace: true })
  }
  const navigate = useNavigate()
  const location = useLocation()
  const isStudio = location.pathname.startsWith('/studio')
  // The header "สร้าง" button links here with ?upload=1
  useEffect(() => {
    if (searchParams.get('upload') === '1') {
      setShowUpload(true)
      setSearchParams({}, { replace: true })
    }
  }, [searchParams])
  const [selectedContent, setSelectedContent] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const { user } = useAuth()
  const { showPlantField, loading: companyLoading } = useCompany()
  const api = useApi()

  // Upload form state
  const [plants, setPlants] = useState([])
  const [products, setProducts] = useState([])
  const [contentTypeOptions, setContentTypeOptions] = useState([])
  const [contentTypeFilters, setContentTypeFilters] = useState(['ทั้งหมด'])
  const [file, setFile] = useState(null)
  const [extraFiles, setExtraFiles] = useState([]) // more images/PDFs uploaded together with `file` (never videos)
  const addInputRef = useRef(null)
  const [myGalleries, setMyGalleries] = useState([])
  const [pickedGalleries, setPickedGalleries] = useState([]) // gallery ids ticked in the picker
  const [autoGroup, setAutoGroup] = useState(true) // several images → also bundle them into a new gallery
  const [preview, setPreview] = useState(null)
  const [dragover, setDragover] = useState(false)
  const [form, setForm] = useState({ content_type: '', plant_ids: [], product_ids: [], platforms: [], province: [], tags: [], description: '' })
  const [workName, setWorkName] = useState('')
  const [autoName, setAutoName] = useState('')
  const [isEditingName, setIsEditingName] = useState(false)
  const [editNameValue, setEditNameValue] = useState('')
  const [savingName, setSavingName] = useState(false)
  const [success, setSuccess] = useState(false)
  const [thumbnailBase64, setThumbnailBase64] = useState(null)
  const [coverSource, setCoverSource] = useState(null) // 'frame' = captured from the clip, 'upload' = own cover image
  const [driveReady, setDriveReady] = useState(false)
  const [uploadPct, setUploadPct] = useState(0)
  const fileInputRef = useRef(null)
  const coverInputRef = useRef(null)
  const videoPreviewRef = useRef(null)
  const canvasRef = useRef(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const reqSeq = useRef(0)

  const fetchContents = async () => {
    const seq = ++reqSeq.current
    const append = page > 1
    if (append) setLoadingMore(true); else setIsLoading(true)
    try {
      const params = new URLSearchParams()
      params.set('page', page)
      params.set('limit', limit)
      params.set('creator_id', user.id)
      if (activeType !== 'ทั้งหมด') params.set('content_type', activeType)
      if (activeMedia === 'รูปภาพ') params.set('work_type', 'image')
      if (activeMedia === 'วิดีโอ') params.set('work_type', 'video')
      if (activeMedia === 'เอกสาร') params.set('work_type', 'document')
      if (activeStatus) params.set('status', activeStatus)
      if (activePlant) params.set('plant_id', activePlant)
      if (activeProduct) params.set('product_id', activeProduct)
      if (activeSort) params.set('sort', activeSort)
      if (activeScores.length > 0) params.set('scores', activeScores.join(','))
      if (activeDateRange.start) params.set('start_date', activeDateRange.start)
      if (activeDateRange.end) params.set('end_date', activeDateRange.end)

      const data = await api.get(`/content/list.php?${params}`)
      if (seq !== reqSeq.current) return
      const items = data.data.items || []
      setContents(prev => append ? appendUnique(prev, items) : items)
      setTotal(data.data.total || 0)
      setTotalPages(data.data.pages || 1)
    } catch (e) { }
    if (seq === reqSeq.current) { setIsLoading(false); setLoadingMore(false) }
  }
  // After an upload / delete / rename: start the feed over from the top
  const refreshContents = () => { if (page === 1) fetchContents(); else setPage(1) }
  const patchContent = (id, patch) => setContents(list => list.map(c => c.id === id ? { ...c, ...patch } : c))

  // Reset to first page whenever any filter changes
  useEffect(() => {
    setPage(1)
  }, [activeType, activeMedia, activeStatus, activePlant, activeProduct, activeSort, activeScores, activeDateRange, limit])

  useEffect(() => {
    // Wait for CompanyContext to resolve first — fetching before that risks a
    // flash of the wrong company's content (see race-condition fix in AuthContext)
    if (companyLoading) return
    const timer = setTimeout(() => fetchContents(), 150)
    return () => clearTimeout(timer)
  }, [companyLoading, page, limit, activeType, activeMedia, activeStatus, activePlant, activeProduct, activeSort, activeScores, activeDateRange])

  const AUTO_PAGES = 10
  const hasMore = page < totalPages
  const sentinelRef = useLoadMoreSentinel(() => setPage(p => p + 1), !isLoading && !loadingMore && hasMore && page < AUTO_PAGES)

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
    setActiveSort('recent')
    setActiveScores([])
    setActiveDateRange({ start: '', end: '', preset: 'all' })
  }

  const hasActiveFilters = activeType !== 'ทั้งหมด' || activeMedia !== 'ทั้งหมด' || activeStatus !== '' || activePlant !== '' || activeProduct !== '' || activeSort !== 'recent' || activeScores.length > 0 || activeDateRange.start || activeDateRange.end

  useEffect(() => {
    if (companyLoading) return
    api.get('/master/plants.php').then(d => setPlants(d.data || [])).catch(() => { })
    // Fetch content types from DB
    api.get('/master/content-types.php').then(d => {
      const types = d.data || []
      setContentTypeOptions(types.map(t => ({ id: t.name, name: t.name })))
      setContentTypeFilters(['ทั้งหมด', ...types.map(t => t.name)])
    }).catch(() => { })
  }, [companyLoading])

  useEffect(() => {
    if (companyLoading) return
    api.get('/master/products.php').then(d => setProducts(d.data || [])).catch(() => { })
  }, [companyLoading])

  useEffect(() => {
    if (!showUpload || companyLoading) return
    api.get('/content/galleries.php?owner=me').then(d => setMyGalleries(d.data || [])).catch(() => setMyGalleries([]))
  }, [showUpload, companyLoading])

  // Is server-side Drive available? → upload straight to Drive instead of host
  useEffect(() => {
    driveConfigured().then(setDriveReady).catch(() => setDriveReady(false))
  }, [])

  useEffect(() => {
    const workType = file?.type?.startsWith('video') ? 'วิดีโอ' : file?.type?.startsWith('image') ? 'ภาพ' : file?.type === 'application/pdf' ? 'เอกสาร' : ''
    const parts = [workName, workType, form.content_type, namesOf(plants, form.plant_ids), namesOf(products, form.product_ids)].filter(Boolean)
    setAutoName(parts.length > 0 ? parts.join(' - ') : '')
  }, [file, form, plants, products, workName])

  // One kind per upload: images and PDFs can go several at a time, a video goes alone.
  const MAX_FILES = 50
  const kindOf = f => f?.type?.startsWith('video') ? 'video' : f?.type?.startsWith('image') ? 'image'
    : (f?.type === 'application/pdf' || /\.pdf$/i.test(f?.name || '')) ? 'pdf' : null
  const KIND_WORD = { image: 'รูป', pdf: 'เอกสาร', video: 'คลิป' }

  const showMain = f => {
    setThumbnailBase64(null)
    setCoverSource(null)
    const k = kindOf(f)
    if (k === 'image' || k === 'video') setPreview(URL.createObjectURL(f))
    else if (k === 'pdf') setPreview('pdf')
    else setPreview(null)
  }

  /** append=true comes from the "+" card: keeps what is there and adds more of the same kind. */
  const handleFile = (input, append = false) => {
    const list = input instanceof File ? [input] : Array.from(input || [])
    if (!list.length) return
    let kind, accepted
    if (append && file) {
      kind = kindOf(file)
      const have = 1 + extraFiles.length
      accepted = kind === 'video' ? [] : list.filter(x => kindOf(x) === kind).slice(0, Math.max(0, MAX_FILES - have))
      if (accepted.length) setExtraFiles(prev => [...prev, ...accepted])
    } else {
      const first = list.find(kindOf)
      if (!first) { toast.error('รองรับเฉพาะวิดีโอ รูปภาพ หรือ PDF'); return }
      kind = kindOf(first)
      // The kind of the first file wins; a video always goes alone
      accepted = kind === 'video' ? [first] : list.filter(x => kindOf(x) === kind).slice(0, MAX_FILES)
      setFile(accepted[0])
      setExtraFiles(accepted.slice(1))
      if (accepted.length > 1) setAutoGroup(true)
      setSuccess(false)
      showMain(accepted[0])
    }
    const skipped = list.length - accepted.length
    if (skipped > 0) {
      toast(kind === 'video'
        ? `อัปโหลดวิดีโอได้ครั้งละ 1 คลิป ข้ามไป ${skipped} ไฟล์`
        : `อัปโหลดได้ทีละประเภท (${KIND_WORD[kind]}) ข้ามไป ${skipped} ไฟล์`)
    }
  }

  /** Removes one file; the first one is the main file, so the next one takes its place. */
  const removeFile = idx => {
    if (idx === 0) {
      const [next, ...rest] = extraFiles
      if (!next) { cancelFiles(); return }
      setFile(next); setExtraFiles(rest); showMain(next)
    } else {
      setExtraFiles(prev => prev.filter((_, i) => i !== idx - 1))
    }
  }
  const cancelFiles = () => { setExtraFiles([]); setFile(null); setPreview(null); setThumbnailBase64(null); setCoverSource(null); setUploadStep(0) }

  const handleDrop = (e) => { e.preventDefault(); setDragover(false); handleFile(e.dataTransfer.files) }

  // Capture current video frame as thumbnail
  const captureFrame = () => {
    try {
      const video = videoPreviewRef.current
      if (!video) {
        alert("หาตัวเล่นวิดีโอไม่พบ")
        return
      }

      const canvas = canvasRef.current || document.createElement('canvas')
      // Fallback dimensions in case video.videoWidth is 0
      canvas.width = video.videoWidth || 640
      canvas.height = video.videoHeight || 360

      if (canvas.width === 0 || canvas.height === 0) {
        alert("วิดีโอยังไม่พร้อม กรุณารอสักครู่แล้วลองใหม่")
        return
      }

      const ctx = canvas.getContext('2d')
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

      const base64 = canvas.toDataURL('image/jpeg', 0.85)
      setThumbnailBase64(base64)
      setCoverSource('frame')
    } catch (e) {
      console.error(e)
      alert("เกิดข้อผิดพลาดในการจับภาพ: " + e.message)
    }
  }

  // Own cover image: shrink to at most 1280px on the long side and re-encode as JPEG
  // so a large photo never bloats the upload request
  const handleCoverFile = (f) => {
    if (!f) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) {
      alert('ภาพปกต้องเป็นไฟล์ JPG, PNG หรือ WebP')
      return
    }
    const url = URL.createObjectURL(f)
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, 1280 / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.width * scale)
      canvas.height = Math.round(img.height * scale)
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
      setThumbnailBase64(canvas.toDataURL('image/jpeg', 0.85))
      setCoverSource('upload')
      URL.revokeObjectURL(url)
    }
    img.onerror = () => { URL.revokeObjectURL(url); alert('เปิดไฟล์ภาพปกไม่ได้') }
    img.src = url
  }

  // Auto-capture first frame when video loads
  const handleVideoLoaded = () => {
    if (!thumbnailBase64) {
      setTimeout(() => captureFrame(), 200)
    }
  }

  const [uploading, setUploading] = useState(false)
  const [uploadStep, setUploadStep] = useState(0)
  const canGoNext = !!file && workName.trim() !== '' && !!form.content_type

  const pickedNames = myGalleries.filter(g => pickedGalleries.includes(g.id)).map(g => g.name)
  const groupName = workName.trim()
  const imageSet = kindOf(file) === 'image' && extraFiles.length > 0   // several images → one work
  const bundleToGallery = kindOf(file) === 'pdf' && extraFiles.length > 0 && autoGroup

  const uploadOne = async (f, name, thumb, onPct) => {
    const formData = new FormData()
    formData.append('content_type', form.content_type)
    formData.append('plant_ids', form.plant_ids.join(','))
    formData.append('product_ids', form.product_ids.join(','))
    formData.append('plant_id', form.plant_ids[0] || '')
    formData.append('product_id', form.product_ids[0] || '')
    formData.append('clip_name', name)
    formData.append('platforms', (form.platforms || []).join(','))
    formData.append('province', (form.province || []).join(','))
    formData.append('tags', (form.tags || []).join(','))
    formData.append('description', form.description || '')
    if (thumb) formData.append('thumbnail_base64', thumb)
    if (driveReady) {
      // Direct-to-Drive: bytes go straight to Google, never touch the host
      let driveInfo
      try {
        driveInfo = await uploadToDrive(f, onPct)
      } catch (driveErr) {
        throw new Error('อัปโหลดไป Google Drive ไม่สำเร็จ: ' + driveErr.message)
      }
      formData.append('drive_file_id', driveInfo.driveFileId)
      formData.append('drive_view_link', driveInfo.driveViewLink)
      formData.append('file_type', f.type)
      formData.append('file_size', f.size)
    } else {
      // Fallback (Drive not configured): upload the file to the host
      formData.append('file', f)
      onPct(1)
    }
    const r = await api.upload('/content/list.php', formData)
    return r?.data?.id
  }

  // Attach one more image to an existing work (same storage as the main file)
  const addImageTo = async (contentId, f, onPct) => {
    if (driveReady) {
      const d = await uploadToDrive(f, onPct)
      await api.post('/content/images.php', { action: 'add', content_id: contentId, drive_file_id: d.driveFileId, file_type: f.type, file_size: f.size })
    } else {
      const fd = new FormData()
      fd.append('action', 'add'); fd.append('content_id', contentId); fd.append('file', f)
      await api.upload('/content/images.php', fd)
      onPct(1)
    }
  }

  const handleSubmit = async (e) => {
    e?.preventDefault?.()
    if (!canGoNext || uploading) return
    setUploading(true)
    setUploadPct(0)
    const all = [file, ...extraFiles]
    const ids = []
    try {
      if (imageSet) {
        // One work: the first image creates it, the rest are attached to it
        const id = await uploadOne(all[0], autoName, null, frac => setUploadPct(Math.round((frac / all.length) * 100)))
        if (!id) throw new Error('สร้างผลงานไม่สำเร็จ')
        ids.push(Number(id))
        for (let i = 1; i < all.length; i++) {
          await addImageTo(id, all[i], frac => setUploadPct(Math.round(((i + frac) / all.length) * 100)))
        }
      } else
      for (let i = 0; i < all.length; i++) {
        const name = all.length > 1 ? `${autoName} (${i + 1})` : autoName
        const id = await uploadOne(all[i], name, i === 0 ? thumbnailBase64 : null,
          frac => setUploadPct(Math.round(((i + frac) / all.length) * 100)))
        if (id) ids.push(Number(id))
      }
      if (ids.length && (pickedGalleries.length || bundleToGallery)) {
        try {
          for (const gid of pickedGalleries) await api.post('/content/galleries.php', { action: 'add', gallery_id: gid, content_ids: ids })
          if (bundleToGallery) await api.post('/content/galleries.php', { action: 'create', name: groupName, content_ids: ids })
        } catch (gErr) {
          alert('อัปโหลดแล้ว แต่ใส่แกลเลอรี่ไม่สำเร็จ: ' + gErr.message)
        }
      }
      setSuccess(true); setFile(null); setExtraFiles([]); setPreview(null); setThumbnailBase64(null); setCoverSource(null); setForm({ content_type: '', plant_ids: [], product_ids: [], platforms: [], province: [], tags: [], description: '' })
      setAutoName(''); setWorkName(''); setUploadPct(0); setUploadStep(0); setPickedGalleries([])
      setShowUpload(false); refreshContents()
    } catch (err) {
      alert((ids.length ? (imageSet ? `สร้างผลงาน #${ids[0]} แล้ว แต่ใส่รูปบางรูปไม่สำเร็จ (เพิ่มต่อได้ที่หน้าดูผลงาน) — ` : `อัปโหลดสำเร็จ ${ids.length} จาก ${all.length} ไฟล์ — `) : '') + (err.message || 'อัปโหลดไม่สำเร็จ'))
      if (ids.length) refreshContents()
    }
    setUploading(false)
  }

  const handleDelete = async () => {
    if (!selectedContent) return
    setDeleting(true)
    try {
      await api.del('/content/list.php', { id: selectedContent.id })
      setSelectedContent(null)
      setConfirmDelete(false)
      refreshContents()
    } catch (e) {
      alert(e.message)
    }
    setDeleting(false)
  }

  const handleUpdateName = async () => {
    if (!editNameValue.trim() || !selectedContent) return
    setSavingName(true)
    try {
      await api.put('/content/list.php', { id: selectedContent.id, clip_name: editNameValue })
      setSelectedContent({ ...selectedContent, auto_name: editNameValue })
      setIsEditingName(false)
      refreshContents()
    } catch (e) {
      alert(e.message)
    }
    setSavingName(false)
  }

  return (
    <>
      {isStudio ? (
        <div className="sc-head">
          <div className="sc-head__row">
            <h1 className="sc-title">เนื้อหาของช่อง</h1>
            <button className="yt-pill yt-pill--primary" onClick={() => setShowUpload(true)}>อัปโหลดผลงาน</button>
          </div>
          <div className="sc-tabs" role="tablist">
            {[['ทั้งหมด', 'ทั้งหมด'], ['วิดีโอ', 'วิดีโอ'], ['รูปภาพ', 'รูปภาพ'], ['เอกสาร', 'เอกสาร']].map(([k, l]) => (
              <button key={k} role="tab" className={`sc-tab${view === 'clips' && activeMedia === k ? ' is-on' : ''}`}
                onClick={() => { setView('clips'); setActiveMedia(k) }}>{l}</button>
            ))}
            <button role="tab" className={`sc-tab${view === 'galleries' ? ' is-on' : ''}`} onClick={() => setView('galleries')}>แกลเลอรี่</button>
          </div>
        </div>
      ) : <>
      <div className="yt-channel">
        <div className="yt-channel__info">
          <Avatar name={user?.display_name} src={user?.avatar} size={64} onClick={() => navigate('/studio')} title="เปลี่ยนรูปโปรไฟล์ที่ Studio ของฉัน" />
          <div>
            <h1>{user?.display_name}</h1>
            <p>ผลงานของฉัน · {total} ชิ้น</p>
          </div>
        </div>
        <button className="yt-pill yt-pill--primary" onClick={() => setShowUpload(true)}>อัปโหลดผลงาน</button>
      </div>

      <ChipBar
        chips={[
          { key: 'all', label: 'ทั้งหมด', active: view === 'clips' && activeMedia === 'ทั้งหมด' && activeType === 'ทั้งหมด' },
          { key: 'gallery', label: 'แกลเลอรี่', active: view === 'galleries' },
          ...[['วิดีโอ', 'วิดีโอ'], ['รูปภาพ', 'รูปภาพ'], ['เอกสาร', 'เอกสาร']].map(([k, l]) => ({ key: 'm:' + k, label: l, active: activeMedia === k })),
          { key: 'div', divider: true },
          ...contentTypeFilters.filter(t => t !== 'ทั้งหมด').map(t => ({ key: 't:' + t, label: t, active: activeType === t })),
        ]}
        onChange={key => {
          if (key === 'gallery') { setView(v => v === 'galleries' ? 'clips' : 'galleries'); return }
          setView('clips')
          if (key === 'all') { setActiveMedia('ทั้งหมด'); setActiveType('ทั้งหมด'); return }
          if (key.startsWith('m:')) { const m = key.slice(2); setActiveMedia(p => p === m ? 'ทั้งหมด' : m); return }
          const t = key.slice(2); setActiveType(p => p === t ? 'ทั้งหมด' : t)
        }}
      />
      </>}

      {view === 'galleries' ? <GalleryShelf mine /> : <>
      <div className="yt-toolbar">
        <div className="yt-toolbar__title">{total} รายการ</div>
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
          <button className={`yt-pill${showFilters ? ' yt-pill--on' : ''}`} onClick={() => setShowFilters(v => !v)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="4" y1="6" x2="20" y2="6"/><line x1="7" y1="12" x2="17" y2="12"/><line x1="10" y1="18" x2="14" y2="18"/></svg>
            ตัวกรอง
          </button>
          {hasActiveFilters && <button className="yt-pill yt-pill--danger" onClick={clearFilters}>ล้างทั้งหมด</button>}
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
            options={[
              { value: '', label: 'ทุกพืช' },
              ...plants.map(p => ({ value: p.id, label: p.name }))
            ]}
          />
        )}

        <CustomSelect
          value={activeProduct}
          onChange={setActiveProduct}
          minWidth={150}
          options={[
            { value: '', label: 'ทุกสินค้า' },
            ...products.map(p => ({ value: p.id, label: p.name }))
          ]}
        />

        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', background: 'var(--bg-primary)', padding: '4px 12px', borderRadius: '24px', border: '1px solid var(--border)', height: 36 }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginRight: '4px', fontWeight: 500 }}>AI Score:</span>
          {[1, 2, 3, 4, 5].map(star => (
            <button key={star} onClick={() => toggleScore(star)} style={{ border: 'none', background: 'none', cursor: 'pointer', padding: '0 2px', fontSize: '1.2rem', color: activeScores.includes(star) ? 'var(--star)' : 'var(--star-off)', transition: 'color 0.2s', filter: activeScores.includes(star) ? 'drop-shadow(0 0 2px rgba(251,191,36,0.3))' : 'none' }} title={`${star} ดาว`}>
              ★
            </button>
          ))}
        </div>

        </div>
      )}

      {/* Content Grid */}
      {isLoading ? (
        <div className="yt-grid">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="yt-card">
              <div className="yt-card__thumb yt-skeleton" />
              <div className="yt-card__body"><div style={{ flex: 1 }}>
                <div className="yt-skeleton" style={{ height: 16, width: '85%', marginBottom: 8 }} />
                <div className="yt-skeleton" style={{ height: 12, width: '50%' }} />
              </div></div>
            </div>
          ))}
        </div>
      ) : contents.length === 0 ? (
        <div className="empty-state">
          <h3 className="empty-state__title">ยังไม่มีผลงานของคุณ</h3>
          <p className="empty-state__desc">กดปุ่ม "อัปโหลดผลงาน" ด้านบนเพื่อเริ่มต้น</p>
        </div>
      ) : isStudio ? (
        <div className="sc-table-wrap">
          <table className="data-table sc-table">
            <thead>
              <tr>
                <th>ผลงาน</th>
                <th>สถานะ</th>
                <th>วันที่</th>
                <th style={{ textAlign: 'right' }}>ยอดดู</th>
                <th style={{ textAlign: 'right' }}>ถูกทดสอบ</th>
                <th style={{ textAlign: 'right' }}>คะแนน AI</th>
              </tr>
            </thead>
            <tbody>
              {contents.map(item => (
                <StudioRow key={item.id} item={item} onOpen={() => setSelectedContent(item)} onWatch={() => navigate(`/watch/${item.id}`)} />
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="yt-grid">
          {contents.map(item => (
            <ContentCard key={item.id} content={item} showCreator={false} onClick={() => setSelectedContent(item)} />
          ))}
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

      {/* Content Detail Modal */}
      <Modal isOpen={!!selectedContent} onClose={() => { setSelectedContent(null); setIsEditingName(false) }} 
        title={
          isEditingName ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <input 
                type="text" 
                value={editNameValue} 
                onChange={e => setEditNameValue(e.target.value)} 
                className="form-input" 
                style={{ padding: '4px 8px', width: '300px', fontSize: '1rem', flex: 1 }} 
                autoFocus 
              />
              <button onClick={handleUpdateName} disabled={savingName || !editNameValue.trim()} className="btn btn--primary btn--sm" style={{ padding: '4px 12px' }}>
                {savingName ? 'กำลังบันทึก...' : 'บันทึก'}
              </button>
              <button onClick={() => setIsEditingName(false)} disabled={savingName} className="btn btn--secondary btn--sm" style={{ padding: '4px 12px' }}>ยกเลิก</button>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>{selectedContent ? <><IdChip id={selectedContent.id} /> {selectedContent.auto_name}</> : ''}</span>
              {selectedContent && (selectedContent.creator_id == user.id || user.role === 'admin') && (
                <button 
                  onClick={() => { setIsEditingName(true); setEditNameValue(selectedContent.auto_name) }}
                  className="btn btn--ghost btn--sm"
                  title="แก้ไขชื่อผลงาน"
                  style={{ padding: '2px 8px', fontSize: '0.8rem', color: 'var(--link)' }}
                >แก้ไข</button>
              )}
            </div>
          )
        }
        maxWidth="900px"
        footer={(() => {
          if (!selectedContent) return <button className="btn btn--secondary" onClick={() => setSelectedContent(null)}>ปิด</button>
          // Check if deletable: same day only + no active tests/downloads
          const createdDateStr = (selectedContent.created_at || '').substring(0, 10) // 'YYYY-MM-DD' from DB
          const now = new Date()
          const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
          const isToday = createdDateStr === todayStr
          const hasTests = parseInt(selectedContent.active_tests || 0) > 0
          const hasDownloads = parseInt(selectedContent.download_count || 0) > 0
          const canDelete = isToday && !hasTests && !hasDownloads
          const deleteReason = !isToday ? 'ลบได้เฉพาะวันที่อัปโหลดเท่านั้น' : hasTests ? 'ไม่สามารถลบได้ — กำลังถูกทดสอบ' : hasDownloads ? 'ไม่สามารถลบได้ — มีการดาวน์โหลดแล้ว' : ''
          return <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
            {/* Left: delete zone */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              {canDelete && !confirmDelete && (
                <button onClick={() => setConfirmDelete(true)}
                  style={{ padding: '0.4rem 0.75rem', fontSize: '0.8rem', borderRadius: '6px', border: 'none', background: 'var(--bad)', color: 'var(--on-ink)', cursor: 'pointer' }}
                >ลบ</button>
              )}
              {canDelete && confirmDelete && <>
                <span style={{ fontSize: '0.78rem', color: 'var(--ink-2)' }}>ยืนยันลบ?</span>
                <button onClick={handleDelete} disabled={deleting}
                  style={{ padding: '0.35rem 0.65rem', fontSize: '0.8rem', borderRadius: '6px', border: 'none', background: 'var(--bad)', color: 'var(--on-ink)', cursor: 'pointer' }}
                >{deleting ? '...' : 'ลบเลย'}</button>
                <button onClick={() => setConfirmDelete(false)}
                  style={{ padding: '0.35rem 0.65rem', fontSize: '0.8rem', borderRadius: '6px', border: '1px solid var(--line)', background: 'transparent', color: 'var(--ink-2)', cursor: 'pointer' }}
                >ยกเลิก</button>
              </>}
              {!canDelete && deleteReason && (
                <span style={{ fontSize: '0.7rem', color: 'var(--ink-3)', fontStyle: 'italic' }}>{deleteReason}</span>
              )}
            </div>
            {/* Right: close */}
            <button className="btn btn--secondary" onClick={() => navigate(`/watch/${selectedContent.id}`)}>▶ เปิดหน้าดูเต็ม</button>
            <button className="btn btn--secondary" onClick={() => { setSelectedContent(null); setConfirmDelete(false); setIsEditingName(false) }}>ปิด</button>
          </div>
        })()}
      >
        {selectedContent && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem', alignItems: 'stretch' }}>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ marginBottom: '1rem', borderRadius: '8px', overflow: 'hidden', background: 'var(--ink)', display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '350px' }}>
                {selectedContent.work_type === 'video' ? (
                  selectedContent.storage === 'drive' ? (
                    <video src={`/backend/content/stream.php?id=${selectedContent.view_url}`} controls autoPlay style={{ width: '100%', maxHeight: 350 }} />
                  ) : (
                    <video src={selectedContent.view_url || `/uploads/${selectedContent.file_path}`} controls autoPlay style={{ width: '100%', maxHeight: 350 }} />
                  )
                ) : selectedContent.work_type === 'document' ? (
                  <div style={{ width: '100%', background: 'var(--raised)', borderRadius: '4px', textAlign: 'center' }}>
                    <object
                      data={selectedContent.view_url || `/uploads/${selectedContent.file_path}`}
                      type="application/pdf"
                      style={{ width: '100%', height: 420, border: 'none', borderRadius: '4px' }}
                    >
                      <div style={{ padding: '2rem', textAlign: 'center' }}>
                        <div style={{ fontSize: '3.5rem', marginBottom: '0.75rem' }}></div>
                        <p style={{ color: 'var(--ink-2)', fontSize: '0.9rem', marginBottom: '1rem' }}>ไม่สามารถแสดง PDF ในหน้านี้ได้</p>
                        <a
                          href={selectedContent.view_url || `/uploads/${selectedContent.file_path}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn--primary"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', textDecoration: 'none' }}
                        >เปิดดูเอกสาร</a>
                      </div>
                    </object>
                  </div>
                ) : (
                  <img
                  src={selectedContent.storage === 'drive' ? `/backend/content/stream.php?id=${selectedContent.view_url}` : (selectedContent.view_url || `/uploads/${selectedContent.file_path}`)}
                  alt={selectedContent.auto_name || ''}
                  style={{ width: '100%', maxHeight: 350, objectFit: 'contain' }}
                  onError={(e) => {
                    // Full-size proxy failed -> fall back to the Drive-generated thumbnail
                    if (selectedContent.storage !== 'drive' || e.currentTarget.dataset.fallback) return
                    e.currentTarget.dataset.fallback = '1'
                    e.currentTarget.src = `/backend/content/thumbnail.php?id=${selectedContent.view_url}`
                  }}
                />
                )}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div><span className="text-sm text-secondary">รหัสอ้างอิง (ID)</span><p className="font-bold" style={{ color: 'var(--link)' }}>#{selectedContent.id}</p></div>
                <div><span className="text-sm text-secondary">ประเภทงาน</span><p className="font-bold">{selectedContent.work_type === 'video' ? 'วิดีโอ' : selectedContent.work_type === 'document' ? 'เอกสาร' : 'ภาพ'}</p></div>
                <div><span className="text-sm text-secondary">ประเภทคอนเทนต์</span><p className="font-bold">{selectedContent.content_type}</p></div>
                <div><span className="text-sm text-secondary">ยอดวิว</span><p className="font-bold">{selectedContent.view_count || 0}</p></div>
                <div><span className="text-sm text-secondary">ดาวน์โหลด</span><p className="font-bold">{selectedContent.download_count || 0}</p></div>
                <div><span className="text-sm text-secondary">กำลังทดสอบ</span><p className="font-bold">{selectedContent.active_tests || 0}</p></div>
                <div><span className="text-sm text-secondary">สถานะ</span><p className="font-bold">{selectedContent.status === 'available' ? 'ว่าง' : selectedContent.status === 'testing' ? 'กำลังทดสอบ' : selectedContent.status}</p></div>
                <div style={{ gridColumn: '1 / -1' }}><span className="text-sm text-secondary">{showPlantField ? 'พืช / สินค้า' : 'สินค้า'}</span>
                  <div style={{ marginTop: 4 }}><PlantProductField content={selectedContent}
                    canEdit={selectedContent.creator_id == user.id || user.role === 'admin'}
                    onSaved={v => { setSelectedContent(c => ({ ...c, ...v })); patchContent(selectedContent.id, v) }} /></div>
                </div>
                <div style={{ gridColumn: '1 / -1' }}><span className="text-sm text-secondary">จังหวัด</span>
                  <div style={{ marginTop: 4 }}><ProvinceField content={selectedContent}
                    canEdit={selectedContent.creator_id == user.id || user.role === 'admin'}
                    onSaved={v => { setSelectedContent(c => ({ ...c, province: v })); patchContent(selectedContent.id, { province: v }) }} /></div>
                </div>
                <div style={{ gridColumn: '1 / -1' }}><span className="text-sm text-secondary">Description</span>
                  <div style={{ marginTop: 4 }}><DescriptionField content={selectedContent}
                    canEdit={selectedContent.creator_id == user.id || user.role === 'admin'}
                    onSaved={v => { setSelectedContent(c => ({ ...c, description: v })); patchContent(selectedContent.id, { description: v }) }} /></div>
                </div>
                <div style={{ gridColumn: '1 / -1' }}><span className="text-sm text-secondary">แท็ก</span>
                  <div style={{ marginTop: 4 }}><TagsField content={selectedContent}
                    canEdit={selectedContent.creator_id == user.id || user.role === 'admin'}
                    onSaved={v => { setSelectedContent(c => ({ ...c, tags: v })); patchContent(selectedContent.id, { tags: v }) }} /></div>
                </div>
                <div style={{ gridColumn: '1 / -1' }}><span className="text-sm text-secondary">ช่องทางที่ลงได้</span>
                  <div style={{ marginTop: 4 }}><PlatformField content={selectedContent}
                    canEdit={selectedContent.creator_id == user.id || user.role === 'admin'}
                    onSaved={v => { setSelectedContent(c => ({ ...c, platforms: v })); patchContent(selectedContent.id, { platforms: v }) }} /></div>
                </div>
              </div>
            </div>

            <div style={{ background: 'var(--raised)', padding: '1.25rem', borderRadius: '12px', border: '1px solid var(--line)', display: 'flex', flexDirection: 'column', minHeight: '450px' }}>
              <h4 style={{ margin: '0 0 1rem 0', color: 'var(--ink)', fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                <span style={{ fontSize: '1.2rem' }}></span> ประวัติการทดสอบ
              </h4>
              <div style={{ flex: 1, overflowY: 'auto', minHeight: 0, paddingRight: '4px' }}>
                <ActiveTestersDisplay contentId={selectedContent.id} />
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Upload dialog — YouTube Studio layout: pick a file, then details / cover / review */}
      {showUpload && createPortal(
        <div className="studio-overlay" onClick={() => !uploading && setShowUpload(false)}>
          <div className={`studio${file ? ' studio--details' : ''}`} onClick={e => e.stopPropagation()}>
            <div className="studio__head">
              <h2>{file ? (workName.trim() || file.name) : 'อัปโหลดผลงาน'}</h2>
              <button className="studio__close" onClick={() => !uploading && setShowUpload(false)} disabled={uploading} aria-label="ปิด">✕</button>
            </div>

            {!file ? (
              <div
                className={`studio__drop${dragover ? ' is-over' : ''}`}
                onDragOver={e => { e.preventDefault(); setDragover(true) }}
                onDragLeave={() => setDragover(false)}
                onDrop={e => { handleDrop(e); setUploadStep(0) }}
              >
                <button className="studio__drop-circle" onClick={() => fileInputRef.current?.click()} aria-label="เลือกไฟล์">
                  <svg width="56" height="56" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3l-6 6h4v6h4V9h4z"/><rect x="5" y="18" width="14" height="2"/></svg>
                </button>
                <p className="studio__drop-title">ลากและวางไฟล์เพื่ออัปโหลด</p>
                <p className="studio__drop-sub">รูปภาพหรือ PDF เลือกได้หลายไฟล์ · วิดีโอครั้งละ 1 คลิป · ไฟล์จะไม่เผยแพร่จนกว่าจะกดอัปโหลด</p>
                <button className="studio__pill studio__pill--solid" onClick={() => fileInputRef.current?.click()}>เลือกไฟล์</button>
                <p className="studio__drop-foot">{driveReady ? 'ไฟล์จะถูกเก็บใน Google Drive ของบริษัท' : 'ไฟล์จะถูกเก็บบนเซิร์ฟเวอร์ของระบบ'}</p>
              </div>
            ) : (
              <>
                <div className="studio__steps">
                  {UPLOAD_STEPS.map((label, i) => (
                    <button key={label} className={`studio__step${i === uploadStep ? ' is-current' : ''}${i < uploadStep ? ' is-done' : ''}`}
                      onClick={() => !uploading && (i <= uploadStep || canGoNext) && setUploadStep(i)}>
                      <span className="studio__step-label">{label}</span>
                      <span className="studio__step-dot">{i < uploadStep ? '✓' : ''}</span>
                    </button>
                  ))}
                </div>

                <div className="studio__body">
                  <div className="studio__main">
                    {uploadStep === 0 && (
                      <>
                        <h3 className="studio__h">ข้อมูลหลัก <span className="studio__req">ต้องกรอก</span></h3>
                        <p className="studio__hint studio__hint--top">บอกว่าผลงานนี้คืออะไร ช่องที่มีคำว่า "ต้องระบุ" ต้องกรอกก่อนไปขั้นถัดไป</p>
                        <label className="studio-field">
                          <span className="studio-field__label">ชื่อผลงาน (ต้องระบุ)</span>
                          <textarea rows={2} maxLength={100} value={workName} onChange={e => setWorkName(e.target.value)}
                            placeholder="ตั้งชื่อผลงาน เช่น รีวิวใช้ขวดแรก, พี่สมชาย" autoFocus />
                          <span className="studio-field__count">{workName.length}/100</span>
                        </label>
                        <div className="studio-field studio-field--select">
                          <span className="studio-field__label">ประเภทคอนเทนต์ (ต้องระบุ)</span>
                          <ComboBox
                            options={contentTypeOptions}
                            value={form.content_type}
                            onChange={(id) => setForm(p => ({ ...p, content_type: id || '' }))}
                            notFoundText="ไม่พบประเภทนี้ — ให้ผู้ดูแลเพิ่มที่เมนู จัดการประเภทคอนเทนต์"
                            placeholder="เลือกประเภท..."
                          />
                        </div>
                        <div className="studio__row">
                          {showPlantField && (
                            <div className="studio-field studio-field--select">
                              <span className="studio-field__label">พืชหลัก</span>
                              <MultiPicker
                                options={plants}
                                value={form.plant_ids}
                                onChange={v => setForm(p => ({ ...p, plant_ids: v }))}
                                notFoundText="ไม่พบพืชนี้ — ให้ผู้ดูแลเพิ่มที่เมนู จัดการพืช"
                                placeholder="เลือกพืช..." morePlaceholder="เพิ่มพืชอื่น"
                              />
                            </div>
                          )}
                          <div className="studio-field studio-field--select">
                            <span className="studio-field__label">สินค้า</span>
                            <MultiPicker
                              options={products}
                              value={form.product_ids}
                              onChange={v => setForm(p => ({ ...p, product_ids: v }))}
                              notFoundText="ไม่พบสินค้านี้ — ให้ผู้ดูแลเพิ่มที่เมนู จัดการสินค้า"
                              placeholder="เลือกสินค้า..." morePlaceholder="เพิ่มสินค้าอื่น"
                            />
                          </div>
                        </div>
                      </>
                    )}

                    {uploadStep === 1 && (
                      <>
                        <h3 className="studio__h">ภาพปก</h3>
                        {file.type.startsWith('image') ? (
                          <p className="studio__hint">ผลงานที่เป็นรูปภาพใช้ตัวรูปเองเป็นปก ไม่ต้องตั้งเพิ่ม</p>
                        ) : (
                          <>
                            <p className="studio__hint">
                              {file.type.startsWith('video')
                                ? 'ใช้ภาพปกที่โดดเด่นและดึงดูดความสนใจ — อัปโหลดภาพเอง หรือเลื่อนวิดีโอด้านขวาไปเฟรมที่ต้องการแล้วกด "เลือกจากวิดีโอ"'
                                : 'ใส่ภาพปกให้เอกสาร (ไม่ใส่ก็ได้)'}
                            </p>
                            <div className="cv-tiles">
                              <button type="button" className={`cv-tile${coverSource === 'upload' ? ' is-on' : ''}`} onClick={() => coverInputRef.current?.click()}>
                                {coverSource === 'upload' && thumbnailBase64 && <img src={thumbnailBase64} alt="" />}
                                <span className="cv-tile__inner">
                                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="15" height="14" rx="2" /><circle cx="8" cy="10" r="1.5" /><path d="m18 15-4-4-8 8" /><path d="M20 3v6M17 6h6" /></svg>
                                  {coverSource === 'upload' ? 'เปลี่ยนภาพ' : 'อัปโหลดไฟล์'}
                                </span>
                              </button>
                              {file.type.startsWith('video') && (
                                <button type="button" className={`cv-tile${coverSource === 'frame' ? ' is-on' : ''}`} onClick={captureFrame}>
                                  {coverSource === 'frame' && thumbnailBase64 && <img src={thumbnailBase64} alt="" />}
                                  <span className="cv-tile__inner">
                                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="1.5" /><path d="m21 16-5-5-9 9" /></svg>
                                    เลือกจากวิดีโอ
                                  </span>
                                </button>
                              )}
                            </div>
                          </>
                        )}
                        <input ref={coverInputRef} type="file" accept="image/jpeg,image/png,image/webp" style={{ display: 'none' }}
                          onChange={e => { handleCoverFile(e.target.files[0]); e.target.value = '' }} />
                      </>
                    )}

                    {uploadStep === 2 && (
                      <>
                        <h3 className="studio__h">ช่องทาง & จัดเก็บ <span className="studio__opt">ไม่บังคับ</span></h3>
                        <p className="studio__hint studio__hint--top">ช่วยให้ทีมการตลาดหาผลงานเจอเร็วขึ้น ข้ามได้ แล้วค่อยมาแก้ภายหลังก็ได้</p>
                        <h3 className="studio__h studio__h--sub">Description</h3>
                        <DescriptionInput value={form.description} onChange={v => setForm(f => ({ ...f, description: v }))} />
                        <h3 className="studio__h studio__h--sub">แท็ก</h3>
                        <p className="studio__hint">คำที่คนจะใช้ค้นหาผลงานนี้ เช่น อาการที่พูดถึง (ใบเหลือง) ชนิดพืช (ทุเรียน) หรือรูปแบบคลิป (รีวิว, สัมภาษณ์)</p>
                        <TagInput value={form.tags} onChange={v => setForm(f => ({ ...f, tags: v }))} />
                        <div className="studio-field studio-field--select">
                          <span className="studio-field__label">จังหวัด</span>
                          <ProvincePicker value={form.province} onChange={v => setForm(p => ({ ...p, province: v }))} />
                        </div>
                        <h3 className="studio__h studio__h--sub">ช่องทางที่ลงได้</h3>
                        <p className="studio__hint">ติ๊กช่องทางที่ผลงานนี้นำไปลงได้ ทีมการตลาดจะใช้ดูและกรองผลงานในหน้าผลงานทั้งหมด</p>
                        <PlatformPicker value={form.platforms} onChange={v => setForm(f => ({ ...f, platforms: v }))} />
                        <h3 className="studio__h studio__h--sub">แกลเลอรี่</h3>
                        <p className="studio__hint">ใส่ผลงานลงในแกลเลอรี่อย่างน้อย 1 รายการเพื่อจัดหมวดหมู่ผลงานที่เกี่ยวข้องกัน</p>
                        <div className="gp-wrap">
                          <GalleryPicker
                            galleries={myGalleries}
                            selected={pickedGalleries}
                            onChange={setPickedGalleries}
                            onCreated={g => setMyGalleries(list => [g, ...list])}
                          />
                        </div>
                        {imageSet && (
                          <p className="studio__hint" style={{ marginTop: 12 }}>{extraFiles.length + 1} รูปนี้จะรวมเป็น<b>ผลงานเดียว</b> (เลข ID เดียว) รูปแรกเป็นรูปหลัก</p>
                        )}
                        {kindOf(file) === 'pdf' && extraFiles.length > 0 && (
                          <label className="gp-group">
                            <input type="checkbox" checked={autoGroup} onChange={e => setAutoGroup(e.target.checked)} />
                            <span>รวม {extraFiles.length + 1} {KIND_WORD[kindOf(file)] || 'ไฟล์'}นี้ไว้ในแกลเลอรี่ใหม่ชื่อ “{groupName || 'ชื่อผลงาน'}” ด้วย</span>
                          </label>
                        )}
                      </>
                    )}

                    {uploadStep === REVIEW_STEP && (
                      <>
                        <h3 className="studio__h">ตรวจสอบก่อนอัปโหลด</h3>
                        <div className="studio__review">
                          <div><span>ชื่อที่จะบันทึก</span><b>{autoName || '-'}</b></div>
                          <div><span>ประเภทคอนเทนต์</span><b>{form.content_type || '-'}</b></div>
                          {showPlantField && <div><span>พืชหลัก</span><b>{namesOf(plants, form.plant_ids) || '-'}</b></div>}
                          <div><span>สินค้า</span><b>{namesOf(products, form.product_ids) || '-'}</b></div>
                          <div><span>จังหวัด</span><b>{form.province?.length ? form.province.join(', ') : 'ไม่ระบุ'}</b></div>
                          <div><span>Description</span><b className="desc-text">{form.description?.trim() || 'ไม่ระบุ'}</b></div>
                          <div><span>แท็ก</span><b>{form.tags?.length ? form.tags.map(t => '#' + t).join(' ') : 'ไม่ระบุ'}</b></div>
                          <div><span>ช่องทาง</span><b>{form.platforms?.length ? <PlatformBadges value={form.platforms} withLabel /> : 'ไม่ระบุ'}</b></div>
                          <div><span>ภาพปก</span><b>{file.type.startsWith('image') ? 'ใช้ตัวรูป' : thumbnailBase64 ? (coverSource === 'upload' ? 'ภาพที่อัปโหลด' : 'ภาพจากคลิป') : 'ไม่มี'}</b></div>
                          <div><span>จำนวนไฟล์</span><b>{extraFiles.length + 1}{imageSet ? ' รูป · รวมเป็นผลงานเดียว' : ''}</b></div>
                          <div><span>แกลเลอรี่</span><b>{[...pickedNames, ...(bundleToGallery ? [`${groupName || '-'} (สร้างใหม่)`] : [])].join(', ') || 'ไม่ใส่'}</b></div>
                          <div><span>เก็บไฟล์ที่</span><b>{driveReady ? 'Google Drive' : 'เซิร์ฟเวอร์ของระบบ'}</b></div>
                        </div>
                      </>
                    )}
                  </div>

                  <aside className="studio__side">
                    <div className="studio__preview">
                      <div className="studio__preview-media">
                        {file.type.startsWith('video') ? (
                          <video ref={videoPreviewRef} src={preview} controls onLoadedData={handleVideoLoaded} />
                        ) : preview === 'pdf' ? (
                          thumbnailBase64 ? <img src={thumbnailBase64} alt="" /> : <div className="studio__preview-pdf"><span>PDF</span></div>
                        ) : (
                          <img src={preview} alt="" />
                        )}
                      </div>
                      <div className="studio__preview-info">
                        <span>ชื่อไฟล์</span>
                        <b title={file.name}>{file.name}</b>
                        <span>ขนาด</span>
                        <b>{file.size < 1048576 ? `${Math.max(1, Math.round(file.size / 1024))} KB` : `${(file.size / 1048576).toFixed(1)} MB`} · {file.type.startsWith('video') ? 'วิดีโอ' : file.type.startsWith('image') ? 'รูปภาพ' : 'PDF'}</b>
                        {kindOf(file) !== 'video' && (
                          <>
                            <span>ไฟล์ที่จะอัปโหลด · {extraFiles.length + 1} {KIND_WORD[kindOf(file)]}</span>
                            <div className="studio__files">
                              {[file, ...extraFiles].map((f, i) => (
                                <div key={`${f.name}-${f.size}-${i}`} className={`studio__file${i === 0 ? ' is-main' : ''}`} title={f.name}>
                                  <FileThumb file={f} />
                                  {i === 0 && <span className="studio__file-tag">หลัก</span>}
                                  {!uploading && (
                                    <button type="button" className="studio__file-x" onClick={() => removeFile(i)} aria-label={`เอา ${f.name} ออก`}>✕</button>
                                  )}
                                </div>
                              ))}
                              {!uploading && extraFiles.length + 1 < MAX_FILES && (
                                <button type="button" className="studio__file studio__file--add" onClick={() => addInputRef.current?.click()}
                                  aria-label={`เพิ่ม${KIND_WORD[kindOf(file)]}`} title={`เพิ่ม${KIND_WORD[kindOf(file)]}`}>
                                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
                                </button>
                              )}
                            </div>
                          </>
                        )}
                        <button type="button" className="studio__link" disabled={uploading} onClick={cancelFiles}>
                          ยกเลิก
                        </button>
                      </div>
                    </div>
                  </aside>
                </div>

                <div className="studio__foot">
                  <div className="studio__status">
                    {uploading ? (
                      <>
                        <span>กำลังอัปโหลด {uploadPct > 0 ? `${uploadPct}%` : '...'}</span>
                        <div className="studio__progress"><div style={{ width: `${Math.max(uploadPct, 3)}%` }} /></div>
                      </>
                    ) : !canGoNext ? (
                      <span className="studio__status-warn">กรอกชื่อผลงานและเลือกประเภทคอนเทนต์ก่อน</span>
                    ) : (
                      <span>✓ พร้อมอัปโหลด</span>
                    )}
                  </div>
                  {/* Fixed slots: back · skip · next/upload never move, whichever step is shown */}
                  <div className="studio__actions">
                    <button className={`studio__pill studio__slot${uploadStep > 0 ? '' : ' is-hidden'}`} onClick={() => setUploadStep(s => s - 1)} disabled={uploading || uploadStep === 0} tabIndex={uploadStep > 0 ? 0 : -1}>ย้อนกลับ</button>
                    <button className={`studio__pill studio__slot${uploadStep > 0 && uploadStep < REVIEW_STEP ? '' : ' is-hidden'}`}
                      onClick={() => setUploadStep(s => s + 1)} disabled={uploading || uploadStep === 0 || uploadStep === REVIEW_STEP} tabIndex={uploadStep > 0 && uploadStep < REVIEW_STEP ? 0 : -1}>ข้าม</button>
                    {uploadStep < REVIEW_STEP ? (
                      <button className="studio__pill studio__pill--solid studio__slot studio__slot--main" onClick={() => setUploadStep(s => s + 1)} disabled={!canGoNext}>ถัดไป</button>
                    ) : (
                      <button className="studio__pill studio__pill--solid studio__slot studio__slot--main" onClick={handleSubmit} disabled={!canGoNext || uploading}>
                        {uploading ? 'กำลังอัปโหลด...' : 'อัปโหลด'}
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}
            <input ref={fileInputRef} type="file" multiple accept="image/*,video/*,.pdf,application/pdf" style={{ display: 'none' }}
              onChange={e => { handleFile(e.target.files); setUploadStep(0); e.target.value = '' }} />
            <input ref={addInputRef} type="file" multiple style={{ display: 'none' }}
              accept={kindOf(file) === 'pdf' ? '.pdf,application/pdf' : 'image/*'}
              onChange={e => { handleFile(e.target.files, true); e.target.value = '' }} />
          </div>
        </div>,
        document.body
      )}

      {/* Hidden canvas for frame capture */}
      <canvas ref={canvasRef} style={{ display: 'none' }} />
    </>
  )
}

function FileThumb({ file }) {
  const isImage = file.type.startsWith('image')
  const [url, setUrl] = useState(null)
  useEffect(() => {
    if (!isImage) return
    const u = URL.createObjectURL(file)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [file, isImage])
  if (!isImage) return <span className="studio__file-pdf"><b>PDF</b><small>{file.name.replace(/\.pdf$/i, '')}</small></span>
  return url ? <img src={url} alt="" /> : null
}

const STATUS_TEXT = { available: 'ว่าง', testing: 'กำลังทดสอบ', completed: 'ทดสอบเสร็จ' }

/** One row of the Studio content table — thumbnail, title, details; actions appear on hover like YouTube Studio. */
function StudioRow({ item, onOpen, onWatch }) {
  const [err, setErr] = useState(false)
  const thumb = item.thumbnail_url || (item.work_type === 'image' ? item.view_url : null)
  const sub = [item.content_type, item.product_name, item.plant_name].filter(Boolean).join(' · ')
  return (
    <tr className="yt-row sc-row" onClick={onOpen}>
      <td>
        <div className="sc-item">
          <div className="sc-item__thumb">
            {thumb && !err ? <img src={thumb} alt="" loading="lazy" onError={() => setErr(true)} /> : <span>{item.work_type === 'video' ? 'วิดีโอ' : item.work_type === 'image' ? 'ภาพ' : 'ไฟล์'}</span>}
          </div>
          <div className="sc-item__text">
            <div className="sc-item__title"><IdChip id={item.id} /> {item.auto_name}</div>
            <div className="sc-item__sub">{sub || 'ไม่มีรายละเอียด'}</div>
            <div className="yt-row__actions sc-item__actions" onClick={e => e.stopPropagation()}>
              <button className="btn btn--secondary btn--sm" onClick={onOpen}>รายละเอียด</button>
              <button className="btn btn--secondary btn--sm" onClick={onWatch}>เปิดดู</button>
            </div>
          </div>
        </div>
      </td>
      <td><span className={`yt-tag ${item.status === 'testing' ? 'yt-tag--warn' : item.status === 'available' ? 'yt-tag--on' : ''}`}>{STATUS_TEXT[item.status] || item.status}</span></td>
      <td style={{ whiteSpace: 'nowrap' }}>
        {new Date(item.created_at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })}
        <div className="sc-item__sub">อัปโหลด{timeAgo(item.created_at)}</div>
      </td>
      <td style={{ textAlign: 'right' }}>{compactNumber(item.view_count || 0)}</td>
      <td style={{ textAlign: 'right' }}>{item.download_count || 0}{Number(item.active_tests) > 0 && <div className="sc-item__sub">กำลังทดสอบ {item.active_tests}</div>}</td>
      <td style={{ textAlign: 'right' }}>{Number(item.ai_score) > 0 ? `${Number(item.ai_score)}/5` : '–'}</td>
    </tr>
  )
}
