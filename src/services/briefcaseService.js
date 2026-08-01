import { baseUrl, getAuthHeaders } from '../@utils/constants'

function getErrorMessage(data, fallback) {
  if (!data || typeof data !== 'object') return fallback
  if (data.detail || data.message || data.error) return data.detail || data.message || data.error
  const firstValue = Object.values(data)[0]
  if (Array.isArray(firstValue) && firstValue[0]) return firstValue[0]
  if (typeof firstValue === 'string') return firstValue
  return fallback
}

async function request(path, options = {}) {
  const headers = options.body instanceof FormData
    ? { ...getAuthHeaders('').headers, ...options.headers }
    : { ...getAuthHeaders().headers, ...options.headers }

  if (options.body instanceof FormData) delete headers['Content-Type']

  const response = await fetch(`${baseUrl}${path}`, { ...options, headers })
  const isDownload = options.download
  const data = isDownload ? await response.blob() : await response.json().catch(() => ({}))

  if (!response.ok) throw new Error(getErrorMessage(data, 'Unable to reach briefcase services.'))
  return data
}

function toQuery(params = {}) {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query.set(key, value)
  })
  const value = query.toString()
  return value ? `?${value}` : ''
}

export function fetchBriefcaseSummary() {
  return request('/briefcase/summary/')
}

export function fetchBriefcaseFolders(params) {
  return request(`/briefcase/folders/${toQuery(params)}`)
}

export function fetchBriefcaseFolder(folderId) {
  return request(`/briefcase/folders/${folderId}/`)
}

export function fetchBriefcaseFiles(params) {
  return request(`/briefcase/files/${toQuery(params)}`)
}

export function createBriefcaseFolder(payload) {
  return request('/briefcase/folders/', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function renameBriefcaseFolder(folderId, name) {
  return request(`/briefcase/folders/${folderId}/rename/`, {
    method: 'PATCH',
    body: JSON.stringify({ name }),
  })
}

export function moveBriefcaseFolder(folderId, payload) {
  return request(`/briefcase/folders/${folderId}/move/`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export function deleteBriefcaseFolder(folderId) {
  return request(`/briefcase/folders/${folderId}/`, { method: 'DELETE' })
}

export function uploadBriefcaseFiles(payload) {
  return request('/briefcase/files/', {
    method: 'POST',
    body: payload,
  })
}

export async function downloadBriefcaseFolder(folderId, filename = 'briefcase-folder.zip') {
  const blob = await request(`/briefcase/folders/${folderId}/download/`, { download: true })
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}

export async function downloadBriefcaseFile(fileId, filename = 'document') {
  const blob = await request(`/briefcase/files/${fileId}/download/`, { download: true })
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}
