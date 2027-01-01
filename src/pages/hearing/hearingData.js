import { canAccessRoute } from '../../data/workspaceAccess'
import { fetchHearings } from '../../services/hearingService'
import { fetchTasks } from '../../services/taskReminderService'
import { hearingCaseTitle } from '../../utils/hearingCaseTitle'
import { formatHearingDay, formatHearingTime, hearingCourt, pakistanDateKey, pakistanTimeValue, pakistanToday } from '../../utils/pakistanTime'
import { joinDots } from '../clients/clientData'
import { caseClient, fetchCases } from '../case-management/caseData'
import { addDays, weekOf } from '../dashboard/dashboardData'

export { addDays, weekOf }

export const PURPOSES = ['Notice', 'Arguments', 'Evidence', 'Order', 'Bail', 'Reconciliation', 'Adjournment']
export const REMINDERS = ['Same day', '1 day before', '3 days before', '7 days before']
export const reminderDays = (text) => Number.parseInt(text, 10) || 0
export const splitReminders = (text) => REMINDERS.filter((item) => String(text || '').split(',').some((part) => part.trim() === item))

const PURPOSES_KEY = 'legal-world-hearing-purposes'
/** Purposes the user added; they are kept in this browser. */
export function ownPurposes() {
  try {
    const stored = JSON.parse(localStorage.getItem(PURPOSES_KEY) || '[]')
    return Array.isArray(stored) ? stored.map((text) => String(text || '').trim()).filter(Boolean) : []
  } catch {
    return []
  }
}
export const saveOwnPurpose = (text) => localStorage.setItem(PURPOSES_KEY, JSON.stringify([...ownPurposes(), text]))
export const allPurposes = (...extra) => [...new Set([...PURPOSES, ...ownPurposes(), ...extra].filter(Boolean))]

/* ---------- One hearing ---------- */

export const caseName = (hearing) => hearingCaseTitle(hearing) || 'Untitled hearing'
export const caseNumber = (hearing) => hearing.case_number || hearing.case_detail?.case_number || ''
export const dayOf = (hearing) => pakistanDateKey(hearing.hearing_datetime)
export const benchLine = (hearing) => joinDots(hearing.bench, hearing.judge_bench_officer)
export const lawyerOf = (hearing) => hearing.appearing_lawyer?.name || hearing.lawyer || ''
export const isResolved = (hearing) => ['Completed', 'Adjourned', 'Postponed', 'Cancelled'].includes(hearing.status)
/** On a later Pakistan day. Courts can call a case before its listed time, so a hearing of today is not "later". */
export const isLater = (hearing) => dayOf(hearing) > pakistanToday()
/** Its court time is over; without a fixed time, its day is. */
export const hasPassed = (hearing) => (hearing.time_not_fixed ? dayOf(hearing) < pakistanToday() : new Date(hearing.hearing_datetime) < new Date())
/** Dealt with, and its day has come: it can have a result. */
export const isHeard = (hearing) => isResolved(hearing) && hearing.status !== 'Cancelled' && !isLater(hearing)
export const byTime = (a, b) => new Date(a.hearing_datetime) - new Date(b.hearing_datetime)
export const minutesOf = (hearing) => {
  const [hour, minute] = pakistanTimeValue(hearing.hearing_datetime).split(':').map(Number)
  return hour * 60 + minute
}

/** [label, chip tone, icon, colour name in the calendar] */
export function chipOf(hearing) {
  if (hearing.requires_review) return ['Past - review', 'medium', 'history', 'review']
  if (hearing.status === 'Completed') return ['Completed', 'low', 'check_circle', 'done']
  if (hearing.status === 'Cancelled') return ['Cancelled', 'high', 'block', 'cancelled']
  if (isResolved(hearing)) return [hearing.status, 'medium', 'schedule', 'done']
  return [hearing.status || 'Scheduled', 'new', 'event', 'scheduled']
}

/** "Thu, 17 Dec 2026" */
export const longDay = (value) => formatHearingDay(value).replace(' ', ', ')
/** "Thu, 17 Dec" */
export const shortDate = (value) => longDay(value).replace(/ \d{4}$/, '')
export const timeText = (hearing) => formatHearingTime(hearing)

export function dayWord(key) {
  const today = pakistanToday()
  if (key === today) return 'Today'
  if (key === addDays(today, 1)) return 'Tomorrow'
  return key === addDays(today, -1) ? 'Yesterday' : ''
}

/** "3 weeks from today", for a date the user is choosing. */
export function fromToday(key) {
  const days = Math.round((new Date(`${key}T00:00:00Z`) - new Date(`${pakistanToday()}T00:00:00Z`)) / 86_400_000)
  if (!Number.isFinite(days)) return ''
  if (dayWord(key)) return dayWord(key)
  const count = Math.abs(days)
  const text = count % 7 === 0 ? `${count / 7} ${count === 7 ? 'week' : 'weeks'}` : `${count} days`
  return days > 0 ? `${text} from today` : `${text} ago`
}

/** For a hearing that is dealt with: "Heard 3 days ago", or its date when it was not, or not yet, held. */
export function heldText(hearing) {
  const day = dayOf(hearing)
  if (hearing.status === 'Completed' ? !isLater(hearing) : hearing.status === 'Adjourned' && hasPassed(hearing)) return `Heard ${fromToday(day).toLowerCase()}`
  const date = longDay(hearing.hearing_datetime)
  return hearing.status === 'Completed' ? `Scheduled for ${date}, not held yet` : `Was scheduled for ${date}`
}

/* ---------- Result ---------- */

