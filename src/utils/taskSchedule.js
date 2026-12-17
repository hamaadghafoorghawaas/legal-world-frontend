// When a task's reminders will be sent, worked out the same way as the server
// (task_reminder/models.py): Pakistan time, at the due time or 9:00 AM.

const ONE_TIME_OFFSETS = { 'same day': [0], '1 day before': [1], '3 days before': [3], '7 days before': [7], multiple: [3, 1, 0] }
const RECURRING = new Set(['daily', 'weekly', 'monthly'])

function pakistanMoment(dueDate, dueTime, daysBefore) {
  const [year, month, day] = dueDate.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day - daysBefore))
  const iso = date.toISOString().slice(0, 10)
  return new Date(`${iso}T${dueTime || '09:00'}:00+05:00`)
}

/** Today's date in Pakistan, as YYYY-MM-DD. */
export function pakistanToday(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

/** The due date is before today, or today at a time that has passed. */
export function isPastDue(dueDate, dueTime, now = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate || '')) return false
  const today = pakistanToday(now)
  if (dueDate < today) return true
  return dueDate === today && Boolean(dueTime) && pakistanMoment(dueDate, dueTime, 0) <= now
}

/**
 * The one-time reminders for a schedule, each with whether it has passed.
 * Recurring and "none" schedules return [].
 */
export function reminderMoments({ dueDate, dueTime, reminder, customReminderDays }, now = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate || '')) return []
  const schedule = String(reminder || '').toLowerCase()
  if (schedule === 'none' || RECURRING.has(schedule)) return []
  let offsets = ONE_TIME_OFFSETS[schedule]
  if (schedule === 'custom') offsets = customReminderDays === '' || customReminderDays == null ? [] : [Number(customReminderDays)]
  return (offsets || [1]).map((daysBefore) => {
    const at = pakistanMoment(dueDate, dueTime, daysBefore)
    return { daysBefore, at, past: at <= now }
  })
}

// Every task date in the app reads "10 Dec 2026" or "10 Dec 2026, 10:30 AM",
// in Pakistan time, whatever the browser's own date settings.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "10:30 AM" from "10:30" or "10:30:00". */
export function clockTime(value) {
  const match = /^(\d{1,2}):(\d{2})/.exec(value || '')
  if (!match) return ''
  const hours = Number(match[1])
  return `${hours % 12 || 12}:${match[2]} ${hours < 12 ? 'AM' : 'PM'}`
}

/** "10 Dec 2026" from "2026-12-10" (or the date part of a longer string). */
export function dayMonthYear(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value || '')
  return match ? `${Number(match[3])} ${MONTHS[Number(match[2]) - 1]} ${match[1]}` : ''
}

/** "10 Dec 2026, 10:30 AM" for a moment, in Pakistan time. */
export function dayMonthYearTime(date) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Karachi', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true,
  }).formatToParts(date).map(({ type, value }) => [type, value]))
  return `${parts.day} ${String(parts.month).slice(0, 3)} ${parts.year}, ${parts.hour}:${parts.minute} ${String(parts.dayPeriod || '').toUpperCase()}`
}

/** A task's due date and time: "10 Dec 2026, 10:30 AM", or "10 Dec 2026" with no time. */
export function taskDueLabel(dueDate, dueTime) {
  const day = dayMonthYear(dueDate)
  if (!day) return ''
  const time = clockTime(dueTime)
  return time ? `${day}, ${time}` : day
}

/** "Thu, 10 Dec 2026" for calendar headings. */
export function weekdayDayMonthYear(value) {
  const day = dayMonthYear(value)
  if (!day) return ''
  const [year, month, date] = String(value).slice(0, 10).split('-').map(Number)
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(Date.UTC(year, month - 1, date)).getUTCDay()]
  return `${weekday}, ${day}`
}
