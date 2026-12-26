import { canAccessRoute } from '../../data/workspaceAccess'
import { pakistanToday } from '../../utils/pakistanTime'
import { clockTime, reminderMoments } from '../../utils/taskSchedule'
import { joinDots, plural } from '../clients/clientData'
import { addDays, shortDate } from '../hearing/hearingData'
import { TASK_TYPE_LABELS } from './taskOptions'

export const LIST = '/calendar'
export const editPath = (task) => `${LIST}/new?task=${task.id}&mode=edit`
export const can = { cases: () => canAccessRoute('cases'), hearings: () => canAccessRoute('court-deadlines') }

/* ---------- One task ---------- */

export const PRIORITIES = ['High', 'Medium', 'Low']
export const PRIORITY_ICONS = { High: 'keyboard_double_arrow_up', Medium: 'equal', Low: 'keyboard_arrow_down' }
/** Status → [chip tone, icon, colour name] */
export const STATUS_LOOK = {
  Overdue: ['high', 'error', 'red'], Pending: ['', 'radio_button_unchecked', 'grey'], 'In Progress': ['new', 'progress_activity', 'blue'],
  Scheduled: ['new', 'event', 'blue'], Completed: ['low', 'check_circle', 'green'],
}
export const STATUSES = Object.keys(STATUS_LOOK)

export const isDone = (task) => task.status === 'Completed'
export const isLate = (task) => task.status === 'Overdue'
export const statusOf = (task) => (STATUS_LOOK[task.status] ? task.status : 'Pending')
export const priorityOf = (task) => (PRIORITIES.includes(task.priority) ? task.priority : 'Medium')
export const typeOf = (task) => TASK_TYPE_LABELS[task.task_type] || task.task_type || 'General Task'
export const isPrep = (task) => task.task_type === 'hearing_prep'
export const isDeadline = (task) => ['filing_deadline', 'Court filing'].includes(task.task_type)
export const nameOf = (task) => task.title || 'Untitled task'
export const timeOf = (task) => String(task.due_time || '').slice(0, 5)
export const matterOf = (task) => task.case_name || task.client_name || ''
export const lawyerOf = (task) => task.lawyer_name || 'No lawyer assigned'
export const peopleOf = (task) => [...new Set([task.lawyer_name, task.support_name].filter(Boolean))].join(', ')
export const daysBetween = (from, to) => Math.round((new Date(`${to}T00:00:00Z`) - new Date(`${from}T00:00:00Z`)) / 86_400_000)

/** "Fri 18 Dec", with the year only when it is not this one. */
export function dayText(key) {
  const [text, year] = [shortDate(key).replace(',', ''), String(key).slice(0, 4)]
  return year === pakistanToday().slice(0, 4) ? text : `${text} ${year}`
}

/** "Today, 1:00 PM", "Fri 18 Dec, 5:00 PM", "14 Dec · 3 days late" */
export function dueText(task) {
  const today = pakistanToday()
  const day = task.due_date
  if (!day) return 'No due date'
  if (isLate(task)) {
    const late = daysBetween(day, today)
    return `${dayText(day).split(' ').slice(1).join(' ')} · ${late === 1 ? 'yesterday' : `${plural(late, 'day')} late`}`
  }
  const word = day === today ? 'Today' : day === addDays(today, 1) ? 'Tomorrow' : dayText(day)
  return [word, clockTime(task.due_time)].filter(Boolean).join(', ')
}

/** "in 1 h 40 min", only for a time today that is still to come. */
export function timeLeft(task, now = new Date()) {
  if (isDone(task) || !timeOf(task) || task.due_date !== pakistanToday()) return ''
  const minutes = Math.round((new Date(`${task.due_date}T${timeOf(task)}:00+05:00`) - now) / 60_000)
  if (minutes <= 0) return 'time has passed'
  const [hours, rest] = [Math.floor(minutes / 60), minutes % 60]
  return `in ${[hours && `${hours} h`, rest && `${rest} min`].filter(Boolean).join(' ')}`
}

/* ---------- Lists ---------- */

const dueKey = (task) => `${task.due_date || '9999'} ${timeOf(task) || '00:00'}`
export const byDue = (a, b) => dueKey(a).localeCompare(dueKey(b)) || a.id - b.id
const text = (pick) => (a, b) => (!pick(a)) - (!pick(b)) || pick(a).localeCompare(pick(b), undefined, { numeric: true, sensitivity: 'base' }) || byDue(a, b)
const rank = (list, pick) => (a, b) => list.indexOf(pick(a)) - list.indexOf(pick(b)) || byDue(a, b)
/** Column → [heading, order] */
export const SORTS = {
  title: ['Task', text(nameOf)],
  case: ['Related case', text((task) => task.case_number || matterOf(task))],
  due: ['Due', byDue],
  type: ['Type', text(typeOf)],
  priority: ['Priority', rank(PRIORITIES, priorityOf)],
  status: ['Status', rank(['Overdue', 'In Progress', 'Pending', 'Scheduled', 'Completed'], statusOf)],
}

