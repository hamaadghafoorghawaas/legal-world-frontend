const STORAGE_KEY = 'legal-world-analytics-settings'
const SETTINGS_EVENT = 'legal-world-analytics-settings-updated'

const defaultSettings = {
  ga4MeasurementId: import.meta.env.VITE_GA4_MEASUREMENT_ID || '',
  googleSearchConsoleId: import.meta.env.VITE_GSC_VERIFICATION || '',
  clarityProjectId: import.meta.env.VITE_CLARITY_PROJECT_ID || '',
  conversionsEnabled: true,
}

let activeGa4Id = ''
let activeClarityId = ''

function canUseDom() {
  return typeof window !== 'undefined' && typeof document !== 'undefined'
}

function normalizeSettings(settings = {}) {
  return {
    ga4MeasurementId: String(settings.ga4MeasurementId || '').trim(),
    googleSearchConsoleId: String(settings.googleSearchConsoleId || '').trim(),
    clarityProjectId: String(settings.clarityProjectId || '').trim(),
    conversionsEnabled: settings.conversionsEnabled !== false,
  }
}

export function getAnalyticsSettings() {
  if (!canUseDom()) return defaultSettings

  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '{}')
    return normalizeSettings({ ...defaultSettings, ...saved })
  } catch {
    return normalizeSettings(defaultSettings)
  }
}

export function saveAnalyticsSettings(settings) {
  if (!canUseDom()) return

  const normalized = normalizeSettings(settings)
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized))
  window.dispatchEvent(new CustomEvent(SETTINGS_EVENT, { detail: normalized }))
}

function upsertMeta(name, content) {
  if (!content) return

  let meta = document.head.querySelector(`meta[name="${name}"]`)
  if (!meta) {
    meta = document.createElement('meta')
    meta.setAttribute('name', name)
    document.head.appendChild(meta)
  }
  meta.setAttribute('content', content)
}

function loadScript(id, src, attrs = {}) {
  let script = document.getElementById(id)
  if (script) return script

  script = document.createElement('script')
  script.id = id
  script.async = true
  script.src = src
  Object.entries(attrs).forEach(([key, value]) => script.setAttribute(key, value))
  document.head.appendChild(script)
  return script
}

function loadGa4(measurementId) {
  if (!measurementId || activeGa4Id === measurementId) return

  activeGa4Id = measurementId
  window.dataLayer = window.dataLayer || []
  window.gtag = window.gtag || function gtag() { window.dataLayer.push(arguments) }
  window.gtag('js', new Date())
  window.gtag('config', measurementId, { send_page_view: false })
  loadScript('legal-world-ga4', `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`)
}

function loadClarity(projectId) {
  if (!projectId || activeClarityId === projectId) return

  activeClarityId = projectId
  window.clarity = window.clarity || function clarity() { (window.clarity.q = window.clarity.q || []).push(arguments) }
  loadScript('legal-world-clarity', `https://www.clarity.ms/tag/${encodeURIComponent(projectId)}`)
}

export function initializeAnalytics() {
  if (!canUseDom()) return

  const settings = getAnalyticsSettings()
  upsertMeta('google-site-verification', settings.googleSearchConsoleId)
  loadGa4(settings.ga4MeasurementId)
  loadClarity(settings.clarityProjectId)
}

export function trackPageView(path, title = document.title) {
  if (!canUseDom()) return

  initializeAnalytics()
  const { ga4MeasurementId } = getAnalyticsSettings()
  if (ga4MeasurementId && typeof window.gtag === 'function') {
    window.gtag('event', 'page_view', {
      page_path: path,
      page_title: title,
      page_location: window.location.href,
    })
  }
}

export function trackEvent(eventName, params = {}) {
  if (!canUseDom()) return

  initializeAnalytics()
  if (typeof window.gtag === 'function') {
    window.gtag('event', eventName, params)
  }
  if (typeof window.clarity === 'function') {
    window.clarity('event', eventName)
  }
}

export function trackConversion(conversionName, params = {}) {
  const { conversionsEnabled } = getAnalyticsSettings()
  if (!conversionsEnabled) return

  trackEvent('conversion', {
    conversion_name: conversionName,
    ...params,
  })
}

export function subscribeAnalyticsSettings(callback) {
  if (!canUseDom()) return () => {}

  const handleSettingsUpdate = (event) => callback(event.detail || getAnalyticsSettings())
  const handleStorageUpdate = (event) => {
    if (event.key === STORAGE_KEY) callback(getAnalyticsSettings())
  }

  window.addEventListener(SETTINGS_EVENT, handleSettingsUpdate)
  window.addEventListener('storage', handleStorageUpdate)

  return () => {
    window.removeEventListener(SETTINGS_EVENT, handleSettingsUpdate)
    window.removeEventListener('storage', handleStorageUpdate)
  }
}
