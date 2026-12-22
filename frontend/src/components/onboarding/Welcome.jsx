import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../../contexts/AuthContext'
import { useApi } from '../../hooks/useApi'
import { Avatar } from '../../lib/yt'
import { PresetAvatar, PRESETS, PRESET_COUNT, presetToJpeg } from '../../lib/presetAvatars'
import { toSquareJpeg } from '../ui/AvatarEditor'
import PasswordFields, { emptyPasswords, passwordsReady } from './PasswordFields'

// Handwriting face for the greeting, loaded only when the welcome opens
function useGreetingFont() {
  useEffect(() => {
    if (document.getElementById('wl-font')) return
    const link = document.createElement('link')
    link.id = 'wl-font'
    link.rel = 'stylesheet'
    link.href = 'https://fonts.googleapis.com/css2?family=Charmonman:wght@700&display=swap'
    document.head.appendChild(link)
  }, [])
}

const GREETINGS = [
  { text: 'สวัสดี', lang: 'th' },
]
const GREETING_MS = 2900

/** "สวัสดี", written out stroke by stroke like the Mac's welcome. */
function Hello({ onDone }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    const t = setTimeout(() => (i < GREETINGS.length - 1 ? setI(i + 1) : onDone()), GREETING_MS)
    return () => clearTimeout(t)
  }, [i, onDone])
  const g = GREETINGS[i]
  return (
    <button type="button" className="wl-hello" onClick={onDone} aria-label="ข้ามคำทักทาย">
      <svg key={i} className="wl-hello__svg" viewBox="0 0 1000 320" role="img" aria-label={g.text}>
        <text x="500" y={g.lang === 'th' ? 215 : 205} textAnchor="middle" lang={g.lang} className="wl-hello__text">{g.text}</text>
      </svg>
    </button>
  )
}

const STEPS = ['รูปโปรไฟล์', 'รหัสผ่าน', 'เริ่มใช้งาน']

function Progress({ at }) {
  return (
    <ol className="wl-progress" aria-label="ขั้นตอน">
      {STEPS.map((s, i) => (
        <li key={s} className={i < at ? 'done' : i === at ? 'now' : ''}>
          <span className="wl-progress__dot">{i < at ? '✓' : i + 1}</span>{s}
        </li>
      ))}
    </ol>
  )
}

/**
 * First-run welcome: greeting → profile picture → new password → offer the tour.
 * Opens for anyone without a profile picture, or whose password broke the rules at sign-in.
 */