/** What can happen at a hearing. The type is written at the start of the order note. */
export const RESULTS = ['Adjourned', 'Evidence recorded', 'Arguments heard', 'Order reserved', 'Order passed', 'Disposed of', 'Not taken up']
export const resultStatus = (type) => (['Adjourned', 'Not taken up'].includes(type) ? 'Adjourned' : 'Completed')
export const resultText = (type, note) => [type, note.trim()].filter(Boolean).join(' — ')
export function parseResult(outcome) {
  const text = String(outcome || '').trim()
  const type = RESULTS.find((name) => text === name || text.startsWith(`${name} — `)) || ''
  return { type, note: type ? text.slice(type.length + 3) : text }
}
export const resultLine = (hearing) => {
  const { type, note } = parseResult(hearing.outcome)
  return type || note
}

/* ---------- Lists ---------- */

/** What needs the user first, then by date. */
export function timeGroups(hearings) {
  const today = pakistanToday()
  const rows = [...hearings].sort(byTime)
  const later = rows.filter((hearing) => !hearing.requires_review)
  return [
    { key: 'review', label: 'Needs result', tone: 'amber', rows: rows.filter((hearing) => hearing.requires_review).reverse() },
    { key: 'today', label: `Today · ${shortDate(today)}`, tone: 'blue', rows: later.filter((hearing) => dayOf(hearing) === today) },
    { key: 'upcoming', label: 'Upcoming', tone: 'blue', rows: later.filter((hearing) => dayOf(hearing) > today) },
    { key: 'past', label: 'Past', tone: '', rows: later.filter((hearing) => dayOf(hearing) < today).reverse() },
  ].filter((group) => group.rows.length)
}

export const resultGroups = (hearings) => {
  const rows = [...hearings].sort(byTime).reverse()
  return [
    { key: 'review', label: 'Needs result', tone: 'amber', rows: rows.filter((hearing) => hearing.requires_review) },
    { key: 'recorded', label: 'Recorded', tone: 'green', rows: rows.filter((hearing) => !hearing.requires_review) },
  ].filter((group) => group.rows.length)
}

export function groupsBy(hearings, nameOf, toneOf = () => '') {
  const groups = new Map()
  for (const hearing of [...hearings].sort(byTime)) {
    const name = nameOf(hearing)
    groups.set(name, [...(groups.get(name) || []), hearing])
  }
  return [...groups].map(([label, rows]) => ({ key: label, label, tone: toneOf(label), rows })).sort((a, b) => b.rows.length - a.rows.length || a.label.localeCompare(b.label))
}

/** Open hearings of different cases at exactly the same time. */
export function clashIds(hearings) {
  const slots = new Map()
  for (const hearing of hearings) {
    if (hearing.time_not_fixed || ['Completed', 'Cancelled'].includes(hearing.status)) continue
    const slot = new Date(hearing.hearing_datetime).getTime()
    slots.set(slot, [...(slots.get(slot) || []), hearing.id])
  }
  return new Set([...slots.values()].filter((ids) => ids.length > 1).flat())
}

/** The five busiest courts have a colour of their own, the same one on every part of the page. */
export function courtTones(hearings) {
  const names = groupsBy(hearings, (hearing) => hearingCourt(hearing)).map((group) => group.label).filter((name) => name !== 'Court not specified').slice(0, 5)
  // Colours go by each court's first hearing, so a new hearing does not swap them.
  const first = new Map(names.map((name) => [name, Math.min(...hearings.filter((hearing) => hearingCourt(hearing) === name).map((hearing) => hearing.id))]))
  names.sort((a, b) => first.get(a) - first.get(b))
  return (court) => (names.includes(court) ? `c${names.indexOf(court) + 1}` : 'other')
}

/* ---------- Calendar ---------- */

export const monthOf = (key) => key.slice(0, 7)
export function moveMonth(key, step) {
  const [year, month, day] = key.split('-').map(Number)
  const last = new Date(Date.UTC(year, month + step, 0)).getUTCDate()
  return new Date(Date.UTC(year, month - 1 + step, Math.min(day, last))).toISOString().slice(0, 10)
}
/** Whole weeks, Monday first, that cover the month. */
export function monthDays(key) {
  const first = weekOf(`${monthOf(key)}-01`)[0]
  const last = weekOf(addDays(`${monthOf(moveMonth(`${monthOf(key)}-01`, 1))}-01`, -1))[6]
  const days = []
  for (let day = first; day <= last; day = addDays(day, 1)) days.push(day)
  return days
}
export const monthLabel = (key) => new Date(`${monthOf(key)}-15T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
/** "14 – 20 Dec 2026" */
export function rangeLabel(from, to) {
  const [day, month, year] = formatHearingDay(from).split(' ').slice(1)
  const [toDay, toMonth, toYear] = formatHearingDay(to).split(' ').slice(1)
  return `${day}${month === toMonth ? '' : ` ${month}`}${year === toYear ? '' : ` ${year}`} – ${toDay} ${toMonth} ${toYear}`
}

/* ---------- Requests ---------- */

export const can = { cases: () => canAccessRoute('cases'), tasks: () => canAccessRoute('calendar') }
export const isOpenTask = (task) => task.status !== 'Completed'

/** Case id → client name. A hearing itself only carries the client's number. */
export async function loadClientNames() {
  const lists = await Promise.all([fetchCases(false), fetchCases(true)])
  return new Map(lists.flat().map((item) => [String(item.id), caseClient(item)]))
}
export const loadPreparation = () => fetchTasks({ task_type: 'hearing_prep', open: 1 })
export const loadHearings = () => fetchHearings()
/** Preparation is due the day before the hearing, or today when that has passed. */
export const prepDay = (key) => [addDays(key, -1), pakistanToday()].sort().at(-1)
