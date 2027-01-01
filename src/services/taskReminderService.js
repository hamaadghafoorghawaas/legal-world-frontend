import { authHeaders, baseUrl } from '../@utils/constants'

// Server and browser errors are turned into plain sentences here: the raw
// text (stack traces, HTML error pages, "Failed to fetch") is never shown.
const FIELD_LABELS = {
  title: 'Task title', task_type: 'Task type', due_date: 'Due date', due_time: 'Due time', reminder: 'Reminder',
  reminders: 'Reminder', custom_reminder_days: 'Custom reminder', client_id: 'Client', case_id: 'Related case',
  hearing_id: 'Related hearing', assigned: 'Assigned lawyer', support: 'Support staff', priority: 'Priority', status: 'Status',
}
const TECHNICAL_TEXT = /traceback|exception|error at|<\/?[a-z]|integrityerror|null value|violates|not-null|object has no attribute|keyerror|valueerror|sql/i

const plain = (text) => {
  const value = String(text || '').trim()
  return value && value.length <= 240 && !TECHNICAL_TEXT.test(value) ? value : ''
}

function firstFieldError(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null
  for (const [field, value] of Object.entries(data)) {
    const message = plain(Array.isArray(value) ? value[0] : value)
    if (message && !['detail', 'message', 'error', 'code'].includes(field)) return { field, message }
  }
  return null
}

export function friendlyTaskError(status, data, action = 'save the task') {
  if (status === 0) return `Could not ${action}. Check your connection and try again.`
  if (status === 401) return 'Your session has ended. Sign in again, then try once more.'
  if (status === 403) return `You do not have permission to ${action}.`
  if (status === 404) return 'This task no longer exists. It may have been deleted.'
  if (status === 429) return 'Too many requests. Wait a moment and try again.'
  if (status >= 500) return `Could not ${action} because of a problem on our side. Please try again in a moment.`
  const field = firstFieldError(data)
  if (field) {
    const label = FIELD_LABELS[field.field]
    // Messages we write already name the field ("Enter a task title.").
    return label && !field.message.toLowerCase().includes(label.toLowerCase().split(' ')[0]) && field.field !== 'non_field_errors'
      ? `${label}: ${field.message}`
      : field.message
  }
  const detail = plain(data?.detail || data?.message || data?.error)
  return detail || `Could not ${action}. Please check the details and try again.`
}

async function request(path, options = {}, action = 'complete this task request') {
  let response
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders.headers,
        ...options.headers,
      },
    })
  } catch {
    const error = new Error(friendlyTaskError(0, null, action))
    error.status = 0
    throw error
  }
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(friendlyTaskError(response.status, data, action))
    error.status = response.status
    error.field = firstFieldError(data)?.field || ''
    throw error
  }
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
  return request(`/task-reminder/tasks/${taskId}/`, {}, 'load the task')
}

/**
 * "Default task priority" from Settings > Preferences. The account settings call the middle one "Normal", tasks call it "Medium".
 * If it can't be read, new tasks start as Medium.
 */
export async function fetchDefaultPriority() {
  try {
    const saved = (await request('/account/settings/')).task_default_priority
    return { Low: 'Low', High: 'High', Urgent: 'High' }[saved] || 'Medium'
  } catch {
    return 'Medium'
  }
}

export async function createTask(payload) {
  const idempotencyKey = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`
  return request('/task-reminder/tasks/', { method: 'POST', headers: { 'X-Idempotency-Key': idempotencyKey }, body: JSON.stringify(payload) }, 'save the task')
}

export async function updateTask(taskId, payload) {
  return request(`/task-reminder/tasks/${taskId}/`, { method: 'PATCH', body: JSON.stringify(payload) }, 'save the task')
}

export async function deleteTask(taskId) {
  return request(`/task-reminder/tasks/${taskId}/`, { method: 'DELETE', keepalive: true }, 'delete the task')
}

export async function completeTask(taskId) {
  return request(`/task-reminder/tasks/${taskId}/complete/`, { method: 'POST' }, 'mark the task complete')
}

export async function reopenTask(taskId) {
  return request(`/task-reminder/tasks/${taskId}/reopen/`, { method: 'POST' }, 'reopen the task')
}

export async function fetchTaskCases(params = {}) {
  return request(`/case-management/cases/${toQuery(params)}`).then(normalize)
}

export async function fetchTaskUsers() {
  return request('/case-management/users/').then(normalize)
}