export default function Welcome({ mode = 'full', onFinish }) {
  useGreetingFont()
  const { user, updateUser } = useAuth()
  const api = useApi()
  // Already welcomed before and only the password needs fixing: go straight there
  const [stage, setStage] = useState(mode === 'password' ? 'password' : 'hello')
  const firstName = (user?.display_name || user?.username || '').split(' ')[0]

  // ---- profile picture
  const [pick, setPick] = useState(user?.avatar ? { kind: 'current' } : null)
  const [busy, setBusy] = useState(false)
  const fileRef = useRef(null)

  const onUpload = async file => {
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return toast.error('รองรับเฉพาะ JPG, PNG หรือ WebP')
    try { setPick({ kind: 'upload', data: await toSquareJpeg(file) }) }
    catch (e) { toast.error(e.message || 'เปิดรูปไม่ได้') }
  }

  const saveAvatar = async () => {
    if (!pick) return
    if (pick.kind === 'current') return setStage('password')
    setBusy(true)
    try {
      const image_base64 = pick.kind === 'upload' ? pick.data : await presetToJpeg(pick.index)
      const res = await api.post('/auth/avatar.php', { image_base64 })
      updateUser({ avatar: res.data.avatar })
      setPick({ kind: 'current' })
      setStage('password')
    } catch (e) { toast.error(e.message || 'บันทึกรูปไม่สำเร็จ') }
    setBusy(false)
  }

  // ---- password (skippable only when sign-in already checked it and it passed)
  const [pw, setPw] = useState(emptyPasswords)
  const mustChange = user?.password_weak !== false
  const savePassword = async () => {
    setBusy(true)
    try {
      await api.put('/auth/password.php', { current_password: pw.current, new_password: pw.next })
      updateUser({ password_weak: false })
      setPw(emptyPasswords())
      if (mode === 'password') { toast.success('ตั้งรหัสผ่านใหม่แล้ว'); onFinish(false) }
      else setStage('ready')
    } catch (e) { toast.error(e.message || 'เปลี่ยนรหัสผ่านไม่สำเร็จ') }
    setBusy(false)
  }

  // Lock the page behind
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [])

  const preview = pick?.kind === 'preset' ? <PresetAvatar index={pick.index} size={132} />
    : pick?.kind === 'upload' ? <img src={pick.data} alt="" />
    : <Avatar name={user?.display_name} src={user?.avatar} size={132} />

  return createPortal(
    <div className={`wl wl--${stage}`} role="dialog" aria-modal="true" aria-label="ยินดีต้อนรับ">

      {stage === 'hello' && <Hello onDone={() => setStage('intro')} />}

      {stage === 'intro' && (
        <section className="wl-intro">
          <p className="wl-eyebrow">Content Tracker โฉมใหม่</p>
          <h1 className="wl-title">ยินดีต้อนรับ{firstName ? `, ${firstName}` : ''}</h1>
          <p className="wl-lead">ค้นหา ดู และส่งต่อผลงานได้ง่ายขึ้น ในหน้าตาที่คุ้นเคยแบบ YouTube<br />ขอเวลา 1 นาที ตั้งค่าบัญชีของคุณก่อนเริ่มใช้งาน</p>
          <ul className="wl-features">
            <li><b>หน้าตาแบบ YouTube</b><span>การ์ดผลงาน หน้าดูคลิป และช่องของแต่ละคน</span></li>
            <li><b>Studio ของฉัน</b><span>ดูงานของตัวเอง ผลทดสอบ และข้อมูลเชิงลึก</span></li>
            <li><b>แกลเลอรี่</b><span>จัดผลงานเป็นชุด ดาวน์โหลดทั้งชุดในคลิกเดียว</span></li>
            <li><b>ช่องทาง · จังหวัด</b><span>ติ๊กว่างานลงช่องทางไหนได้ และกรองหาได้ทันที</span></li>
          </ul>
          <button className="wl-btn wl-btn--primary" onClick={() => setStage('avatar')} autoFocus>เริ่มต้นใช้งาน</button>
        </section>
      )}

      {stage === 'avatar' && (
        <section className="wl-card">
          <Progress at={0} />
          <h2 className="wl-card__title">เลือกรูปโปรไฟล์ของคุณ</h2>
          <p className="wl-card__lead">รูปนี้จะแสดงบนผลงานทุกชิ้นของคุณ เลือกน้องสัตว์ด้านล่าง หรืออัปโหลดรูปตัวเอง · เปลี่ยนภายหลังได้ที่ Studio ของฉัน</p>
          <div className="wl-avatar">
            <div className="wl-avatar__preview">{preview}</div>
            <div className="wl-avatar__grid" role="radiogroup" aria-label="รูปสัตว์">
              {Array.from({ length: PRESET_COUNT }, (_, i) => (
                <button key={i} type="button" role="radio" aria-checked={pick?.kind === 'preset' && pick.index === i}
                  className={`wl-avatar__opt${pick?.kind === 'preset' && pick.index === i ? ' is-on' : ''}`}
                  onClick={() => setPick({ kind: 'preset', index: i })} aria-label={PRESETS[i].label} title={PRESETS[i].label}>
                  <PresetAvatar index={i} size={64} />
                </button>
              ))}
              <button type="button" className={`wl-avatar__opt wl-avatar__upload${pick?.kind === 'upload' ? ' is-on' : ''}`} onClick={() => fileRef.current?.click()}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                <span>อัปโหลด</span>
              </button>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e => { onUpload(e.target.files[0]); e.target.value = '' }} />
            </div>
          </div>
          <div className="wl-card__foot">
            <span className="wl-hint">{pick ? '' : 'เลือก 1 รูปเพื่อไปต่อ'}</span>
            <button className="wl-btn wl-btn--primary" disabled={!pick || busy} onClick={saveAvatar}>{busy ? 'กำลังบันทึก...' : 'ถัดไป'}</button>
          </div>
        </section>
      )}

      {stage === 'password' && (
        <section className="wl-card wl-card--narrow">
          {mode === 'full' && <Progress at={1} />}
          <h2 className="wl-card__title">ตั้งรหัสผ่านใหม่</h2>
          <p className="wl-card__lead">
            {mustChange ? 'ระบบมีกฎรหัสผ่านใหม่ที่ปลอดภัยขึ้น กรุณาตั้งรหัสใหม่ก่อนเริ่มใช้งาน' : 'รหัสผ่านของคุณผ่านกฎแล้ว จะเปลี่ยนใหม่หรือข้ามก็ได้'}
            {' '}<b>อย่าใช้รหัสเดียวกับระบบอื่น</b> เช่น ERP หรืออีเมล
          </p>
          <PasswordFields value={pw} onChange={setPw} username={user?.username} autoFocus />
          <div className="wl-card__foot">
            {mode === 'full' && <button className="wl-btn wl-btn--ghost" onClick={() => setStage('avatar')}>ย้อนกลับ</button>}
            <span style={{ flex: 1 }} />
            {!mustChange && <button className="wl-btn wl-btn--ghost" onClick={() => setStage('ready')}>ข้าม</button>}
            <button className="wl-btn wl-btn--primary" disabled={!passwordsReady(pw, user?.username) || busy} onClick={savePassword}>{busy ? 'กำลังบันทึก...' : 'บันทึกรหัสผ่าน'}</button>
          </div>
        </section>
      )}

      {stage === 'ready' && (
        <section className="wl-intro wl-ready">
          <div className="wl-ready__avatar"><Avatar name={user?.display_name} src={user?.avatar} size={112} /></div>
          <h1 className="wl-title">พร้อมแล้ว{firstName ? `, ${firstName}` : ''}</h1>
          <p className="wl-lead">อยากดูทัวร์สั้นๆ ไหม? เราจะพาไปดูทีละจุดว่าแต่ละส่วนใช้ยังไง<br />ไม่ต้องคลิกอะไรจริง ดูรูปตัวอย่างประกอบได้เลย</p>
          <div className="wl-ready__actions">
            <button className="wl-btn wl-btn--primary" onClick={() => onFinish(true)} autoFocus>ดูทัวร์แนะนำ · 6 ขั้นตอน</button>
            <button className="wl-btn wl-btn--ghost" onClick={() => onFinish(false)}>ข้าม เริ่มใช้งานเลย</button>
          </div>
        </section>
      )}
    </div>,
    document.body,
  )
}
