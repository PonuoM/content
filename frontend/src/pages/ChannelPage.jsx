import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useApi } from '../hooks/useApi'
import { useAuth } from '../contexts/AuthContext'
import { useCompany } from '../contexts/CompanyContext'
import ContentCard from '../components/content/ContentCard'
import GalleryCard from '../components/content/GalleryCard'
import { Avatar, compactNumber, useLoadMoreSentinel, appendUnique } from '../lib/yt'

const ROLE_LABEL = { admin: 'Admin', creator: 'กราฟฟิค', tester: 'การตลาด' }
const TABS = [['home', 'หน้าแรก'], ['clips', 'ผลงาน'], ['galleries', 'แกลเลอรี่']]
const SORTS = [['recent', 'ล่าสุด'], ['views', 'ยอดนิยม'], ['oldest', 'เก่าที่สุด']]
const MEDIA = [['', 'ทั้งหมด'], ['video', 'วิดีโอ'], ['image', 'รูปภาพ'], ['document', 'เอกสาร']]
const PAGE = 24

const joinedText = d => d ? `เข้าร่วมเมื่อ ${new Date(String(d).replace(' ', 'T')).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''

function Shelf({ title, items, onMore, navigate }) {
  if (!items?.length) return null
  return (
    <section className="ch-shelf">
      <div className="ch-shelf__head">
        <h2>{title}</h2>
        {onMore && <button className="yt-pill" onClick={onMore}>ดูทั้งหมด</button>}
      </div>
      <div className="yt-grid ch-shelf__row">
        {items.map(item => <ContentCard key={item.id} content={item} showCreator={false} onClick={() => navigate(`/watch/${item.id}`)} />)}
      </div>
    </section>
  )
}

/** A creator's channel — reached by clicking any avatar or creator name, like YouTube. */
export default function ChannelPage() {
  const { id } = useParams()
  const api = useApi()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { loading: companyLoading } = useCompany()
  const [params, setParams] = useSearchParams()
  const tab = TABS.some(([k]) => k === params.get('tab')) ? params.get('tab') : 'home'
  const setTab = k => setParams(k === 'home' ? {} : { tab: k }, { replace: true })

  const [ch, setCh] = useState(null)
  const [missing, setMissing] = useState(false)
  const [popular, setPopular] = useState(null)
  const [latest, setLatest] = useState(null)
  const [sort, setSort] = useState('recent')
  const [media, setMedia] = useState('')
  const [clips, setClips] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loadingClips, setLoadingClips] = useState(false)
  const [galleries, setGalleries] = useState(null)

  const isMe = String(user?.id) === String(id)
  const sentinelRef = useLoadMoreSentinel(() => setPage(p => p + 1), tab === 'clips' && !loadingClips && clips.length > 0 && clips.length < total && page < 10)

  // Header + home shelves
  useEffect(() => {
    if (companyLoading) return
    setCh(null); setMissing(false); setPopular(null); setLatest(null); setGalleries(null)
    api.get(`/content/channel.php?id=${id}`).then(d => setCh(d.data)).catch(() => setMissing(true))
    api.get(`/content/list.php?creator_id=${id}&sort=views&limit=8`).then(d => setPopular(d.data?.items || [])).catch(() => setPopular([]))
    api.get(`/content/list.php?creator_id=${id}&sort=recent&limit=8`).then(d => setLatest(d.data?.items || [])).catch(() => setLatest([]))
    api.get(`/content/galleries.php?owner_id=${id}`).then(d => setGalleries(d.data || [])).catch(() => setGalleries([]))
  }, [id, companyLoading])

  // "ผลงาน" tab grid
  useEffect(() => {
    if (companyLoading || tab !== 'clips') return
    let alive = true
    setLoadingClips(true)
    const q = new URLSearchParams({ creator_id: id, sort, limit: PAGE, page })
    if (media) q.set('work_type', media)
    api.get(`/content/list.php?${q}`).then(d => {
      if (!alive) return
      const items = d.data?.items || []
      setClips(prev => page === 1 ? items : appendUnique(prev, items))
      setTotal(d.data?.total || 0)
    }).catch(() => {}).finally(() => alive && setLoadingClips(false))
    return () => { alive = false }
  }, [id, tab, sort, media, page, companyLoading])

  useEffect(() => { setPage(1); setClips([]) }, [id, sort, media])

  if (missing) {
    return (
      <div className="empty-state" style={{ marginTop: 80 }}>
        <h3 className="empty-state__title">ไม่พบช่องนี้</h3>
        <button className="yt-pill" onClick={() => navigate('/all-clips')}>กลับไปผลงานทั้งหมด</button>
      </div>
    )
  }

  return (
    <div className="ch">
      <header className="ch-head">
        {ch ? <Avatar name={ch.display_name} src={ch.avatar} size={160} /> : <div className="ch-head__ph yt-skeleton" />}
        <div className="ch-head__text">
          <h1 className="ch-head__name">{ch?.display_name || '\u00a0'}</h1>
          {ch && (
            <>
              <div className="ch-head__line">
                <b>@{ch.username}</b>
                <span>·</span><span>ผลงาน {ch.uploads.toLocaleString('th-TH')} ชิ้น</span>
                <span>·</span><span>ยอดเข้าชม {compactNumber(ch.views)} ครั้ง</span>
              </div>
              <div className="ch-head__line ch-head__line--sub">
                <span>{ROLE_LABEL[ch.role] || ch.role}{ch.company_name ? ` · ${ch.company_name}` : ''}</span>
                <span>·</span><span>{joinedText(ch.joined_at)}</span>
                {!ch.is_active && <><span>·</span><span className="ch-head__off">ปิดใช้งานแล้ว</span></>}
              </div>
              <div className="ch-head__line ch-head__line--sub">
                <span>วิดีโอ {ch.videos}</span><span>·</span><span>รูปภาพ {ch.images}</span>
                {ch.documents > 0 && <><span>·</span><span>เอกสาร {ch.documents}</span></>}
                <span>·</span><span>แกลเลอรี่ {ch.galleries}</span>
              </div>
              {isMe && (
                <div className="ch-head__btns">
                  <button className="yt-pill" onClick={() => navigate('/studio')}>Studio ของฉัน</button>
                  <button className="yt-pill" onClick={() => navigate('/studio/content')}>จัดการผลงาน</button>
                </div>
              )}
            </>
          )}
        </div>
      </header>

      <nav className="ch-tabs" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={`ch-tab${tab === k ? ' is-on' : ''}`} onClick={() => setTab(k)}>{label}</button>
        ))}
      </nav>

      {tab === 'home' && (
        <div className="ch-body">
          {popular === null || latest === null ? (
            <div className="yt-grid">{[...Array(4)].map((_, i) => <div key={i} className="yt-card"><div className="yt-card__thumb yt-skeleton" /></div>)}</div>
          ) : !latest.length ? (
            <div className="empty-state"><h3 className="empty-state__title">ช่องนี้ยังไม่มีผลงาน</h3></div>
          ) : (
            <>
              <Shelf title="ล่าสุด" items={latest.slice(0, 4)} onMore={() => { setSort('recent'); setTab('clips') }} navigate={navigate} />
              <Shelf title="ยอดนิยม" items={popular.filter(p => Number(p.view_count) > 0).slice(0, 4)} onMore={() => { setSort('views'); setTab('clips') }} navigate={navigate} />
              {galleries?.length > 0 && (
                <section className="ch-shelf">
                  <div className="ch-shelf__head">
                    <h2>แกลเลอรี่</h2>
                    <button className="yt-pill" onClick={() => setTab('galleries')}>ดูทั้งหมด</button>
                  </div>
                  <div className="yt-grid">{galleries.slice(0, 4).map(g => <GalleryCard key={g.id} gallery={g} onClick={() => navigate(`/gallery/${g.id}`)} />)}</div>
                </section>
              )}
            </>
          )}
        </div>
      )}

      {tab === 'clips' && (
        <div className="ch-body">
          <div className="ch-filters">
            <div className="yt-chiprow">
              {SORTS.map(([k, label]) => <button key={k} className={`yt-chip${sort === k ? ' active' : ''}`} onClick={() => setSort(k)}>{label}</button>)}
            </div>
            <div className="yt-chiprow">
              {MEDIA.map(([k, label]) => <button key={k || 'all'} className={`yt-chip${media === k ? ' active' : ''}`} onClick={() => setMedia(k)}>{label}</button>)}
            </div>
          </div>
          {clips.length === 0 && !loadingClips ? (
            <div className="empty-state"><h3 className="empty-state__title">ไม่มีผลงานในหมวดนี้</h3></div>
          ) : (
            <div className="yt-grid">
              {clips.map(item => <ContentCard key={item.id} content={item} showCreator={false} onClick={() => navigate(`/watch/${item.id}`)} />)}
              {loadingClips && [...Array(4)].map((_, i) => <div key={`s${i}`} className="yt-card"><div className="yt-card__thumb yt-skeleton" /></div>)}
            </div>
          )}
          {clips.length > 0 && (
            <div className="feed-end">
              <div ref={sentinelRef} className="feed-end__sentinel" />
              {clips.length < total && !loadingClips && page >= 10 && (
                <button className="yt-pill" onClick={() => setPage(p => p + 1)}>แสดงเพิ่ม ({(total - clips.length).toLocaleString('th-TH')})</button>
              )}
              {clips.length >= total && <span className="feed-end__done">แสดงครบ {total.toLocaleString('th-TH')} ชิ้นแล้ว</span>}
            </div>
          )}
        </div>
      )}

      {tab === 'galleries' && (
        <div className="ch-body">
          {galleries === null ? null : galleries.length === 0 ? (
            <div className="empty-state"><h3 className="empty-state__title">ยังไม่มีแกลเลอรี่</h3></div>
          ) : (
            <div className="yt-grid">{galleries.map(g => <GalleryCard key={g.id} gallery={g} onClick={() => navigate(`/gallery/${g.id}`)} />)}</div>
          )}
        </div>
      )}
    </div>
  )
}
