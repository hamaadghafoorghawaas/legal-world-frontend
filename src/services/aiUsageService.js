import { authHeaders, baseUrl, isLoggedIn } from '../@utils/constants'

const usageCache = new Map()
const usageRequests = new Map()
const USAGE_CACHE_MS = 15000

function getErrorMessage(data, fallback) {
  if (!data || typeof data !== 'object') return fallback
  if (data.detail || data.message || data.error) return data.detail || data.message || data.error
  const firstValue = Object.values(data).flat?.()[0]
  return typeof firstValue === 'string' ? firstValue : fallback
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
  const contentType = response.headers.get('content-type') || ''
  const data = contentType.includes('application/json')
    ? await response.json().catch(() => ({}))
    : await response.text()

  if (!response.ok) {
    throw new Error(getErrorMessage(typeof data === 'string' ? { message: data } : data, 'Unable to load AI usage.'))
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

function cachedRequest(path) {
  const cacheKey = `${isLoggedIn()}|${path}`
  const cached = usageCache.get(cacheKey)
  if (cached && Date.now() < cached.expiresAt) return Promise.resolve(cached.data)
  if (usageRequests.has(cacheKey)) return usageRequests.get(cacheKey)

  const pending = request(path)
    .then((data) => {
      usageCache.set(cacheKey, { data, expiresAt: Date.now() + USAGE_CACHE_MS })
      return data
    })
    .finally(() => usageRequests.delete(cacheKey))

  usageRequests.set(cacheKey, pending)
  return pending
}

export function clearAIUsageCache() {
  usageCache.clear()
}

export function fetchWorkspaceAIUsage(params = {}) {
  return cachedRequest(`/ai-usage/usage/${toQuery(params)}`)
}

export function fetchAIUsageAdminOverview(params = {}) {
  return cachedRequest(`/ai-usage/admin/overview/${toQuery(params)}`)
}

export function fetchAIUsageAdminTokenDashboard(params = {}) {
  return cachedRequest(`/ai-usage/admin/token-dashboard/${toQuery(params)}`)
}

export function fetchAIUsageAdminTokenAccounts(params = {}) {
  return cachedRequest(`/ai-usage/admin/token-accounts/${toQuery(params)}`)
}

export function fetchAIUsageAdminLawyerUsage(params = {}) {
  return cachedRequest(`/ai-usage/admin/lawyer-usage/${toQuery(params)}`)
}

export function fetchAIUsageAdminFirmUsage(params = {}) {
  return cachedRequest(`/ai-usage/admin/firm-usage/${toQuery(params)}`)
}

export function fetchAIUsageAdminTokenPackages(params = {}) {
  return cachedRequest(`/ai-usage/admin/token-packages/${toQuery(params)}`)
}

export function performAIUsageAdminTokenAction(payload) {
  clearAIUsageCache()
  return request('/ai-usage/admin/token-actions/', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function createAIUsageAdminReport(payload) {
  return request('/ai-usage/admin/reports/', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function fetchAIUsageAdminReportStatus(jobId) {
  return request(`/ai-usage/admin/reports/jobs/${jobId}/`)
}

export async function downloadAIUsageAdminReport(jobId) {
  const response = await fetch(`${baseUrl}/ai-usage/admin/reports/jobs/${jobId}/download/`, {
    headers: authHeaders.headers,
  })
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(getErrorMessage(data, 'Unable to download AI usage report.'))
  }
  return response.blob()
}

