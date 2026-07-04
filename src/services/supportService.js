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
    throw new Error(getErrorMessage(data, 'Unable to process support request.'))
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
  const value = query.toString()
  return value ? `?${value}` : ''
}

function normalizeList(payload) {
  if (Array.isArray(payload)) {
    return {
      items: payload,
      count: payload.length,
      next: null,
      previous: null,
      page: 1,
      page_size: payload.length,
      total_pages: 1,
    }
  }
  return {
    items: payload?.results ?? [],
    count: payload?.count || (payload?.results ? payload.results.length : 0),
    next: payload?.next || null,
    previous: payload?.previous || null,
    page: payload?.page || 1,
    page_size: payload?.page_size || 20,
    total_pages: payload?.total_pages || 1,
  }
}

function normalizeListResult(payload) {
  if (Array.isArray(payload?.results)) {
    return payload.results
  }
  if (Array.isArray(payload)) return payload
  return []
}

export async function fetchSupportDashboard() {
  return request('/support/dashboard/')
}

export async function fetchSupportTickets(params = {}) {
  const response = await request(`/support/tickets/${toQuery(params)}`)
  return normalizeList(response)
}

export async function fetchSupportTicket(ticketId) {
  return request(`/support/tickets/${ticketId}/`)
}

export async function createSupportTicket(payload) {
  return request('/support/tickets/', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function updateSupportTicket(ticketId, payload) {
  return request(`/support/tickets/${ticketId}/`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export async function deleteSupportTicket(ticketId) {
  return request(`/support/tickets/${ticketId}/`, { method: 'DELETE' })
}

export async function assignSupportTicket(ticketId, payload) {
  return request(`/support/tickets/${ticketId}/assign/`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function addSupportTicketInternalNote(ticketId, payload) {
  return request(`/support/tickets/${ticketId}/notes/internal/`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function addSupportTicketCustomerReply(ticketId, payload) {
  return request(`/support/tickets/${ticketId}/notes/customer-reply/`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function closeSupportTicket(ticketId, payload = {}) {
  return request(`/support/tickets/${ticketId}/close/`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function reopenSupportTicket(ticketId, payload = {}) {
  return request(`/support/tickets/${ticketId}/reopen/`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function fetchSupportAgents() {
  const response = await request('/account/admin/users/')
  return normalizeListResult(response)
}

