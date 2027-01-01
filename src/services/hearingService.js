import { authHeaders, baseUrl, isLoggedIn } from '../@utils/constants'
import { fetchLawFirmTeamMembers } from './lawFirmService'

const HEARING_CACHE_MS = 30000
const hearingRequests = new Map()
const hearingCache = new Map()

function clearHearingCache() {
  hearingCache.clear()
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
    headers: options.body instanceof FormData ? { Authorization: `Bearer ${isLoggedIn()}` } : {
      'Content-Type': 'application/json',
      ...authHeaders.headers,
      ...options.headers,
    },
  })

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(getErrorMessage(data, 'Unable to process hearing request.'))
  }
  return data
}

function cachedRequest(path) {
  const cacheKey = `${isLoggedIn()}|${path}`
  const cached = hearingCache.get(cacheKey)
  if (cached && Date.now() < cached.expiresAt) return Promise.resolve(cached.data)
  if (hearingRequests.has(cacheKey)) return hearingRequests.get(cacheKey)

  const pending = request(path)
    .then((data) => {
      hearingCache.set(cacheKey, { data, expiresAt: Date.now() + HEARING_CACHE_MS })
      return data
    })
    .finally(() => hearingRequests.delete(cacheKey))

  hearingRequests.set(cacheKey, pending)
  return pending
}

function toQuery(params = {}) {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return
    if (Array.isArray(value)) {
      value.forEach((item) => {
        if (item !== undefined && item !== null && item !== '') query.append(key, String(item))
      })
      return
    }
    query.set(key, String(value))
  })
  return query.toString() ? `?${query.toString()}` : ''
}

const normalize = (payload) => {
  if (Array.isArray(payload)) return payload
  return payload?.items || payload?.results || []
}

export async function fetchHearingDashboard() {
  return cachedRequest('/hearing/dashboard/')
}

export async function fetchCustomCourts() {
  return cachedRequest('/hearing/courts/').then(normalize)
}

export async function createCustomCourt(name) {
  const result = await request('/hearing/courts/', { method: 'POST', body: JSON.stringify({ name }) })
  clearHearingCache()
  return result
}

export async function fetchHearings(params = {}) {
  return cachedRequest(`/hearing/hearings/${toQuery(params)}`).then(normalize)
}

export async function fetchHearingClashes({ date, time, excludeId } = {}) {
  if (!date || !time) return []
  const target = new Date(`${date}T${time}:00+05:00`).getTime()
  const hearings = await fetchHearings({ from: date, to: date })
  return hearings.filter((hearing) => (
    !hearing.time_not_fixed
    && String(hearing.id) !== String(excludeId || '')
    && new Date(hearing.hearing_datetime).getTime() === target
    && !['Completed', 'Cancelled'].includes(hearing.status)
  ))
}

export async function fetchHearing(id) {
  return cachedRequest(`/hearing/hearings/${id}/`)
}

export async function fetchHearingActivity(id) {
  return cachedRequest(`/hearing/hearings/${id}/activity/`).then(normalize)
}

export async function fetchHearingCases(params = {}) {
  return cachedRequest(`/case-management/cases/${toQuery(params)}`).then(normalize)
}

function isLawyerTeamMember(member) {
  const roleKey = String(member?.role_key || '').toLowerCase()
  const roleName = String(member?.role_name || '').toLowerCase()
  if (['lawyer', 'admin', 'owner', 'partner'].includes(roleKey)) return true
  return /lawyer|associate|partner|counsel|advocate/.test(roleName)
}

export async function fetchHearingLawyers(params = {}) {
  try {
    const members = await fetchLawFirmTeamMembers()
    const active = Array.isArray(members)
      ? members.filter((row) => row?.is_active !== false)
      : []

    const lawyers = active.filter(isLawyerTeamMember)
    return lawyers.length ? lawyers : active
  } catch {
    return cachedRequest(
      `/case-management/users/${toQuery({ ...params, role_key: 'lawyer' })}`
    ).then(normalize)
  }
}

export async function fetchHearingStaff(params = {}) {
  return cachedRequest(`/case-management/users/${toQuery({ ...params, role_key: 'staff' })}`).then(normalize)
}

/** "Default hearing reminder" from Settings > Preferences. If it can't be read, the setting's own default is used. */
export async function fetchDefaultReminder() {
  try {
    return (await request('/account/settings/')).hearing_reminder_days || '1 day before'
  } catch {
    return '1 day before'
  }
}

export async function createHearing(payload) {
  const result = await request('/hearing/hearings/', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  clearHearingCache()
  return result
}

export async function updateHearing(id, payload) {
  const result = await request(`/hearing/hearings/${id}/`, {
    method: 'PATCH',
    body: payload instanceof FormData ? payload : JSON.stringify(payload),
  })
  clearHearingCache()
  return result
}

export async function downloadHearingOrder(id) {
  const response = await fetch(`${baseUrl}/hearing/hearings/${id}/court-order/`, authHeaders)
  if (!response.ok) throw new Error('Unable to download the court order.')
  return response.blob()
}

export async function saveHearingOutcome(id, payload) {
  const result = await request(`/hearing/hearings/${id}/outcome/`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  clearHearingCache()
  return result
}

export async function deleteHearing(id) {
  const result = await request(`/hearing/hearings/${id}/`, {
    method: 'DELETE',
  })
  clearHearingCache()
  return result
}

export async function fetchHearingDeadlines(params = {}) {
  return cachedRequest(`/hearing/deadlines/${toQuery(params)}`).then(normalize)
}

export async function fetchHearingDeadline(id) {
  return cachedRequest(`/hearing/deadlines/${id}/`)
}

export async function fetchHearingDeadlineActivity(id) {
  return cachedRequest(`/hearing/deadlines/${id}/activity/`).then(normalize)
}

export async function createHearingDeadline(payload) {
  const result = await request('/hearing/deadlines/', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  clearHearingCache()
  return result
}

export async function updateHearingDeadline(id, payload) {
  const result = await request(`/hearing/deadlines/${id}/`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
  clearHearingCache()
  return result
}

export async function markDeadlineFiled(id, payload) {
  const result = await request(`/hearing/deadlines/${id}/filed/`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  clearHearingCache()
  return result
}

export async function fetchFilingChecklists(params = {}) {
  return cachedRequest(`/hearing/checklists/${toQuery(params)}`).then(normalize)
}

export async function fetchFilingChecklist(id) {
  return cachedRequest(`/hearing/checklists/${id}/`)
}

export async function createFilingChecklist(payload) {
  const result = await request('/hearing/checklists/', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  clearHearingCache()
  return result
}

export async function updateFilingChecklist(id, payload) {
  const result = await request(`/hearing/checklists/${id}/`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
  clearHearingCache()
  return result
}

export async function markChecklistReady(id) {
  const result = await request(`/hearing/checklists/${id}/ready/`, {
    method: 'POST',
  })
  clearHearingCache()
  return result
}
