// Light, dark or the device's own setting. Kept in this browser only.
const KEY = 'legal-world-theme'
const device = () => window.matchMedia('(prefers-color-scheme: light)')

export const THEMES = [['light', 'Light'], ['dark', 'Dark'], ['system', 'System']]

/** The saved choice; dark until the user picks one. */
export function getTheme() {
  const saved = window.localStorage.getItem(KEY)
  return THEMES.some(([key]) => key === saved) ? saved : 'dark'
}

function apply() {
  const theme = getTheme()
  document.documentElement.dataset.theme = theme === 'system' ? (device().matches ? 'light' : 'dark') : theme
}

export function setTheme(theme) {
  window.localStorage.setItem(KEY, theme)
  apply()
}

export function startTheme() {
  apply()
  device().addEventListener('change', apply)
}
