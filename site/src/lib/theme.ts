export const THEME_KEY = 'cwk-theme'

export type ThemeId = 'day' | 'evening'

export function parseThemeParam(search: string): ThemeId | null {
  const v = new URLSearchParams(search).get('theme')
  if (v === 'evening') return 'evening'
  if (v === 'day') return 'day'
  return null
}

export function readStoredTheme(): ThemeId {
  try {
    const raw = localStorage.getItem(THEME_KEY)
    return raw === 'evening' ? 'evening' : 'day'
  } catch {
    return 'day'
  }
}

export function applyTheme(theme: ThemeId) {
  const root = document.documentElement
  if (theme === 'evening') root.setAttribute('data-theme', 'evening')
  else root.removeAttribute('data-theme')
}

export function storeTheme(theme: ThemeId) {
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    /* device storage unavailable */
  }
}

export function bootTheme() {
  const fromUrl = parseThemeParam(window.location.search)
  const theme = fromUrl ?? readStoredTheme()
  applyTheme(theme)
  if (fromUrl) storeTheme(fromUrl)
}

export function toggleTheme(): ThemeId {
  const next: ThemeId =
    document.documentElement.getAttribute('data-theme') === 'evening' ? 'day' : 'evening'
  applyTheme(next)
  storeTheme(next)
  return next
}