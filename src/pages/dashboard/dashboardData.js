// Data for the practice dashboard. Everything is read from endpoints the app
// already uses; the charts are worked out here from those lists.

import { fetchWorkspaceAIUsage } from '../../services/aiUsageService'
import { fetchInvoiceSummary, fetchLiveInvoiceReport } from '../../services/billingService'
import { fetchBriefcaseFiles, fetchBriefcaseSummary } from '../../services/briefcaseService'
import { fetchClients } from '../../services/clientService'
import { fetchHearingCases, fetchHearings } from '../../services/hearingService'
import { fetchLawFirmTeamMembers } from '../../services/lawFirmService'
import { fetchCurrentAccount } from '../../services/paymentService'
import { fetchTasks } from '../../services/taskReminderService'
import { canAccessRoute, isFirmWorkspace } from '../../data/workspaceAccess'
import { pakistanDateKey, pakistanToday } from '../../utils/pakistanTime'

export const CASE_STAGES = ['New', 'Drafting', 'Filed', 'Under Hearing', 'Awaiting Order', 'Closed']
/** "Under Hearing" -> "under-hearing", for the colour class. */
export const stageIcons = {
  New: 'fiber_new', Drafting: 'edit_note', Filed: 'task', 'Under Hearing': 'gavel', 'Awaiting Order': 'hourglass_top', Closed: 'lock',
}
export const stageTone = (stage) => String(stage || '').toLowerCase().replace(/\s+/g, '-')
export const PRIORITIES = ['High', 'Medium', 'Low']

const noon = (key) => new Date(`${key}T12:00:00+05:00`)
export const addDays = (key, days) => pakistanDateKey(new Date(noon(key).getTime() + days * 86_400_000))

/** The Monday-to-Sunday date keys of the week that contains this day. */
export function weekOf(key) {
  const weekday = (noon(key).getUTCDay() + 6) % 7
  return Array.from({ length: 7 }, (_, index) => addDays(key, index - weekday))
}

/** The last six months as "YYYY-MM", oldest first. */
export function lastSixMonths(todayKey = pakistanToday()) {
  const [year, month] = todayKey.split('-').map(Number)
  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 6 + index, 1))
    return date.toISOString().slice(0, 7)
  })
}

const asList = (data) => (Array.isArray(data) ? data : data?.results || data?.items || [])

/** Which requests this user needs. A page they cannot open is never requested. */
export function dashboardRequests() {
  const can = canAccessRoute
  const today = pakistanToday()
  const requests = {
    cases: can('cases') && (() => fetchHearingCases({ archived: 'false' })),
    hearings: can('court-deadlines') && (() => fetchHearings({ from: weekOf(today)[0] })),
    tasks: can('calendar') && (() => fetchTasks({ open: 1 })),
    invoices: can('billing') && fetchInvoiceSummary,
    billing: can('billing') && (() => fetchLiveInvoiceReport({ date_from: `${lastSixMonths(today)[0]}-01`, currency: 'PKR' })),
    storage: can('documents') && fetchBriefcaseSummary,
    files: can('documents') && (() => fetchBriefcaseFiles().then(asList)),
    clients: can('clients') && (() => fetchClients({ page_size: 1 })),
    ai: fetchWorkspaceAIUsage,
    profile: can('settings') && fetchCurrentAccount,
    team: isFirmWorkspace() && can('team') && fetchLawFirmTeamMembers,
  }
  return Object.entries(requests).filter(([, load]) => load)
}

const FINISHED_HEARING = /completed|adjourned|postponed|cancel|disposed/i

/** A hearing that still needs the lawyer: ahead of them, or past with no outcome recorded. */
export const isOpenHearing = (hearing) => Boolean(hearing.requires_review) || !FINISHED_HEARING.test(hearing.status || '')

export const hearingDay = (hearing) => pakistanDateKey(hearing.hearing_datetime)
export const taskDay = (task) => String(task.due_date || '').slice(0, 10)

export function isOverdueTask(task) {
  if (typeof task.is_overdue === 'boolean') return task.is_overdue
  return Boolean(task.due_date) && taskDay(task) < pakistanToday()
}

/** Minutes until a hearing with a fixed time, or null. */
export function minutesUntil(hearing, now) {
  if (!hearing || hearing.time_not_fixed) return null
  const minutes = Math.round((new Date(hearing.hearing_datetime).getTime() - now) / 60_000)
  return Number.isFinite(minutes) ? minutes : null
}

/** How many cases were open at the end of each of the last six months. */
export function activeCaseTrend(cases) {
  return lastSixMonths().map((month) => cases.filter((item) => {
    const opened = String(item.start_date || item.created_at || '').slice(0, 7)
    if (!opened || opened > month) return false
    if (item.status !== 'Closed') return true
    return String(item.end_date || item.updated_at || '').slice(0, 7) > month
  }).length)
}

/** Billed and collected per month from the live invoice report. */
export function monthlyBilling(report) {
  const rows = Object.fromEntries(lastSixMonths().map((month) => [month, { month, billed: 0, collected: 0 }]))
  for (const invoice of report?.invoices || []) {
    const row = rows[String(invoice.invoice_date).slice(0, 7)]
    if (row && !/void/i.test(invoice.status || '')) row.billed += Number(invoice.total_amount) || 0
  }
  for (const entry of report?.revenue || []) {
    const row = rows[String(entry.period).slice(0, 7)]
    if (row) row.collected += Number(entry.amount) || 0
  }
  return Object.values(rows)
}

/** 1.67M, 620k, 950. */
export function compactNumber(value) {
  const amount = Number(value) || 0
  if (Math.abs(amount) >= 999_500) return `${(amount / 1e6).toFixed(2)}M`
  if (Math.abs(amount) >= 1000) return `${Math.round(amount / 1000)}k`
  return String(Math.round(amount))
}
