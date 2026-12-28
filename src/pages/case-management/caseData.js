import { baseUrl, isLoggedIn } from '../../@utils/constants'
import { fetchHearings } from '../../services/hearingService'
import { formatHearingDay, formatHearingTime, formatPakistanDate, pakistanDateKey, pakistanToday } from '../../utils/pakistanTime'

/** The case types the server accepts. It stores Customs matters as "Custom". */
export const CASE_TYPES = ['Civil', 'Criminal', 'Family', 'Property', 'Constitutional', 'Corporate', 'Banking', 'Tax', 'Labor', 'Service', 'Rent', 'Consumer', 'Custom']
export const typeLabel = (type) => (type === 'Custom' ? 'Customs' : type || '')

export const caseClient = (item) => item.client_display_name || item.client_detail?.full_name || item.client_name || ''

/* ---------- Requests ---------- */

const firstError = (value) => (Array.isArray(value) ? firstError(value[0]) : value && typeof value === 'object' ? firstError(Object.values(value)[0]) : value)

/** Error objects carry "status" and, for a refused form, "fields": { field: message }. */
async function request(path, { method = 'GET', body } = {}) {
  const response = await fetch(`${baseUrl}/case-management/${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${isLoggedIn()}` },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const fields = response.status === 400 ? Object.fromEntries(Object.entries(data).map(([field, value]) => [field, String(firstError(value) || '')])) : {}
    const error = new Error((response.status < 500 && (data.detail || data.message || Object.values(fields)[0])) || 'Something went wrong. Check your connection and try again.')
    error.status = response.status
    error.fields = fields
    throw error
  }
  return data
}

const asList = (data) => (Array.isArray(data) ? data : data?.results || [])

export const fetchCases = (archived) => request(`cases/?archived=${archived}`).then(asList)
export const fetchCaseSummary = () => request('cases/summary/')
export const fetchCase = (id) => request(`cases/${id}/`)
export const createCase = (body) => request('cases/', { method: 'POST', body })
export const updateCase = (id, body) => request(`cases/${id}/`, { method: 'PATCH', body })
/** Notes files uploaded to the case's folder on the case itself, for its history. It
 *  points at the in-app document page, because file links expire. */
export const recordCaseUpload = (item, result, folderId) => updateCase(item.id, {
  documents: [
    ...(item.documents || []).map(({ description, file }) => ({ description, file })),
    ...(Array.isArray(result) ? result : [result]).map((file) => ({ description: file.original_name, file: `/documents/${file.folder || folderId}/${file.id}` })),
  ],
  replace_documents: true,
})
export const closeCase = (id, body) => request(`cases/${id}/close/`, { method: 'POST', body })
export const reopenCase = (id, body) => request(`cases/${id}/reopen/`, { method: 'POST', body })
export const fetchCaseFolders = (id) => request(`cases/${id}/folders/`).then(asList)
export const updateCaseTask = (id, body) => request(`tasks/${id}/`, { method: 'PATCH', body })
export const deleteCaseTask = (id) => request(`tasks/${id}/`, { method: 'DELETE' })
export const saveNote = (id, body) => request(id ? `notes/${id}/` : 'notes/', { method: id ? 'PATCH' : 'POST', body })
export const deleteNote = (id) => request(`notes/${id}/`, { method: 'DELETE' })
export const fetchTeam = () => request('users/').then(asList)

export const fetchHistory = (id, page = 1) => request(`cases/${id}/activity/?page=${page}&page_size=100`)
  .then((data) => ({ items: asList(data), more: Boolean(data.next), count: Number(data.count) || 0 }))

/** The server searches hearings by case name, so other cases with a similar name are left out here. */
export const fetchCaseHearings = (item) => fetchHearings({ case: item.name }).then((hearings) => hearings
  .filter((hearing) => (hearing.case_id ? String(hearing.case_id) === String(item.id) : hearing.case_title === item.name))
  .sort((a, b) => new Date(a.hearing_datetime) - new Date(b.hearing_datetime)))

