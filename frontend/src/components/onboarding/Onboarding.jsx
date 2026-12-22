import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import Welcome from './Welcome'
import Tour from './Tour'
import { TOUR_STEPS } from './tourSteps'

export const START_TOUR_EVENT = 'ct:start-tour'

// Remembered per user on this browser once the welcome is finished, so
// removing a profile picture later does not bring the whole welcome back.
const doneKey = id => `ct_welcome_done_${id}`
export const welcomeDone = id => !!id && localStorage.getItem(doneKey(id)) === '1'
const markWelcomeDone = id => id && localStorage.setItem(doneKey(id), '1')

/**
 * full     — first time: greeting → picture → password → tour offer
 * password — already welcomed, but the password failed the rules at sign-in
 * null     — nothing to show
 * `?welcome=1` forces the full welcome (for previewing it).
 */
function welcomeMode(user) {
  if (!user) return null
  if (new URLSearchParams(window.location.search).get('welcome') === '1') return 'full'
  const done = welcomeDone(user.id)
  if (!done && (!user.avatar || user.password_weak === true)) return 'full'
  if (user.password_weak === true) return 'password'
  return null
}

/**
 * Shows the welcome to anyone without a profile picture or with a password
 * that failed the rules at sign-in, then (optionally) the spotlight tour.
 * The tour can be replayed from the account menu.
 */
export default function Onboarding() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [welcome, setWelcome] = useState(() => welcomeMode(user))
  const [tour, setTour] = useState('off') // off | pending | on

  const startTour = useCallback(() => {
    if (location.pathname !== '/all-clips') navigate('/all-clips')
    setTour('pending')
  }, [location.pathname, navigate])

  // Wait until the all-clips page has drawn its cards before lighting anything up
  useEffect(() => {
    if (tour !== 'pending' || location.pathname !== '/all-clips') return
    let tries = 0
    const t = setInterval(() => {
      tries++
      if (document.querySelector('[data-tour="feed"]') || tries > 30) { clearInterval(t); setTour('on') }
    }, 150)
    return () => clearInterval(t)
  }, [tour, location.pathname])

  useEffect(() => {
    const h = () => startTour()
    window.addEventListener(START_TOUR_EVENT, h)
    return () => window.removeEventListener(START_TOUR_EVENT, h)
  }, [startTour])

  const finishWelcome = withTour => {
    markWelcomeDone(user?.id)
    setWelcome(null)
    if (withTour) startTour()
  }

  return (
    <>
      {welcome && <Welcome mode={welcome} onFinish={finishWelcome} />}
      {tour === 'on' && <Tour steps={TOUR_STEPS} onClose={() => setTour('off')} />}
    </>
  )
}
