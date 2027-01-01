import { authHeaders, baseUrl, isLoggedIn } from '../@utils/constants'

const CLIENT_LIST_CACHE_MS = 30000
const clientListRequests = new Map()
const clientListCache = new Map()

function clearClientListCache() {
  clientListCache.clear()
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
    const error = new Error(getErrorMessage(data, 'Unable to process client request.'))
    error.status = response.status
    throw error
  }
  return data
}

function toQuery(params = {}) {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      query.set(key, String(value))
    }
  })
  const queryValue = query.toString()
  return queryValue ? `?${queryValue}` : ''
}

export function normalizeListPayload(payload) {
  if (Array.isArray(payload)) {
    return {
      count: payload.length,
      items: payload,
      next: null,
      previous: null,
      total_pages: 1,
      page: 1,
      page_size: payload.length,
    }
  }
  if (payload && Array.isArray(payload.results)) {
    const page = payload.page || 1
    const pageSize = payload.page_size || 20
    const totalPages = payload.count ? Math.max(1, Math.ceil(payload.count / pageSize || 1)) : 1
    return {
      count: payload.count,
      items: payload.results,
      next: payload.next,
      previous: payload.previous,
      total_pages: payload.total_pages || totalPages,
      page,
      page_size: pageSize,
    }
  }
  return { count: 0, items: [], next: null, previous: null, total_pages: 1, page: 1, page_size: 0 }
}

export async function fetchClients(params = {}) {
  const query = toQuery(params)
  const cacheKey = `${isLoggedIn()}|${query}`
  const cached = clientListCache.get(cacheKey)

  if (cached && Date.now() < cached.expiresAt) return cached.data
  if (clientListRequests.has(cacheKey)) return clientListRequests.get(cacheKey)

  const pending = request(`/billing-invoice/clients/${query}`)
    .then((data) => {
      const normalized = normalizeListPayload(data)
      clientListCache.set(cacheKey, { data: normalized, expiresAt: Date.now() + CLIENT_LIST_CACHE_MS })
      return normalized
    })
    .finally(() => clientListRequests.delete(cacheKey))

  clientListRequests.set(cacheKey, pending)
  return pending
}

export async function fetchClientSummary() {
  return request('/billing-invoice/clients/summary/')
}

export async function fetchClient(clientId) {
  return request(`/billing-invoice/clients/${clientId}/`)
}

const caseRows = (data) => (Array.isArray(data) ? data : data?.results || data?.items || [])

// Every case linked to the client: open ones and archived ones (flagged with
// is_archived), matching the profile's linked_cases count.
export async function fetchClientCases(clientId) {
  const [open, archived] = await Promise.all([
    request(`/case-management/cases/${toQuery({ client: clientId, archived: false })}`),
    request(`/case-management/cases/${toQuery({ client: clientId, archived: true })}`),
  ])
  return [...caseRows(open), ...caseRows(archived).map((item) => ({ ...item, is_archived: true }))]
}

export function fetchClientActivity(clientId, page) {
  return request(`/billing-invoice/clients/${clientId}/activity/${toQuery({ page })}`)
}

