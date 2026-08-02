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
  if (!response.ok) {
    throw new Error(getErrorMessage(data, 'Unable to process hearing request.'))
  }
  return data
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
  return request('/hearing/dashboard/')
}

export async function fetchHearings(params = {}) {
  return request(`/hearing/hearings/${toQuery(params)}`).then(normalize)
}

export async function fetchHearing(id) {
  return request(`/hearing/hearings/${id}/`)
}

export async function fetchHearingCases(params = {}) {
  return request(`/case-management/cases/${toQuery(params)}`).then(normalize)
}

export async function fetchHearingLawyers(params = {}) {
  return request(`/account/admin/lawyers/${toQuery(params)}`).then(normalize)
}

export async function fetchHearingStaff(params = {}) {
  return request(`/case-management/users/${toQuery(params)}`).then(normalize)
}

export async function createHearing(payload) {
  return request('/hearing/hearings/', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function updateHearing(id, payload) {
  return request(`/hearing/hearings/${id}/`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export async function deleteHearing(id) {
  return request(`/hearing/hearings/${id}/`, {
    method: 'DELETE',
  })
}

export async function fetchHearingDeadlines(params = {}) {
  return request(`/hearing/deadlines/${toQuery(params)}`).then(normalize)
}

export async function fetchHearingDeadline(id) {
  return request(`/hearing/deadlines/${id}/`)
}

export async function createHearingDeadline(payload) {
  return request('/hearing/deadlines/', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function markDeadlineFiled(id) {
  return request(`/hearing/deadlines/${id}/filed/`, {
    method: 'POST',
  })
}

export async function fetchFilingChecklists(params = {}) {
  return request(`/hearing/checklists/${toQuery(params)}`).then(normalize)
}

export async function fetchFilingChecklist(id) {
  return request(`/hearing/checklists/${id}/`)
}

export async function createFilingChecklist(payload) {
  return request('/hearing/checklists/', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function markChecklistReady(id) {
  return request(`/hearing/checklists/${id}/ready/`, {
    method: 'POST',
  })
}
