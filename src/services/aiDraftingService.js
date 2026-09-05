import { baseUrl, getAuthHeaders } from '../@utils/constants'

function getErrorMessage(data, fallback) {
  if (!data || typeof data !== 'object') return fallback
  if (data.detail || data.message || data.error) return data.detail || data.message || data.error
  const firstValue = Object.values(data)[0]
  if (Array.isArray(firstValue) && firstValue[0]) return firstValue[0]
  if (typeof firstValue === 'string') return firstValue
  return fallback
}

async function draftingRequest(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      ...getAuthHeaders().headers,
      ...options.headers,
    },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(getErrorMessage(data, 'Unable to complete the drafting request.'))
  }
  return data
}

export async function getDraftTemplates(params = {}) {
  const query = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '' && value !== 'All')
  ).toString()
  return draftingRequest(`/ai-drafting/templates/${query ? `?${query}` : ''}`)
}

export async function getDrafts(params = {}) {
  const query = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '' && value !== 'All')
  ).toString()
  return draftingRequest(`/ai-drafting/drafts/${query ? `?${query}` : ''}`)
}

export async function createDraft(payload) {
  return draftingRequest('/ai-drafting/drafts/', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function updateDraft(draftId, payload) {
  return draftingRequest(`/ai-drafting/drafts/${draftId}/`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export async function saveDraftToCase(payload) {
  return draftingRequest('/ai-drafting/drafts/save-to-case/', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}
