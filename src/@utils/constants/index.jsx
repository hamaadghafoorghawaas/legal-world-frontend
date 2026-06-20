const baseUrlNoApi = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'
const baseUrl = `${baseUrlNoApi.replace(/\/$/, '')}/api`
const socketUrl = import.meta.env.VITE_SOCKET_URL || baseUrlNoApi.replace(/^http/, 'ws')
const openApiStart = `${baseUrl}/openapi`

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

const getAuthHeaders = (contentType = 'application/json') => ({
  headers: {
    'Content-Type': contentType,
    Authorization: `Bearer ${isLoggedIn()}`,
  },
})

const userData = getStoredJson('user_data')
const authHeaders = getAuthHeaders()
const authHeadersMulti = getAuthHeaders('multipart/form-data')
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
  socketUrl,
  userData,
}