/** The case's documents: files linked from My Briefcase first, then older attachments. */
export const caseDocuments = (item) => [...(item.briefcase_documents || []), ...(item.documents || [])]

/* ---------- Hearings ---------- */

const isStatus = (hearing, ...names) => names.includes(String(hearing.status || '').toLowerCase())

/** Still to come: today or later, and neither finished nor cancelled. */
export const isUpcoming = (hearing) => !isStatus(hearing, 'completed', 'cancelled', 'adjourned', 'postponed') && pakistanDateKey(hearing.hearing_datetime) >= pakistanToday()

/** The hearings the server cancels when a case is closed with "cancel". */
export const isFutureHearing = (hearing) => !isStatus(hearing, 'completed', 'cancelled') && new Date(hearing.hearing_datetime) > new Date()

export function hearingState(hearing) {
  if (isStatus(hearing, 'completed')) return ['Completed', 'low', 'check_circle']
  if (isStatus(hearing, 'cancelled')) return ['Cancelled', 'high', 'block']
  if (isStatus(hearing, 'adjourned', 'postponed')) return [hearing.status, 'medium', 'schedule']
  if (!isUpcoming(hearing)) return ['Outcome not recorded', 'medium', 'edit_note']
  return [hearing.status || 'Scheduled', 'new', 'event']
}

/** ["18", "Dec"] for the date tile. */
export function dayParts(value) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', day: '2-digit', month: 'short' }).formatToParts(new Date(value)).map(({ type, value: text }) => [type, text]))
  return [parts.day, parts.month.slice(0, 3)]
}
export const shortDay = (value) => (value ? dayParts(value).join(' ') : '')

export function daysAway(value) {
  const days = Math.round((new Date(`${pakistanDateKey(value)}T00:00:00Z`) - new Date(`${pakistanToday()}T00:00:00Z`)) / 86_400_000)
  if (days === 0) return 'today'
  if (days === 1) return 'tomorrow'
  return days > 0 ? `in ${days} days` : ''
}

export const hearingWhen = (hearing) => `${formatHearingDay(hearing.hearing_datetime)}, ${hearing.time_not_fixed ? 'time not fixed' : formatHearingTime(hearing)}`

/* ---------- History ---------- */

export const HISTORY_TYPES = ['Hearings', 'Tasks', 'Documents', 'Case Updates']
export function historyType(action) {
  if (action.startsWith('hearing_')) return 'Hearings'
  if (action.startsWith('task_')) return 'Tasks'
  return action.startsWith('document_') ? 'Documents' : 'Case Updates'
}
export const historyTab = (action) => (action.startsWith('note_') ? 'Notes' : historyType(action) === 'Case Updates' ? 'Overview' : historyType(action))
export function historyIcon(action) {
  if (/_deleted$/.test(action)) return 'delete'
  return { Hearings: 'gavel', Tasks: 'task_alt', Documents: 'description' }[historyType(action)]
    || { note_added: 'sticky_note_2', case_created: 'work', case_status_changed: 'flag', case_closed: 'lock', case_reopened: 'undo' }[action] || 'edit'
}

/** { stage: the day the case last entered it }, read from the case history. */
export function stageDates(item, entries = []) {
  const dates = { New: item.start_date || item.created_at }
  let reopened = ''
  for (const entry of [...entries].reverse()) {
    const stage = entry.metadata?.new_status
    if (stage) dates[stage] = entry.created_at
    if (entry.action === 'case_reopened') reopened = entry.created_at
  }
  if (!dates[item.status] && reopened) dates[item.status] = reopened
  if (item.end_date) dates.Closed = item.end_date
  return dates
}

/** "Today", "Yesterday" or "10 Dec 2026", to group a list by day. */
export function dayLabel(value) {
  const key = pakistanDateKey(value)
  if (key === pakistanToday()) return 'Today'
  if (key === pakistanDateKey(new Date(Date.now() - 86_400_000))) return 'Yesterday'
  return formatPakistanDate(value)
}
