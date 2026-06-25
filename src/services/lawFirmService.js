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
    throw new Error(getErrorMessage(data, 'Unable to reach law firm services.'))
  }

  return data
}

function unwrapResult(data) {
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.results)) return data.results
  return []
}

export async function fetchLawFirmTeamMembers() {
  const data = await request('/account/law-firm/team-members/')
  return unwrapResult(data)
}

export async function fetchLawFirmTeamMember(memberId) {
  return request(`/account/law-firm/team-members/${memberId}/`)
}

export async function createLawFirmTeamMember(payload) {
  return request('/account/law-firm/team-members/', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function updateLawFirmTeamMember(memberId, payload) {
  return request(`/account/law-firm/team-members/${memberId}/`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export async function deactivateLawFirmTeamMember(memberId) {
  return request(`/account/law-firm/team-members/${memberId}/`, {
    method: 'DELETE',
  })
}

export async function fetchLawFirmRoles() {
  const data = await request('/account/law-firm/roles/')
  return unwrapResult(data)
}

export async function createLawFirmRole(payload) {
  return request('/account/law-firm/roles/', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function updateLawFirmRole(roleId, payload) {
  return request(`/account/law-firm/roles/${roleId}/`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export async function fetchLawFirmPermissions() {
  const data = await request('/account/law-firm/permissions/')
  return unwrapResult(data)
}
