// Light / dark theme. The preference is 'system' | 'light' | 'dark', stored in localStorage.
// Nothing stored = light, so nobody's screen changes until they pick a theme.
// index.html applies it before first paint (no white flash); this module keeps it in sync afterwards.
const KEY = 'theme'
const media = typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null

export function getThemePref() {
  const v = localStorage.getItem(KEY)
  return v === 'dark' || v === 'system' ? v : 'light'
}

function resolve(pref) {
  return pref === 'system' ? (media?.matches ? 'dark' : 'light') : pref
}

export function applyTheme(pref = getThemePref()) {
  document.documentElement.dataset.theme = resolve(pref)
}

export function setThemePref(pref) {
  localStorage.setItem(KEY, pref)
  applyTheme(pref)
  window.dispatchEvent(new Event('themechange'))
}

// Follow the OS while the preference is "system"
media?.addEventListener?.('change', () => { if (getThemePref() === 'system') applyTheme('system') })
