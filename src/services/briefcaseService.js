import { baseUrl, getAuthHeaders, isLoggedIn } from '../@utils/constants'

const BRIEFCASE_CACHE_MS = 30000
const briefcaseRequests = new Map()
const briefcaseCache = new Map()

function clearBriefcaseCache() {
  briefcaseCache.clear()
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

function cachedRequest(path) {
  const cacheKey = `${isLoggedIn()}|${path}`
  const cached = briefcaseCache.get(cacheKey)
  if (cached && Date.now() < cached.expiresAt) return Promise.resolve(cached.data)
  if (briefcaseRequests.has(cacheKey)) return briefcaseRequests.get(cacheKey)

  const pending = request(path)
    .then((data) => {
      briefcaseCache.set(cacheKey, { data, expiresAt: Date.now() + BRIEFCASE_CACHE_MS })
      return data
    })
    .finally(() => briefcaseRequests.delete(cacheKey))

  briefcaseRequests.set(cacheKey, pending)
  return pending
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
  return cachedRequest('/briefcase/summary/')
}

export function fetchBriefcaseFolders(params) {
  return cachedRequest(`/briefcase/folders/${toQuery(params)}`)
}

export function fetchBriefcaseFolderTypes() {
  return cachedRequest('/briefcase/folder-types/')
}

export async function createBriefcaseFolderType(name) {
  const result = await request('/briefcase/folder-types/', {
    method: 'POST',
    body: JSON.stringify({ name }),
  })
  clearBriefcaseCache()
  return result
}

export async function renameBriefcaseFolderType(typeId, name) {
  const result = await request(`/briefcase/folder-types/${typeId}/`, {
    method: 'PATCH',
    body: JSON.stringify({ name }),
  })
  clearBriefcaseCache()
  return result
}

export async function deleteBriefcaseFolderType(typeId) {
  await request(`/briefcase/folder-types/${typeId}/`, { method: 'DELETE' })
  clearBriefcaseCache()
}

export function fetchBriefcaseFolder(folderId) {
  return cachedRequest(`/briefcase/folders/${folderId}/`)
}

export function fetchBriefcaseFolderActivity(folderId) {
  return request(`/briefcase/folders/${folderId}/activity/`)
}

export function recordBriefcaseFolderActivity(folderId, payload) {
  return request(`/briefcase/folders/${folderId}/activity/`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function fetchBriefcaseFiles(params) {
  return cachedRequest(`/briefcase/files/${toQuery(params)}`)
}

export function fetchBriefcaseFile(fileId) {
  return cachedRequest(`/briefcase/files/${fileId}/`)
}

export async function createBriefcaseFolder(payload) {
  const result = await request('/briefcase/folders/', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  clearBriefcaseCache()
  return result
}

export async function renameBriefcaseFolder(folderId, name) {
  const result = await request(`/briefcase/folders/${folderId}/rename/`, {
    method: 'PATCH',
    body: JSON.stringify({ name }),
  })
  clearBriefcaseCache()
  return result
}

export async function updateBriefcaseFolder(folderId, payload) {
  const result = await request(`/briefcase/folders/${folderId}/`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
  clearBriefcaseCache()
  return result
}

export async function moveBriefcaseFolder(folderId, payload) {
  const result = await request(`/briefcase/folders/${folderId}/move/`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
  clearBriefcaseCache()
  return result
}

export async function deleteBriefcaseFolder(folderId) {
  const result = await request(`/briefcase/folders/${folderId}/`, { method: 'DELETE' })
  clearBriefcaseCache()
  return result
}

export function uploadBriefcaseFiles(payload, { onProgress, signal, requestId } = {}) {
  return new Promise((resolve, reject) => {
    const upload = new XMLHttpRequest()
    upload.open('POST', `${baseUrl}/briefcase/files/`)
    upload.setRequestHeader('X-Idempotency-Key', requestId || globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`)
    Object.entries(getAuthHeaders('')).forEach(([name, value]) => upload.setRequestHeader(name, value))
    upload.upload.onprogress = (event) => {
      if (!event.lengthComputable) return
      onProgress?.(Math.min(100, Math.round((event.loaded / event.total) * 100)))
    }
    upload.onerror = () => reject(new Error('Unable to reach briefcase services.'))
    upload.onabort = () => reject(new DOMException('Upload cancelled.', 'AbortError'))
    if (signal) {
      if (signal.aborted) upload.abort()
      else signal.addEventListener('abort', () => upload.abort(), { once: true })
    }
    upload.onload = () => {
      let data = {}
      try { data = upload.responseText ? JSON.parse(upload.responseText) : {} } catch { data = {} }
      if (upload.status < 200 || upload.status >= 300) {
        const error = new Error(getErrorMessage(data, 'Unable to upload documents.'))
        error.status = upload.status
        error.data = data
        reject(error)
        return
      }
      onProgress?.(100)
      clearBriefcaseCache()
      resolve(data)
    }
    upload.send(payload)
  })
}

export async function deleteBriefcaseFile(fileId) {
  await request(`/briefcase/files/${fileId}/`, { method: 'DELETE' })
  clearBriefcaseCache()
}

export function fetchBriefcaseRecycleBin() {
  return request('/briefcase/recycle-bin/')
}

export async function restoreBriefcaseRecycleItem(itemType, itemId) {
  const result = await request(`/briefcase/recycle-bin/${itemType}/${itemId}/restore/`, { method: 'PATCH' })
  clearBriefcaseCache()
  return result
}

export async function updateBriefcaseFile(fileId, payload) {
  const result = await request(`/briefcase/files/${fileId}/`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
  clearBriefcaseCache()
  return result
}

export async function moveBriefcaseFile(fileId, payload) {
  const result = await request(`/briefcase/files/${fileId}/move/`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
  clearBriefcaseCache()
  return result
}

export function linkBriefcaseFileToCase(fileId, caseId) {
  return request(`/briefcase/files/${fileId}/case-link/`, {
    method: 'POST',
    body: JSON.stringify({ case_id: caseId }),
  }).then((result) => { clearBriefcaseCache(); return result })
}

export function unlinkBriefcaseFileFromCase(fileId) {
  return request(`/briefcase/files/${fileId}/case-link/`, { method: 'DELETE' })
    .then((result) => { clearBriefcaseCache(); return result })
}

export function fetchBriefcaseFileVersions(fileId) {
  return request(`/briefcase/files/${fileId}/versions/`)
}

export async function uploadBriefcaseFileVersion(fileId, file) {
  const payload = new FormData()
  payload.append('file', file)
  const result = await request(`/briefcase/files/${fileId}/versions/`, { method: 'POST', body: payload })
  clearBriefcaseCache()
  return result
}

function downloadBlob(blob, filename) {
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}

function downloadWithProgress(path, filename, { onProgress, signal } = {}) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('GET', `${baseUrl}${path}`)
    Object.entries(getAuthHeaders('').headers).forEach(([name, value]) => xhr.setRequestHeader(name, value))
    xhr.responseType = 'blob'
    xhr.onprogress = (event) => event.lengthComputable && onProgress?.(Math.round((event.loaded / event.total) * 100))
    xhr.onerror = () => reject(new Error('Unable to download the file.'))
    xhr.onabort = () => reject(new DOMException('Download cancelled.', 'AbortError'))
    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) { reject(new Error('Unable to download the file.')); return }
      onProgress?.(100)
      downloadBlob(xhr.response, filename)
      resolve()
    }
    if (signal) {
      if (signal.aborted) xhr.abort()
      else signal.addEventListener('abort', () => xhr.abort(), { once: true })
    }
    xhr.send()
  })
}

export function downloadBriefcaseFolder(folderId, filename = 'briefcase-folder.zip', options) {
  return downloadWithProgress(`/briefcase/folders/${folderId}/download/`, filename, options)
}

export function downloadBriefcaseFile(fileId, filename = 'document', options) {
  return downloadWithProgress(`/briefcase/files/${fileId}/download/`, filename, options)
}

const officeExtensions = new Set(['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'])

// Briefcase files are private: each open asks the API for a fresh signed link
// that expires after a few minutes. The tab is opened before the request so
// pop-up blockers treat it as part of the click.
export async function openBriefcaseFile(file, { versionId, name } = {}) {
  const tab = window.open('', '_blank')
  if (!tab) throw new Error('Your browser blocked the new document tab. Please allow pop-ups and try again.')
  tab.opener = null
  try {
    const query = versionId ? `?version=${encodeURIComponent(versionId)}` : ''
    const { url } = await request(`/briefcase/files/${file.id}/link/${query}`)
    if (!url) throw new Error('This document does not have an available file.')
    const extension = String(name || file.original_name || '').split('.').pop()?.toLowerCase()
    tab.location.replace(officeExtensions.has(extension)
      ? `https://view.officeapps.live.com/op/view.aspx?src=${encodeURIComponent(url)}`
      : url)
  } catch (error) {
    tab.close()
    throw error
  }
}
