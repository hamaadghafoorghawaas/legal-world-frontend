import { authHeaders, baseUrl } from '../@utils/constants'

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
  if (!response.ok) throw new Error(getErrorMessage(data, 'Unable to process conflict request.'))
  return data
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
  return request('/conflict-check/dashboard/')
}

export async function fetchConflictChecks(params = {}) {
  return request(`/conflict-check/checks/${toQuery(params)}`).then(normalize)
}

export async function fetchConflictCheck(id) {
  return request(`/conflict-check/checks/${id}/`)
}

export async function createConflictCheck(payload) {
  return request('/conflict-check/checks/', { method: 'POST', body: JSON.stringify(payload) })
}

export async function updateConflictCheck(id, payload) {
  return request(`/conflict-check/checks/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) })
}

export async function deleteConflictCheck(id) {
  return request(`/conflict-check/checks/${id}/`, { method: 'DELETE' })
}

export async function finalizeConflictDecision(id, payload) {
  return request(`/conflict-check/checks/${id}/decision/`, { method: 'POST', body: JSON.stringify(payload) })
}

export async function fetchConflictReviewers() {
  return request('/case-management/users/?role_key=lawyer').then(normalize)
}
