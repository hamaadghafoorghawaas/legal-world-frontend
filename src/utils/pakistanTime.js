// Hearing dates and times are Pakistan court times. The API returns them with
// the +05:00 offset; these helpers show them in Asia/Karachi whatever time zone
// the browser is in, and build values to send back with the same offset.

import { formatDate } from './datePreferences'

export const PAKISTAN_TIME_ZONE = 'Asia/Karachi'

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

const parts = (date) => Object.fromEntries(
  new Intl.DateTimeFormat('en-GB', {
    timeZone: PAKISTAN_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date).map(({ type, value }) => [type, value]),
)

// A date-only value ("2026-12-14") is a calendar day already: never shift it.
const toDate = (value) => {
  if (!value) return null
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  const text = String(value)
  const date = new Date(DATE_ONLY.test(text) ? `${text}T12:00:00+05:00` : text)
  return Number.isNaN(date.getTime()) ? null : date
}

/** "YYYY-MM-DD" of the Pakistan calendar day, for grouping and date inputs. */
export function pakistanDateKey(value) {
  const date = toDate(value)
  if (!date) return ''
  const { year, month, day } = parts(date)
  return `${year}-${month}-${day}`
}

/** "HH:mm" (24h) in Pakistan time, for time inputs. */
export function pakistanTimeValue(value) {
  if (!value || DATE_ONLY.test(String(value))) return ''
  const date = toDate(value)
  if (!date) return ''
  const { hour, minute } = parts(date)
  return `${hour}:${minute}`
}

/** Today's Pakistan calendar day as "YYYY-MM-DD". */
export function pakistanToday() {
  return pakistanDateKey(new Date())
}

// The years a hearing or a task can be in. The server applies the same ranges
// (hearing/serializers.py and task_reminder/overdue.py).
const FIRST_HEARING_YEAR = 1947
const FIRST_TASK_YEAR = 2000
const lastYear = () => Number(pakistanToday().slice(0, 4)) + 10
const rangeFrom = (first) => ({ min: `${first}-01-01`, max: `${lastYear()}-12-31` })
function yearError(date, first) {
  const year = Number(String(date || '').split('-')[0])
  return !date || (year >= first && year <= lastYear()) ? '' : `Check the year: it must be between ${first} and ${lastYear()}`
}
/** For the min and max of a date field. */
export const hearingDateRange = () => rangeFrom(FIRST_HEARING_YEAR)
export const taskDateRange = () => rangeFrom(FIRST_TASK_YEAR)
/** Why this "YYYY-MM-DD" cannot be used ('' when it can). Catches mistakes such as 0202. */
export const hearingDateError = (date) => yearError(date, FIRST_HEARING_YEAR)
export const taskDateError = (date) => yearError(date, FIRST_TASK_YEAR)

/** The Pakistan calendar day in the user's date format ("14 Dec 2026" by default). */
export function formatPakistanDate(value, fallback = '--') {
  return formatDate(value, fallback, { timeZone: PAKISTAN_TIME_ZONE })
}

/** "9:00 PM". */
export function formatPakistanTime(value, fallback = '') {
  const date = toDate(value)
  if (!date || DATE_ONLY.test(String(value))) return fallback
  return new Intl.DateTimeFormat('en-US', { timeZone: PAKISTAN_TIME_ZONE, hour: 'numeric', minute: '2-digit' }).format(date)
}

/** "14 Dec 2026, 9:00 PM". */
export function formatPakistanDateTime(value, fallback = '--') {
  const date = toDate(value)
  if (!date) return value || fallback
  const time = formatPakistanTime(value)
  return time ? `${formatPakistanDate(date)}, ${time}` : formatPakistanDate(date)
}

/**
 * A Pakistan date and time ("2026-12-14", "21:00") as an ISO value with the
 * +05:00 offset, so the server stores exactly what was typed.
 */
export function pakistanDateTimeValue(dateValue, timeValue = '00:00') {
  if (!dateValue) return ''
  const time = String(timeValue || '00:00').slice(0, 5)
  return `${dateValue}T${time}:00+05:00`
}

/** "Fri 11 Dec": weekday and date in Pakistan time. */
export function formatPakistanDayDate(value, fallback = '') {
  const date = toDate(value)
  if (!date) return fallback
  const { weekday, day, month } = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: PAKISTAN_TIME_ZONE, weekday: 'short', day: 'numeric', month: 'short' })
      .formatToParts(date).map(({ type, value: part }) => [type, part]),
  )
  return `${weekday} ${day} ${month}`
}

/**
 * One way to show a hearing everywhere (list, grid, case tab, details,
 * dashboard, client): "Mon 14 Dec 2026", "9:30 AM", "Mon 14 Dec 2026, 9:30 AM",
 * all in Pakistan time, and "Time not fixed" for date-only hearings.
 */
export function formatHearingDay(value, fallback = '—') {
  const date = toDate(value)
  if (!date) return fallback
  const { weekday, day, month, year } = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: PAKISTAN_TIME_ZONE, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
      .formatToParts(date).map(({ type, value: part }) => [type, part]),
  )
  return `${weekday} ${day} ${month} ${year}`
}

export function formatHearingTime(hearing, fallback = 'Time pending') {
  if (hearing?.time_not_fixed) return 'Time not fixed'
  return formatPakistanTime(hearing?.hearing_datetime) || fallback
}

export function formatHearingDateTime(hearing, fallback = '—') {
  const day = formatHearingDay(hearing?.hearing_datetime, '')
  if (!day) return fallback
  return hearing?.time_not_fixed ? `${day} · Time not fixed` : `${day}, ${formatHearingTime(hearing, '')}`.replace(/, $/, '')
}

/** The hearing's own court (saved from the case's court when none was given). */
export function hearingCourt(hearing, fallback = 'Court not specified') {
  return String(hearing?.court_forum || '').trim() || fallback
}

/**
 * The one rule for counting a day's or week's hearings, on the Dashboard and in Hearings & Calendar.
 * A hearing keeps its place on its day once it is completed or adjourned; a cancelled or postponed one does not take place then.
 */
export const countsOnItsDay = (hearing) => !['Cancelled', 'Postponed'].includes(hearing.status)
