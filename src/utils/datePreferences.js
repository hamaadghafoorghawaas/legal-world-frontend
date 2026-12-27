// The signed-in user's date format and time zone (Settings > Preferences).
// Every module formats dates through formatDate / formatDateTime so a change
// of format shows everywhere. The choice is cached in localStorage so the
// first render already uses it, and refreshed from /account/settings/.

import { baseUrl, isLoggedIn } from '../@utils/constants'

export const DATE_FORMAT_OPTIONS = ['DD MMM YYYY', 'DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD']
export const TIME_ZONE_OPTIONS = [
  ['Asia/Karachi', 'Pakistan Time (PKT, UTC+05:00)', 'PKT'],
  ['UTC', 'Coordinated Universal Time (UTC)', 'UTC'],
]
export const PREFERENCES_CHANGED_EVENT = 'legal-world-preferences-change'

const STORAGE_KEY = 'legal_world_date_preferences'
const DEFAULTS = { date_format: 'DD MMM YYYY', timezone: 'Asia/Karachi' }
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

function sanitize(values = {}) {
  return {
    date_format: DATE_FORMAT_OPTIONS.includes(values.date_format) ? values.date_format : DEFAULTS.date_format,
    timezone: TIME_ZONE_OPTIONS.some(([zone]) => zone === values.timezone) ? values.timezone : DEFAULTS.timezone,
  }
}

let current = (() => {
  try {
    return sanitize(JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '{}'))
  } catch {
    return { ...DEFAULTS }
  }
})()

export function getDatePreferences() {
  return current
}

export function setDatePreferences(values) {
  const next = sanitize({ ...current, ...values })
  const changed = next.date_format !== current.date_format || next.timezone !== current.timezone
  current = next
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Storage can be unavailable (private mode); the in-memory value still applies.
  }
  if (changed) window.dispatchEvent(new Event(PREFERENCES_CHANGED_EVENT))
  return next
}

/** Fetch the saved preferences once a user is signed in. */
export async function loadDatePreferences() {
  const token = isLoggedIn()
  if (!token) return current
  try {
    const response = await fetch(`${baseUrl}/account/settings/`, { headers: { Authorization: `Bearer ${token}` } })
    if (!response.ok) return current
    return setDatePreferences(await response.json())
  } catch {
    return current
  }
}

export function timeZoneLabel(zone = current.timezone) {
  return TIME_ZONE_OPTIONS.find(([value]) => value === zone)?.[2] || zone
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

// "26 Jun 2026" (a day label the API stores as text) -> "2026-06-26", so it is
// read as a calendar day rather than midnight in the browser's time zone.
function normalizeDayLabel(value) {
  const match = typeof value === 'string' && value.trim().match(/^(\d{1,2}) ([A-Za-z]{3})[a-z]* (\d{4})$/)
  if (!match) return value
  const month = MONTHS.indexOf(match[2].toLowerCase())
  return month < 0 ? value : `${match[3]}-${String(month + 1).padStart(2, '0')}-${match[1].padStart(2, '0')}`
}

// A date-only value ("2026-12-14") is already a calendar day: never shift it.
function toDate(value) {
  if (value === null || value === undefined || value === '') return null
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  const text = String(value)
  const date = new Date(DATE_ONLY.test(text) ? `${text}T12:00:00+05:00` : text)
  return Number.isNaN(date.getTime()) ? null : date
}

function dateParts(date, timeZone) {
  return Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone, day: '2-digit', month: 'short', year: 'numeric' })
      .formatToParts(date).map(({ type, value }) => [type, value]),
  )
}

function monthNumber(date, timeZone) {
  return new Intl.DateTimeFormat('en-GB', { timeZone, month: '2-digit' }).format(date)
}

function applyFormat(date, timeZone, dateFormat) {
  const { day, month, year } = dateParts(date, timeZone)
  const mm = monthNumber(date, timeZone)
  switch (dateFormat) {
    case 'DD/MM/YYYY': return `${day}/${mm}/${year}`
    case 'MM/DD/YYYY': return `${mm}/${day}/${year}`
    case 'YYYY-MM-DD': return `${year}-${mm}-${day}`
    default: return `${day} ${month} ${year}`
  }
}

/**
 * A date in the user's format. Date-only values are shown as the same day.
 * Pass { timeZone } to pin a zone (hearings are always Pakistan court time).
 */
export function formatDate(value, fallback = '--', { timeZone, preferences = current } = {}) {
  value = normalizeDayLabel(value)
  const date = toDate(value)
  if (!date) return value ? String(value) : fallback
  const prefs = sanitize(preferences)
  const zone = DATE_ONLY.test(String(value)) ? 'Asia/Karachi' : timeZone || prefs.timezone
  return applyFormat(date, zone, prefs.date_format)
}

/** True once a calendar day ("18 Dec 2026" or "2026-12-18") is over in Pakistan. */
export function isPastDay(value) {
  const date = toDate(normalizeDayLabel(value))
  const key = (day) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' }).format(day)
  return Boolean(date) && key(date) < key(new Date())
}

/** "5:35 PM" in the user's zone (or { timeZone }). Empty for date-only values. */
export function formatTime(value, fallback = '', { timeZone, preferences = current } = {}) {
  const date = toDate(value)
  if (!date || DATE_ONLY.test(String(value))) return fallback
  return new Intl.DateTimeFormat('en-US', { timeZone: timeZone || sanitize(preferences).timezone, hour: '2-digit', minute: '2-digit', hour12: true }).format(date)
}

/** Date and time, e.g. "09 Dec 2026, 5:35 PM". { withZone: true } adds "PKT"/"UTC". */
export function formatDateTime(value, fallback = '--', { timeZone, withZone = false, preferences = current } = {}) {
  const date = toDate(value)
  if (!date) return value ? String(value) : fallback
  const options = { timeZone, preferences }
  const time = formatTime(value, '', options)
  if (!time) return formatDate(value, fallback, options)
  const text = `${formatDate(date, fallback, options)}, ${time}`
  return withZone ? `${text} ${timeZoneLabel(timeZone || sanitize(preferences).timezone)}` : text
}
