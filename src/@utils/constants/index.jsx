const baseUrlNoApi = 'https://admin.pakistanilaws.com'
const baseUrl = `${baseUrlNoApi}/api`
const socketUrl = 'wss://admin.pakistanilaws.com'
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
