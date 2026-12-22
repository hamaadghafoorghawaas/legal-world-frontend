import { authHeaders, authMultiHeaders, baseUrl } from '../@utils/constants'

function getErrorMessage(data, fallback) {
  if (!data || typeof data !== 'object') return fallback
  if (data.detail || data.message || data.error) return data.detail || data.message || data.error
  const firstValue = Object.values(data)[0]
  if (Array.isArray(firstValue) && firstValue[0]) return firstValue[0]
  if (typeof firstValue === 'string') return firstValue
  return fallback
}

async function request(path, options = {}) {
  const isFormData = options.body instanceof FormData
  const headers = isFormData ? { ...authMultiHeaders.headers } : { ...authHeaders.headers, ...options.headers }

  if (isFormData && headers['Content-Type']) {
    delete headers['Content-Type']
  }

  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers,
  })

  const isDownload = options.download
  const data = isDownload ? await response.blob() : await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(getErrorMessage(isDownload ? { message: 'Unable to process request.' } : data, 'Unable to process feedback request.'))
  }
  return data
}

function toQuery(params = {}) {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query.set(key, String(value))
  })
  const value = query.toString()
  return value ? `?${value}` : ''
}

/** idempotencyKey: one per submission attempt, so a repeated send returns the same ticket. */
export async function submitFeedback(formData, idempotencyKey) {
  return request('/feedback/', {
    method: 'POST',
    headers: idempotencyKey ? { 'X-Idempotency-Key': idempotencyKey } : undefined,
    body: formData instanceof FormData ? formData : JSON.stringify(formData),
  })
}

export async function fetchFeedback(params = {}) {
  const response = await request(`/feedback/${toQuery(params)}`)
  return response
}

export async function fetchFeedbackDetail(feedbackId) {
  return request(`/feedback/${feedbackId}/`)
}

export function sendFeedbackReply(id, message) {
  return request(`/feedback/${id}/replies/`, { method: 'POST', body: JSON.stringify({ message }) })
}

export function closeFeedback(id) {
  return request(`/feedback/${id}/close/`, { method: 'POST', body: '{}' })
}

export function rateFeedback(id, rating, comment = '') {
  return request(`/feedback/${id}/rating/`, { method: 'POST', body: JSON.stringify({ rating, comment }) })
}

export function fetchAdminFeedback() {
  return request('/feedback/admin/')
}

export function fetchAdminFeedbackDetail(id) {
  return request(`/feedback/admin/${id}/`)
}

export function sendAdminFeedbackReply(id, message) {
  return request(`/feedback/admin/${id}/replies/`, { method: 'POST', body: JSON.stringify({ message }) })
}

export async function updateFeedback(feedbackId, payload) {
  return request(`/feedback/${feedbackId}/`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export async function deleteFeedback(feedbackId) {
  return request(`/feedback/${feedbackId}/`, {
    method: 'DELETE',
  })
}

export async function uploadFeedbackAttachment(feedbackId, payload) {
  const formData = payload instanceof FormData ? payload : new FormData()
  if (!(payload instanceof FormData)) {
    Object.entries(payload || {}).forEach(([key, value]) => formData.append(key, value))
  }
  return request(`/feedback/${feedbackId}/attachments/`, {
    method: 'POST',
    body: formData,
  })
}

export async function downloadFeedbackAttachment(attachmentId, filename = 'feedback-attachment') {
  const blob = await request(`/feedback/attachments/${attachmentId}/download/`, {
    method: 'GET',
    download: true,
  })
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}


