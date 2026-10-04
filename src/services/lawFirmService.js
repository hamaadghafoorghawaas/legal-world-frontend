import { authHeaders, baseUrl, isLoggedIn } from '../@utils/constants'

const LAW_FIRM_CACHE_MS = 30000
const lawFirmRequests = new Map()
const lawFirmCache = new Map()

function clearLawFirmCache() {
  lawFirmCache.clear()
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
    throw new Error(getErrorMessage(data, 'Unable to reach law firm services.'))
  }

  return data
}

function cachedRequest(path) {
  const cacheKey = `${isLoggedIn()}|${path}`
  const cached = lawFirmCache.get(cacheKey)
  if (cached && Date.now() < cached.expiresAt) return Promise.resolve(cached.data)
  if (lawFirmRequests.has(cacheKey)) return lawFirmRequests.get(cacheKey)

  const pending = request(path)
    .then((data) => {
      lawFirmCache.set(cacheKey, { data, expiresAt: Date.now() + LAW_FIRM_CACHE_MS })
      return data
    })
    .finally(() => lawFirmRequests.delete(cacheKey))

  lawFirmRequests.set(cacheKey, pending)
  return pending
}

function unwrapResult(data) {
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.results)) return data.results
  if (Array.isArray(data?.items)) return data.items
  return []
}

export async function fetchLawFirmTeamMembers() {
  const data = await cachedRequest('/account/law-firm/team-members/')
  return unwrapResult(data)
}

export async function fetchLawFirmTeamMember(memberId) {
  return cachedRequest(`/account/law-firm/team-members/${memberId}/`)
}

export async function createLawFirmTeamMember(payload) {
  const result = await request('/account/law-firm/team-members/', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  clearLawFirmCache()
  return result
}

export async function updateLawFirmTeamMember(memberId, payload) {
  const result = await request(`/account/law-firm/team-members/${memberId}/`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
  clearLawFirmCache()
  return result
}

export async function deactivateLawFirmTeamMember(memberId) {
  const result = await request(`/account/law-firm/team-members/${memberId}/`, {
    method: 'DELETE',
  })
  clearLawFirmCache()
  return result
}

export async function fetchLawFirmRoles() {
  const data = await cachedRequest('/account/law-firm/roles/')
  return unwrapResult(data)
}

export async function createLawFirmRole(payload) {
  const result = await request('/account/law-firm/roles/', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  clearLawFirmCache()
  return result
}

export async function updateLawFirmRole(roleId, payload) {
  const result = await request(`/account/law-firm/roles/${roleId}/`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
  clearLawFirmCache()
  return result
}

export async function fetchAssignWorkOptions(type) {
  const paths = { Task: '/task-reminder/tasks/', Hearing: '/hearing/hearings/', Case: '/case-management/cases/' }
  return unwrapResult(await cachedRequest(paths[type]))
}

export async function assignWork(payload) {
  return request('/account/law-firm/assign-work/', { method: 'POST', body: JSON.stringify(payload) })
}

export async function fetchLawFirmPermissions() {
  const data = await cachedRequest('/account/law-firm/permissions/')
  return unwrapResult(data)
}