export function uploadIdentityDocument(clientId, file) {
  const body = new FormData()
  body.append('file', file)
  return fetch(`${baseUrl}/billing-invoice/clients/${clientId}/identity-documents/`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${isLoggedIn()}` },
    body,
  }).then(async (response) => {
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(getErrorMessage(data, 'Unable to add document.'))
    return data
  })
}

export function removeIdentityDocument(clientId, documentId) {
  return request(`/billing-invoice/clients/${clientId}/identity-documents/${documentId}/`, { method: 'DELETE' })
}

// Client files open only for a signed-in member, so they are fetched with the
// session and shown from memory: a plain link to them would be refused.
async function fetchDocument(path) {
  const response = await fetch(`${baseUrl}/billing-invoice/clients/${path}/`, { headers: { Authorization: `Bearer ${isLoggedIn()}` } })
  if (!response.ok) throw new Error(response.status === 404 ? 'This document is no longer available.' : 'Could not open this document. Try again.')
  return response.blob()
}

export const previewIdentityDocument = (clientId, documentId) => fetchDocument(`${clientId}/identity-documents/${documentId}`)
export const fetchCompanyDocument = (clientId, documentId) => fetchDocument(`${clientId}/company-documents/${documentId}`)

const SHOWN_IN_BROWSER = ['application/pdf', 'image/png', 'image/jpeg']

/** Opens a file in a new tab, or downloads it when a browser cannot show it. Call it straight from the click. */
export async function openDocument(name, load) {
  const shown = /\.(pdf|png|jpe?g)$/i.test(name || '')
  const page = shown ? window.open('', '_blank') : null
  if (shown && !page) throw new Error('Your browser blocked the document tab. Allow pop-ups and try again.')
  try {
    const blob = await load()
    const url = URL.createObjectURL(blob)
    if (page && SHOWN_IN_BROWSER.includes(blob.type)) page.location.href = url
    else {
      page?.close()
      const link = document.createElement('a')
      link.href = url
      link.download = name || 'document'
      link.click()
    }
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  } catch (error) {
    page?.close()
    throw error
  }
}

export async function fetchResponsibleLawyers() {
  const data = await request('/case-management/users/?role_key=lawyer')
  if (Array.isArray(data)) return data
  return data?.results || data?.items || []
}

export async function createClient(payload) {
  const result = await request('/billing-invoice/clients/', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  clearClientListCache()
  return result
}

export function checkClientDuplicates(payload) {
  return request('/billing-invoice/clients/duplicate-check/', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function updateClient(clientId, payload) {
  const result = await request(`/billing-invoice/clients/${clientId}/`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
  clearClientListCache()
  return result
}

export function fetchCompanyContacts(clientId) {
  return request(`/billing-invoice/clients/${clientId}/company-contacts/`)
}

export function updateCompanyContact(clientId, contactId, payload) {
  return request(`/billing-invoice/clients/${clientId}/company-contacts/${contactId}/`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export function removeCompanyContact(clientId, contactId) {
  return request(`/billing-invoice/clients/${clientId}/company-contacts/${contactId}/`, { method: 'DELETE' })
}

export function createCompanyContact(clientId, payload) {
  return request(`/billing-invoice/clients/${clientId}/company-contacts/`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function fetchCompanyDocuments(clientId) {
  return request(`/billing-invoice/clients/${clientId}/company-documents/`)
}

export async function uploadCompanyDocument(clientId, file) {
  const payload = new FormData()
  payload.append('file', file)
  const response = await fetch(`${baseUrl}/billing-invoice/clients/${clientId}/company-documents/`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${isLoggedIn()}` },
    body: payload,
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(getErrorMessage(data, 'Unable to upload company document.'))
  return data
}

export function removeCompanyDocument(clientId, documentId) {
  return request(`/billing-invoice/clients/${clientId}/company-documents/${documentId}/`, { method: 'DELETE' })
}

export async function uploadClientKycDocument(file) {
  const payload = new FormData()
  payload.append('folder', 'ClientKycDocument')
  payload.append('file', file)

  const response = await fetch(`${baseUrl}/account/uploadfile/`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${isLoggedIn()}`,
    },
    body: payload,
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(getErrorMessage(data, 'Unable to upload KYC document.'))
  }
  return data
}

export async function archiveClient(clientId) {
  const result = await request(`/billing-invoice/clients/${clientId}/`, {
    method: 'DELETE',
  })
  clearClientListCache()
  return result
}

export async function updateClientStatus(clientId, status) {
  const result = await request(`/billing-invoice/clients/${clientId}/status/`, {
    method: 'POST',
    body: JSON.stringify({ status }),
  })
  clearClientListCache()
  return result
}

export async function fetchPortalClients(params = {}) {
  const data = await request(`/billing-invoice/client-portal/${toQuery(params)}`)
  return normalizeListPayload(data)
}

export async function performPortalAction(clientId, payload) {
  return request(`/billing-invoice/clients/${clientId}/portal-action/`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}


// Billing, upcoming hearings, open tasks and documents for the client profile.
export async function fetchClientOverview(clientId) {
  return request(`/billing-invoice/clients/${clientId}/overview/`)
}