/** Overdue first, then by due date; finished work of other days comes last. */
export function taskGroups(tasks) {
  const today = pakistanToday()
  const rows = [...tasks].sort(byDue)
  const isToday = (task) => task.due_date === today
  return [
    { key: 'overdue', label: 'Overdue', tone: 'red', rows: rows.filter(isLate) },
    { key: 'today', label: `Today · ${shortDate(today)}`, tone: 'blue', rows: rows.filter((task) => isToday(task) && !isLate(task)).sort((a, b) => isDone(a) - isDone(b) || byDue(a, b)) },
    { key: 'upcoming', label: 'Upcoming', tone: 'grey', rows: rows.filter((task) => !isToday(task) && !isLate(task) && !isDone(task)) },
    { key: 'done', label: 'Completed', tone: 'green', rows: rows.filter((task) => !isToday(task) && isDone(task)).reverse() },
  ].filter((group) => group.rows.length)
}

/* ---------- Reminders ---------- */

const ONE_TIME = { 'same day': 0, '1 day before': 1, '3 days before': 3, '7 days before': 7 }
const RECURRING = ['daily', 'weekly', 'monthly']
const lower = (value) => String(value || '').trim().toLowerCase()

/** A reminder that repeats is kept in "reminder"; tasks of the old app have it in "repeat". */
export const repeatOf = (task) => [lower(task.reminder), lower(task.repeat)].find((value) => RECURRING.includes(value)) || 'none'
/** Days before the due date, the earliest reminder first. */
export function offsetsOf(task) {
  if (repeatOf(task) !== 'none' || lower(task.reminder) === 'none') return []
  if (task.reminders?.length) return [...task.reminders].sort((a, b) => b - a)
  if (lower(task.reminder) === 'custom') return task.custom_reminder_days == null ? [] : [task.custom_reminder_days]
  return [ONE_TIME[lower(task.reminder)] ?? 1]
}
export const offsetText = (days) => (days === 0 ? 'on due date' : `${plural(days, 'day')} before`)
/** When each reminder goes out: [{ daysBefore, at, past }] */
export const momentsOf = (offsets, dueDate, dueTime) => offsets.flatMap((days) => reminderMoments({ dueDate, dueTime, reminder: 'custom', customReminderDays: days }))

/** What to send for one-time reminders, or for one that repeats. An empty "reminders" list clears an earlier one. */
export function scheduleBody(offsets, repeat = 'none') {
  if (repeat !== 'none') return { reminder: repeat, reminders: [], custom_reminder_days: null, repeat: 'none' }
  const base = { repeat: 'none', custom_reminder_days: null, reminders: [] }
  if (!offsets.length) return { ...base, reminder: 'none' }
  if (offsets.length > 1) return { ...base, reminder: 'multiple', reminders: offsets }
  const name = Object.keys(ONE_TIME).find((key) => ONE_TIME[key] === offsets[0])
  return name ? { ...base, reminder: name } : { ...base, reminder: 'custom', custom_reminder_days: offsets[0] }
}

/** A new due date. When every reminder would already be over, one on the due date takes its place. */
export function rescheduleBody(task, date) {
  const moments = momentsOf(offsetsOf(task), date, timeOf(task))
  if (!moments.length || moments.some((moment) => !moment.past)) return { due_date: date }
  const onDay = momentsOf([0], date, timeOf(task)).filter((moment) => !moment.past)
  return { due_date: date, ...scheduleBody(onDay.length ? [0] : []) }
}

export function remindersText(task) {
  const repeat = repeatOf(task)
  if (repeat !== 'none') return `${repeat[0].toUpperCase()}${repeat.slice(1)}, until the due date`
  const line = joinDots(...offsetsOf(task).map(offsetText))
  return line ? line[0].toUpperCase() + line.slice(1) : 'No reminder'
}

/** Why a card cannot be dropped in a column, or "" when it can. */
export function dropProblem(task, status) {
  if (status === 'Overdue') return 'A task becomes overdue by itself when its due date passes.'
  if (isLate(task) && status !== 'Completed') return 'This task stays overdue until it is done or has a new due date.'
  return ''
}
