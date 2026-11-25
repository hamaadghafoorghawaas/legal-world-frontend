import { authHeaders, baseUrl, isLoggedIn } from '../@utils/constants'

const CONFLICT_CACHE_MS = 30000
const conflictRequests = new Map()
const conflictCache = new Map()

function clearConflictCache() {
  conflictCache.clear()
}

function getErrorMessage(data, fallback) {
  if (!data || typeof data !== 'object') return fallback
  if (data.detail || data.message || data.error) return data.detail || data.message || data.error
  const firstValue = Object.values(data)[0]
  if (Array.isArray(firstValue) && firstValue[0]) return firstValue[0]
  if (typeof firstValue === 'string') return firstValue
  return fallback
}

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders.headers,
      ...options.headers,
    },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(getErrorMessage(data, 'Unable to process conflict request.'))
    error.data = data
    error.status = response.status
    throw error
  }
  return data
}

function cachedRequest(path) {
  const cacheKey = `${isLoggedIn()}|${path}`
  const cached = conflictCache.get(cacheKey)
  if (cached && Date.now() < cached.expiresAt) return Promise.resolve(cached.data)
  if (conflictRequests.has(cacheKey)) return conflictRequests.get(cacheKey)

  const pending = request(path)
    .then((data) => {
      conflictCache.set(cacheKey, { data, expiresAt: Date.now() + CONFLICT_CACHE_MS })
      return data
    })
    .finally(() => conflictRequests.delete(cacheKey))

  conflictRequests.set(cacheKey, pending)
  return pending
}

function toQuery(params = {}) {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return
    query.set(key, String(value))
  })
  const value = query.toString()
  return value ? `?${value}` : ''
}

function normalize(payload) {
  if (Array.isArray(payload)) return payload
  return payload?.results || payload?.items || []
}

export async function fetchConflictDashboard() {
  return cachedRequest('/conflict-check/dashboard/')
}

export async function fetchConflictChecks(params = {}) {
  return cachedRequest(`/conflict-check/checks/${toQuery(params)}`).then(normalize)
}

export async function fetchConflictCheck(id) {
  return cachedRequest(`/conflict-check/checks/${id}/`)
}

export async function runConflictCheck(payload) {
  const result = await request('/conflict-check/checks/', { method: 'POST', body: JSON.stringify(payload) })
  clearConflictCache()
  return result
}

export async function updateConflictCheck(id, payload) {
  const result = await request(`/conflict-check/checks/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) })
  clearConflictCache()
  return result
}

export async function deleteConflictCheck(id) {
  const result = await request(`/conflict-check/checks/${id}/`, { method: 'DELETE' })
  clearConflictCache()
  return result
}

export async function finalizeConflictDecision(id, payload) {
  if (!id) throw new Error('A saved conflict check id is required to update its decision.')
  const result = await request(`/conflict-check/checks/${id}/decision/`, { method: 'POST', body: JSON.stringify(payload) })
  clearConflictCache()
  return result
}

export async function reviewConflictMatch(id, matchKey, review) {
  const result = await request(`/conflict-check/checks/${id}/decision/`, {
    method: 'POST',
    body: JSON.stringify({ match_reviews: { [matchKey]: review } }),
  })
  clearConflictCache()
  return result
}

export async function fetchConflictReviewers() {
  return cachedRequest('/case-management/users/?role_key=lawyer').then(normalize)
}

export async function fetchConflictLawyers(params = {}) {
  return cachedRequest(`/case-management/users/${toQuery({ ...params, role_key: 'lawyer' })}`).then(normalize)
}
