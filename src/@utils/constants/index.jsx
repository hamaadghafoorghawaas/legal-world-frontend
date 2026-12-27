// In local/LAN development the API normally runs on the same machine as Vite.
// Using 127.0.0.1 here breaks clients opening the frontend through a LAN IP,
// because their browser then tries to call its own loopback interface.
const defaultApiHost = typeof window !== 'undefined' ? window.location.hostname : '127.0.0.1'
const baseUrlNoApi = import.meta.env.VITE_API_BASE_URL || `http://${defaultApiHost}:8000`
const baseUrl = `${baseUrlNoApi.replace(/\/$/, '')}/api`
const socketUrl = import.meta.env.VITE_SOCKET_URL || baseUrlNoApi.replace(/^http/, 'ws')
const openApiStart = `${baseUrl}/openapi`

const resolveFileUrl = (value) => {
  const fileUrl = String(value || '').trim()
  if (!fileUrl) return ''

  try {
    const resolved = new URL(fileUrl, `${baseUrlNoApi.replace(/\/$/, '')}/`)
    const apiOrigin = new URL(baseUrlNoApi)
    if (['127.0.0.1', 'localhost'].includes(resolved.hostname)) {
      const browserIsRemote = typeof window !== 'undefined' && !['127.0.0.1', 'localhost'].includes(window.location.hostname)
      const origin = browserIsRemote && ['127.0.0.1', 'localhost'].includes(apiOrigin.hostname)
        ? window.location.origin
        : baseUrlNoApi
      return new URL(`${resolved.pathname}${resolved.search}`, `${origin.replace(/\/$/, '')}/`).toString()
    }
    return resolved.toString()
  } catch {
    return fileUrl
  }
}

const safeLocalStorage = () => {
  if (typeof window === 'undefined') return null
  return window.localStorage
}

const getStoredJson = (key, fallback = '') => {
  const storage = safeLocalStorage()
  if (!storage) return fallback

  try {
    return JSON.parse(storage.getItem(key) || 'null') || fallback
  } catch {
    return fallback
  }
}

const isLoggedIn = () => safeLocalStorage()?.getItem('access_token') || ''

const getAuthHeaders = (contentType = 'application/json') => {
  const headers = {}
  const token = isLoggedIn()
  if (contentType) headers['Content-Type'] = contentType
  if (token) headers.Authorization = `Bearer ${token}`

  Object.defineProperty(headers, 'headers', {
    enumerable: false,
    value: headers,
  })
  return headers
}

const userData = getStoredJson('user_data')
const authHeaders = { get headers() { return getAuthHeaders() } }
const authHeadersMulti = { get headers() { return getAuthHeaders('multipart/form-data') } }
const authMultiHeaders = authHeadersMulti

export {
  authHeaders,
  authHeadersMulti,
  authMultiHeaders,
  baseUrl,
  baseUrlNoApi,
  getAuthHeaders,
  isLoggedIn,
  openApiStart,
  resolveFileUrl,
  socketUrl,
  userData,
}
