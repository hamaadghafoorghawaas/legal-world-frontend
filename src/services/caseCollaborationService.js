import { authHeaders, baseUrl } from '../@utils/constants'

function errorMessage(data, fallback) {
  if (!data || typeof data !== 'object') return fallback
  if (data.detail || data.message || data.error) return data.detail || data.message || data.error
  const first = Object.values(data)[0]
  return Array.isArray(first) ? first[0] || fallback : first || fallback
}

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...authHeaders.headers, ...options.headers },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(errorMessage(data, 'Unable to complete this case collaboration action.'))
  return data
}

const asList = (payload) => Array.isArray(payload) ? payload : payload?.results || []

export const fetchCaseNotes = (caseId) => request(`/case-management/notes/${caseId ? `?case=${caseId}` : ''}`).then(asList)
export const createCaseNote = (payload) => request('/case-management/notes/', { method: 'POST', body: JSON.stringify(payload) })
export const fetchCaseApprovals = (caseId) => request(`/case-management/approvals/${caseId ? `?case=${caseId}` : ''}`).then(asList)
export const createCaseApproval = (payload) => request('/case-management/approvals/', { method: 'POST', body: JSON.stringify(payload) })
export const decideCaseApproval = (approvalId, decision, comment = '') => request(`/case-management/approvals/${approvalId}/${decision}/`, { method: 'POST', body: JSON.stringify({ comment }) })
