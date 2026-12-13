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
  if (!response.ok) throw new Error(getErrorMessage(data, 'Unable to process task request.'))
  return data
}

function toQuery(params = {}) {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return
    query.set(key, String(value))
  })
  const value = query.toString()
  return value ? `?${value}` : ''
}

function normalize(payload) {
  if (Array.isArray(payload)) return payload
  return payload?.results || payload?.items || []
}

export async function fetchTaskDashboard() {
  return request('/task-reminder/dashboard/')
}

export async function fetchTasks(params = {}) {
  return request(`/task-reminder/tasks/${toQuery(params)}`).then(normalize)
}

export async function fetchTask(taskId) {
  return request(`/task-reminder/tasks/${taskId}/`)
}

export async function createTask(payload) {
  const idempotencyKey = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`
  return request('/task-reminder/tasks/', { method: 'POST', headers: { 'X-Idempotency-Key': idempotencyKey }, body: JSON.stringify(payload) })
}

export async function updateTask(taskId, payload) {
  return request(`/task-reminder/tasks/${taskId}/`, { method: 'PATCH', body: JSON.stringify(payload) })
}

export async function deleteTask(taskId) {
  return request(`/task-reminder/tasks/${taskId}/`, { method: 'DELETE' })
}

export async function completeTask(taskId) {
  return request(`/task-reminder/tasks/${taskId}/complete/`, { method: 'POST' })
}

export async function reopenTask(taskId) {
  return request(`/task-reminder/tasks/${taskId}/reopen/`, { method: 'POST' })
}

export async function fetchTaskCases(params = {}) {
  return request(`/case-management/cases/${toQuery(params)}`).then(normalize)
}

export async function fetchTaskUsers() {
  return request('/case-management/users/').then(normalize)
}
