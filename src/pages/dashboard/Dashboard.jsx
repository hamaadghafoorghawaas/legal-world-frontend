import { formatHearingDay, formatHearingTime, formatPakistanDayDate, pakistanToday } from '../../utils/pakistanTime'
import { hearingCaseTitle } from '../../utils/hearingCaseTitle'
import {
  BarChart3,
  BadgeDollarSign,
  Bot,
  BriefcaseBusiness,
  CalendarClock,
  ChevronRight,
  CheckCircle2,
  Crown,
  FileText,
  Folder,
  Gavel,
  Info,
  MessageSquareText,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  UsersRound,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import { Badge } from '../../components/UI'
import { fetchClients } from '../../services/clientService'
import { fetchBriefcaseSummary } from '../../services/briefcaseService'
import { fetchInvoiceSummary } from '../../services/billingService'
import { fetchConflictDashboard } from '../../services/conflictCheckService'
import { fetchHearingDashboard, fetchHearings } from '../../services/hearingService'
import { fetchSupportDashboard } from '../../services/supportService'
import { fetchTaskDashboard, fetchTasks } from '../../services/taskReminderService'
import { fetchWorkspaceAIUsage } from '../../services/aiUsageService'
import { fetchLawFirmTeamMembers } from '../../services/lawFirmService'
import {
  canAccessRoute,
  formatNumber,
  formatTokens,
  getCurrentWorkspace,
  getSubscriptionDetails,
  getUsageLimitRows,
  getWorkspaceHeaderLabel,
  isFirmWorkspace,
  isSuperAdminWorkspace,
} from '../../data/workspaceAccess'

const formatMoney = (value) => {
  const amount = Number(value)
  if (!Number.isFinite(amount)) return value || 'PKR 0'
  return `PKR ${new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 }).format(amount)}`
}

const formatCount = (value) => {
  const amount = Number(value)
  if (!Number.isFinite(amount)) return value || '0'
  return formatNumber(amount)
}

const formatClockTime = (value) => {
  const match = String(value || '').trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/)
  if (!match) return ''
  const hours = Number(match[1])
  const minutes = match[2]
  if (!Number.isFinite(hours) || hours > 23) return ''
  const suffix = hours >= 12 ? 'PM' : 'AM'
  const displayHours = hours % 12 || 12
  return `${displayHours}:${minutes} ${suffix}`
}

const GIGABYTE_IN_BYTES = 1024 ** 3

const toFiniteNumber = (value) => {
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

const toGigabytes = (value) => {
  const number = toFiniteNumber(value)
  if (number === null) return null
  return number > 1024 ? number / GIGABYTE_IN_BYTES : number
}

const storageLabelToGigabytes = (value) => {
  const match = String(value || '').trim().match(/^([\d.]+)\s*(B|KB|MB|GB|TB)$/i)
  if (!match) return null
  const amount = Number(match[1])
  if (!Number.isFinite(amount)) return null
  const units = { b: 1 / GIGABYTE_IN_BYTES, kb: 1 / (1024 ** 2), mb: 1 / 1024, gb: 1, tb: 1024 }
  return amount * units[match[2].toLowerCase()]
}

const usagePercent = (used, limit) => (
  typeof used === 'number' && typeof limit === 'number' && limit > 0
    ? `${Math.min(Math.round((used / limit) * 100), 100)}%`
    : ''
)

const DASHBOARD_CACHE_MS = 0
let dashboardRequest = null
let dashboardCache = null
let dashboardCacheExpiresAt = 0

const safeDashboardFetch = async (getter) => {
  try {
    return await getter()
  } catch {
    return null
  }
}

const fetchDashboardResources = (includeSupportDashboard = false) => {
  if (dashboardCache && Date.now() < dashboardCacheExpiresAt) {
    return Promise.resolve(dashboardCache)
  }
  if (dashboardRequest) return dashboardRequest

  dashboardRequest = Promise.all([
    safeDashboardFetch(() => fetchInvoiceSummary()),
    safeDashboardFetch(() => fetchClients({ page_size: 1 })),
    safeDashboardFetch(() => fetchBriefcaseSummary()),
    safeDashboardFetch(() => fetchTaskDashboard()),
    safeDashboardFetch(() => fetchHearingDashboard()),
    canAccessRoute('conflict-check') ? safeDashboardFetch(() => fetchConflictDashboard()) : Promise.resolve(null),
    includeSupportDashboard ? safeDashboardFetch(() => fetchSupportDashboard()) : Promise.resolve(null),
  ]).then((result) => {
    dashboardCache = result
    dashboardCacheExpiresAt = Date.now() + DASHBOARD_CACHE_MS
    return result
  }).finally(() => {
    dashboardRequest = null
  })

  return dashboardRequest
}

// The invoice summary API sends the outstanding balance as total_unpaid_amount
// (a decimal string such as "278750.00"), the same figure the Billing page shows.
const outstandingAmount = (invoiceData) => {
  const value = Number(invoiceData?.total_unpaid_amount)
  return Number.isFinite(value) ? value : null
}

const billingDataToOutstanding = (invoiceData) => {
  const value = outstandingAmount(invoiceData)
  return value === null ? 'PKR 0' : formatMoney(value)
}

// Open task whose due date has passed. The server's is_overdue uses the shared
// rule (due date before today in Asia/Karachi, not completed); the fallback
// applies the same rule so a browser in another time zone agrees with it.
const isOverdueTask = (task) => {
  if (typeof task?.is_overdue === 'boolean') return task.is_overdue
  return Boolean(task?.due_date)
    && String(task.status || '').toLowerCase() !== 'completed'
    && String(task.due_date).slice(0, 10) < pakistanToday()
}


// "1 hearing", "2 hearings".
const pluralCount = (count, noun) => `${formatCount(count)} ${noun}${Number(count) === 1 ? '' : 's'}`

const overdueBillingLabel = (invoiceData) => {
  const overdue = Number(invoiceData?.overdue_invoices || 0)
  if (!overdue) return 'Billing follow-up'
  return `${overdue} overdue · ${formatMoney(Number(invoiceData.overdue_amount || 0))}`
}

const modules = [
  ['Case Management', 'Cases, hearings, parties', '/cases', BriefcaseBusiness],
  ['Clients', 'Client records and KYC', '/clients', UsersRound],
  ['My Briefcase', 'Files and uploads', '/documents', FileText],
  ['Tasks & Reminders', 'Tasks and follow-ups', '/calendar', CheckCircle2],
  ['Hearings & Calendar', 'Cause list and deadlines', '/court-deadlines', CalendarClock],
  ['Conflict Check', 'Screen related parties', '/conflict-check', ShieldCheck],
  ['Billing & Invoices', 'Invoices and payments', '/billing', BadgeDollarSign],
  ['Firm Reports', 'Firm performance overview', '/reports', BarChart3],
  ['Team & Users', 'Roles and permissions', '/team', UsersRound],
  ['Ask Lex AI', 'Research and drafting', '/ask-lex-ai', Bot],
]

const individualModules = [
  ['Ask Lex AI', 'Briefing, drafting and files', '/ask-lex-ai', Bot],
  ['Clients', 'Client records and KYC', '/clients', UsersRound],
  ['Case Management', 'Matters and case stages', '/cases', BriefcaseBusiness],
  ['My Briefcase', 'Files and case folders', '/documents', Folder],
  ['Billing & Invoices', 'Invoices and payments', '/billing', BadgeDollarSign],
  ['Hearings & Calendar', 'Agenda and court directory', '/court-deadlines', CalendarClock],
  ['Tasks & Reminders', 'Deadlines and reminders', '/calendar', CheckCircle2],
  ['Settings', 'Profile and preferences', '/settings', SlidersHorizontal],
  ['Feedback', 'Share feedback', '/feedback', MessageSquareText],
]

const lawFirmModules = [
  ...individualModules.slice(0, 7),
  ['Conflict Check', 'Screen related parties across the firm', '/conflict-check', ShieldCheck],
  ['Team & Users', 'Roles and permissions', '/team', UsersRound],
  ['Firm Reports', 'Firm performance overview', '/reports', BarChart3],
  ['Approvals', 'Review firm workflows', '/approvals', CheckCircle2],
  ['Client Portal', 'Secure client access', '/client-portal', UsersRound],
  ['Communications', 'Client and matter notes', '/communications', MessageSquareText],
  ['Trust Accounting', 'Expenses and ledgers', '/accounting', BadgeDollarSign],
  ['Audit Trail', 'Review activity history', '/audit-trail', FileText],
  ['Compliance', 'Firm compliance workspace', '/compliance', ShieldCheck],
  ...individualModules.slice(-2),
]

function Dashboard() {
  const [dashboardSummary, setDashboardSummary] = useState({
    hearingsToday: 0,
    activeCases: 0,
    pendingTasks: 0,
    outstanding: 'PKR 0',
    briefcaseCount: 0,
    clientCount: 0,
    conflictChecks: 0,
    supportOpenTickets: 0,
    supportAssignedTickets: 0,
    taskDueToday: 0,
    hearingDueToday: 0,
  })
  const [billingStats, setBillingStats] = useState(null)
  const [billingStatus, setBillingStatus] = useState('idle')
  const [briefcaseSummary, setBriefcaseSummary] = useState(null)
  const [workspaceUsage, setWorkspaceUsage] = useState(null)
  const [teamMemberCount, setTeamMemberCount] = useState(null)
  const [aiUsageStatus, setAIUsageStatus] = useState('loading')
  const [attentionRange, setAttentionRange] = useState('today')
  const [attentionHearings, setAttentionHearings] = useState([])
  const [attentionTasks, setAttentionTasks] = useState([])
  const [attentionLoading, setAttentionLoading] = useState(false)
  const currentWorkspace = getCurrentWorkspace()
  const includeSupportDashboard = isSuperAdminWorkspace(currentWorkspace)
  const isLawFirmWorkspace = isFirmWorkspace(currentWorkspace)
  const isPracticeWorkspace = !includeSupportDashboard
  const visibleModules = modules.filter(([, , to]) => canAccessRoute(to.replace(/^\//, '')))
  const subscriptionDetails = getSubscriptionDetails(currentWorkspace)
  const usageRows = [
    ...getUsageLimitRows(currentWorkspace).filter((row) => row.key !== 'users' || isLawFirmWorkspace),
    // { key: 'clients', label: 'Clients', used: '', limit: 'Unlimited', percent: '', usedValue: null, limitValue: null },
  ].map((row) => {
    if (row.key === 'storage') {
      const usedValue = toGigabytes(
        briefcaseSummary?.storage_used_gb
        ?? briefcaseSummary?.storage_used_bytes
        ?? briefcaseSummary?.storage_used,
      ) ?? storageLabelToGigabytes(briefcaseSummary?.storage_used_label)
      const limitValue = toGigabytes(
        briefcaseSummary?.storage_limit_gb
        ?? briefcaseSummary?.storage_limit_bytes,
      ) ?? storageLabelToGigabytes(briefcaseSummary?.storage_limit_label) ?? toFiniteNumber(subscriptionDetails.limits.storage)
      const explicitPercent = toFiniteNumber(
        briefcaseSummary?.storage_usage_percent
        ?? briefcaseSummary?.storage_percent
        ?? briefcaseSummary?.usage_percent,
      )
      return {
        ...row,
        used: briefcaseSummary?.storage_used_label || '',
        limit: briefcaseSummary?.storage_limit_label || subscriptionDetails.limits.storageLabel,
        usedValue,
        limitValue,
        percent: explicitPercent === null ? usagePercent(usedValue, limitValue) : `${Math.min(Math.round(explicitPercent), 100)}%`,
      }
    }
    if (row.key === 'cases') {
      const used = briefcaseSummary?.active_cases ?? briefcaseSummary?.cases_count
      const limit = subscriptionDetails.limits.activeCases
      return {
        ...row,
        used: typeof used === 'number' ? formatNumber(used) : '',
        limit: typeof limit === 'number' ? formatNumber(limit) : limit,
        usedValue: typeof used === 'number' ? used : null,
        limitValue: typeof limit === 'number' ? limit : null,
      }
    }
    if (row.key === 'clients') {
      const used = dashboardSummary.clientCount
      return { ...row, used: formatNumber(used), usedValue: used }
    }
    if (row.key === 'users') {
      const limit = subscriptionDetails.limits.users
      return {
        ...row,
        used: typeof teamMemberCount === 'number' ? formatNumber(teamMemberCount) : '',
        limit: typeof limit === 'number' ? formatNumber(limit) : limit,
        usedValue: teamMemberCount,
        limitValue: typeof limit === 'number' ? limit : null,
        percent: usagePercent(teamMemberCount, typeof limit === 'number' ? limit : null),
      }
    }
    if (row.key !== 'aiTokens') return row
    const allocated = workspaceUsage?.summary?.allocated_tokens
    const used = workspaceUsage?.summary?.used_tokens
    const percent = workspaceUsage?.summary?.usage_percent
    return {
      ...row,
      used: typeof used === 'number' ? formatTokens(used) : '',
      limit: typeof allocated === 'number' ? formatTokens(allocated) : workspaceUsage?.summary?.allocated_tokens_label || '',
      percent: typeof percent === 'number' ? `${percent}%` : '',
      usedValue: typeof used === 'number' ? used : null,
      limitValue: typeof allocated === 'number' ? allocated : null,
    }
  })
  const aiTokenLimit = typeof workspaceUsage?.summary?.allocated_tokens === 'number'
    ? workspaceUsage.summary.allocated_tokens
    : subscriptionDetails.limits.aiTokens
  const aiTokenUsed = workspaceUsage?.summary?.used_tokens
  const aiTokenRemaining = typeof aiTokenLimit === 'number' && typeof aiTokenUsed === 'number' ? Math.max(aiTokenLimit - aiTokenUsed, 0) : null
  const aiTokenPercent = typeof aiTokenLimit === 'number' && typeof aiTokenUsed === 'number' ? Math.min(Math.round((aiTokenUsed / aiTokenLimit) * 100), 100) : 0
  const usageIconMap = {
    aiTokens: Bot,
    cases: BriefcaseBusiness,
    storage: Folder,
    users: UsersRound,
    // clients: UsersRound,
  }
  const usageMetaMap = {
    aiTokens: { usedLabel: 'Used', limitLabel: 'Monthly Limit', remainingLabel: 'remaining' },
    cases: { usedLabel: 'Total Cases', limitLabel: 'Limit', remainingLabel: 'remaining' },
    storage: { usedLabel: 'Used', limitLabel: 'Limit', remainingLabel: 'remaining' },
    users: { usedLabel: 'Active Users', limitLabel: 'Seat Limit', remainingLabel: 'seat remaining' },
    // clients: { usedLabel: 'Clients', limitLabel: 'Limit', remainingLabel: 'No usage restriction' },
  }
  const todayItems = useMemo(() => {
    const items = []
    if (dashboardSummary.hearingDueToday > 0) {
      items.push(['Today', 'Hearings due today', `${formatCount(dashboardSummary.hearingDueToday)} hearing${dashboardSummary.hearingDueToday === 1 ? '' : 's'}`, 'High'])
    }
    if (dashboardSummary.taskDueToday > 0) {
      items.push(['Today', 'Tasks due today', `${formatCount(dashboardSummary.taskDueToday)} task${dashboardSummary.taskDueToday === 1 ? '' : 's'}`, 'Medium'])
    }
    if (dashboardSummary.supportOpenTickets > 0) {
      items.push(['Today', 'Support tickets open', `${formatCount(dashboardSummary.supportOpenTickets)} ticket${dashboardSummary.supportOpenTickets === 1 ? '' : 's'}`, 'Medium'])
    }
    if (dashboardSummary.conflictChecks > 0) {
      items.push(['Today', 'Conflict checks reviewed', `${formatCount(dashboardSummary.conflictChecks)} check${dashboardSummary.conflictChecks === 1 ? '' : 's'}`, 'Low'])
    }
    return items.slice(0, 4)
  }, [dashboardSummary])
  const formatUsageValue = (value, key) => {
    if (typeof value !== 'number') return value
    if (key === 'storage') return `${value % 1 === 0 ? value : value.toFixed(1)} GB`
    if (key === 'aiTokens') return formatTokens(value)
    return formatNumber(value)
  }
  const getUsageRemaining = ({ key, limitValue, usedValue }) => {
    if (typeof limitValue !== 'number') return usageMetaMap[key]?.remainingLabel ?? 'No usage restriction'
    const remaining = Math.max(limitValue - usedValue, 0)
    if (key === 'storage') return `${formatUsageValue(remaining, key)} remaining`
    if (key === 'users') return `${formatNumber(remaining)} ${remaining === 1 ? 'seat' : 'seats'} remaining`
    return `${formatUsageValue(remaining, key)} remaining`
  }
  const planPillLabel = subscriptionDetails.currentPlan?.toLowerCase().includes('plan')
    ? subscriptionDetails.currentPlan
    : `${subscriptionDetails.currentPlan} Plan`
  const computedDashboardStats = useMemo(() => {
    const resolvedCaseCount = billingStatus === 'ready' && typeof briefcaseSummary?.active_cases === 'number'
      ? briefcaseSummary.active_cases
      : billingStatus === 'ready' && typeof briefcaseSummary?.cases_count === 'number'
        ? briefcaseSummary.cases_count
        : null
    const resolvedOutstanding = billingStatus === 'ready' && outstandingAmount(billingStats) !== null
      ? formatMoney(outstandingAmount(billingStats))
      : null

    return [
      ['Hearings Today', formatCount(dashboardSummary.hearingsToday), 'Across courts', 'blue', Gavel],
      ['Active Cases', resolvedCaseCount != null ? formatCount(resolvedCaseCount) : formatCount(dashboardSummary.activeCases), 'Currently moving', 'teal', BriefcaseBusiness],
      ['Pending Tasks', formatCount(dashboardSummary.pendingTasks), isLawFirmWorkspace ? 'Assigned to team' : 'Due or overdue', 'purple', CheckCircle2],
      ['Outstanding', resolvedOutstanding ?? dashboardSummary.outstanding, overdueBillingLabel(billingStats), 'orange', BadgeDollarSign],
    ]
  }, [briefcaseSummary, billingStats, billingStatus, dashboardSummary, isLawFirmWorkspace])
  const dashboardStatsLoading = billingStatus === 'idle' || billingStatus === 'loading'
  const attentionItems = useMemo(() => {
    const items = []
    const overdueInvoices = Number(billingStats?.overdue_invoices ?? 0)
    if (overdueInvoices > 0) {
      items.push({
        key: 'overdue-invoices',
        label: 'Overdue invoices need follow-up',
        detail: `${formatCount(overdueInvoices)} invoice${overdueInvoices === 1 ? '' : 's'} overdue`,
        badge: 'Overdue',
        to: '/billing',
        action: 'Open billing',
        tone: 'overdue',
      })
    }
    if (dashboardSummary.hearingDueToday > 0) {
      items.push({
        key: 'hearings-due',
        label: 'Hearings due today',
        detail: `${formatCount(dashboardSummary.hearingDueToday)} hearing${dashboardSummary.hearingDueToday === 1 ? '' : 's'} require preparation`,
        badge: 'Hearing prep',
        to: '/court-deadlines',
        action: 'Open hearings',
        tone: 'hearing',
      })
    }
    if (dashboardSummary.taskDueToday > 0) {
      items.push({
        key: 'tasks-due',
        label: 'Tasks due today',
        detail: `${formatCount(dashboardSummary.taskDueToday)} task${dashboardSummary.taskDueToday === 1 ? '' : 's'} need attention`,
        badge: 'Due today',
        to: '/calendar',
        action: 'Open tasks',
        tone: 'task',
      })
    }
    return items.slice(0, 4)
  }, [billingStats, dashboardSummary])
  const invoiceSummary = useMemo(() => {
    if (!billingStats) return null

    return [
      ['Paid', billingStats.fully_paid_invoices, 'success'],
      ['Unpaid', billingStats.unpaid_invoices, 'danger'],
      ['Overdue', billingStats.overdue_invoices, 'warning'],
      ['Partially Paid', billingStats.partially_paid_invoices, 'info'],
    ]
  }, [billingStats])

  useEffect(() => {
    let alive = true

    const loadDashboardData = async () => {
      setBillingStatus('loading')

      const [invoiceData, clientData, briefcaseData, taskData, hearingData, conflictData, supportData] = await fetchDashboardResources(
        includeSupportDashboard,
      )

      if (!alive) return

      if (invoiceData) {
        setBillingStats(invoiceData)
        setBillingStatus('ready')
      } else {
        setBillingStats(null)
        setBillingStatus('error')
      }

      void clientData
      setBriefcaseSummary(briefcaseData)
      setDashboardSummary({
        hearingsToday: Number(hearingData?.hearings_today ?? hearingData?.today_hearings ?? hearingData?.upcoming_hearings ?? 0),
        activeCases: Number(briefcaseData?.active_cases ?? briefcaseData?.cases_count ?? 0),
        pendingTasks: Number(taskData?.pending_tasks ?? taskData?.open_tasks ?? taskData?.tasks_due_today ?? 0),
        outstanding: billingDataToOutstanding(invoiceData),
        briefcaseCount: Number(briefcaseData?.files_count ?? briefcaseData?.documents_count ?? 0),
        clientCount: Number(clientData?.count ?? clientData?.items?.length ?? 0),
        conflictChecks: Number(conflictData?.total_checks ?? conflictData?.checks ?? 0),
        supportOpenTickets: Number(supportData?.open_tickets ?? 0),
        supportAssignedTickets: Number(supportData?.assigned_tickets ?? 0),
        taskDueToday: Number(taskData?.due_today ?? taskData?.tasks_due_today ?? 0),
        hearingDueToday: Number(hearingData?.due_today ?? hearingData?.deadlines_due_today ?? 0),
      })
    }

    loadDashboardData()

    return () => {
      alive = false
    }
  }, [includeSupportDashboard])

  useEffect(() => {
    if (!isLawFirmWorkspace) {
      setTeamMemberCount(null)
      return undefined
    }

    let alive = true
    fetchLawFirmTeamMembers()
      .then((members) => { if (alive) setTeamMemberCount(members.filter((member) => member?.is_active !== false).length) })
      .catch(() => { if (alive) setTeamMemberCount(null) })
    return () => { alive = false }
  }, [isLawFirmWorkspace])

  useEffect(() => {
    let alive = true
    fetchWorkspaceAIUsage()
      .then((data) => {
        if (!alive) return
        setWorkspaceUsage(data)
        setAIUsageStatus('ready')
      })
      .catch(() => {
        if (!alive) return
        setWorkspaceUsage(null)
        setAIUsageStatus('error')
      })
    return () => { alive = false }
  }, [])

  useEffect(() => {
    if (!isPracticeWorkspace) return undefined

    let alive = true
    setAttentionLoading(true)
    Promise.all([
      safeDashboardFetch(() => fetchHearings({ tab: attentionRange })),
      // Open tasks in the period plus any already overdue, so overdue work is never hidden.
      safeDashboardFetch(() => fetchTasks({ period: attentionRange, open: 1, include_overdue: 1 })),
    ]).then(([hearings, tasks]) => {
      if (!alive) return
      setAttentionHearings(Array.isArray(hearings) ? hearings : [])
      setAttentionTasks(Array.isArray(tasks) ? tasks : [])
    }).finally(() => {
      if (alive) setAttentionLoading(false)
    })

    return () => { alive = false }
  }, [attentionRange, isPracticeWorkspace])

  const overdueAttentionTasks = attentionTasks.filter((task) => isOverdueTask(task))
  const dueAttentionTasks = attentionTasks.filter((task) => !isOverdueTask(task))
  const renderAttentionHearing = (hearing, needsOutcome) => {
    const time = formatHearingTime(hearing, hearing.time || 'Time pending')
    // This week spans several days, so each item also shows its day and date.
    const day = attentionRange === 'today' ? '' : formatHearingDay(hearing.hearing_datetime, '')
    return <article key={hearing.id} role="listitem"><time>{(day || needsOutcome) && <span className="attention-item-day">{day || formatHearingDay(hearing.hearing_datetime, '')}</span>}{time}</time><div><strong>{hearingCaseTitle(hearing) || 'Untitled hearing'}</strong><p>{[hearing.court_forum, hearing.purpose].filter(Boolean).join(' · ') || 'Court details pending'}</p></div><Link to={`/court-deadlines/${hearing.id}/details`}>{needsOutcome ? 'Record outcome' : 'Open'}<ChevronRight size={15} /></Link></article>
  }
  // Past hearings with no outcome yet (the server's requires_review) are not "scheduled":
  // list them apart, first, so the lawyer records what happened.
  const outcomeNeededHearings = attentionHearings.filter((hearing) => hearing.requires_review)
  // Adjourned, completed, postponed and cancelled hearings need nothing here.
  const scheduledAttentionHearings = attentionHearings.filter((hearing) => hearing.still_to_come)
  // "Thu 10 Dec, 10:30 AM" (or "Thu 10 Dec, any time") for every task.
  const renderAttentionTask = (task, overdue) => {
    const day = task.due_date ? formatPakistanDayDate(String(task.due_date).slice(0, 10)) : ''
    const time = formatClockTime(task.due_time) || 'any time'
    const when = day ? `${day}, ${time}` : 'Due date pending'
    return <article key={task.id} role="listitem"><time className={overdue ? 'is-overdue' : undefined} dateTime={task.due_date || undefined}>{overdue && <span className="attention-item-day">Overdue</span>}{when}</time><div><strong>{task.title || 'Untitled task'}</strong><p>{task.case_name || task.case?.name || task.client_name || 'No linked matter'}</p></div><Link to={`/calendar/new?task=${task.id}&mode=view`}>Open<ChevronRight size={15} /></Link></article>
  }

  if (isPracticeWorkspace) {
    const todayLabel = new Intl.DateTimeFormat('en-PK', {
      weekday: 'long', day: 'numeric', month: 'long',
    }).format(new Date())
    const practiceUsageRows = usageRows.filter((row) => (
      ['storage', 'aiTokens'].includes(row.key) || (isLawFirmWorkspace && row.key === 'users')
    ))

    return (
      <section className="individual-dashboard" aria-label="Practice dashboard">
        <section className="individual-dashboard-stats" aria-label="Practice summary">
          {computedDashboardStats.map(([label, value, detail, tone, Icon]) => (
            <Link className={`individual-dashboard-stat is-${tone}`} key={label} to={
              label === 'Hearings Today' ? '/court-deadlines' : label === 'Active Cases' ? '/cases' : label === 'Pending Tasks' ? '/calendar' : '/billing'
            }>
              <span className="individual-dashboard-stat-icon"><Icon size={17} /></span>
              {dashboardStatsLoading ? <><span className="loading-skeleton loading-skeleton-label" /><strong className="loading-skeleton loading-skeleton-value" /><small className="loading-skeleton loading-skeleton-detail" /></> : <><span className="individual-dashboard-stat-label">{label}</span><strong>{value}</strong><small>{detail}</small></>}
              <Icon aria-hidden="true" className="individual-dashboard-stat-watermark" size={56} strokeWidth={1.25} />
            </Link>
          ))}
        </section>

        <section className="individual-attention-panel" aria-labelledby="attention-title">
          <header className="individual-panel-header">
            <div>
              <h2 id="attention-title">Needs Attention</h2>
              <p>{attentionRange === 'today' ? todayLabel : 'This week'} · {pluralCount(outcomeNeededHearings.length + scheduledAttentionHearings.length, 'hearing')} · {pluralCount(attentionTasks.length, 'task')}</p>
            </div>
            <nav aria-label="Attention actions">
              <button className={`individual-filter-action${attentionRange === 'today' ? ' is-active' : ''}`} onClick={() => setAttentionRange('today')} type="button">Today</button>
              <button className={`individual-filter-action${attentionRange === 'this_week' ? ' is-active' : ''}`} onClick={() => setAttentionRange('this_week')} type="button">This week</button>
            </nav>
          </header>
          <div className="individual-attention-work-grid">
            <section className="individual-attention-column is-hearings" aria-labelledby="attention-hearings-title">
              <header><Gavel size={20} /><div><strong id="attention-hearings-title">Hearings</strong><span>{attentionRange === 'today' ? 'Scheduled today' : 'Scheduled this week'}</span></div></header>
              <div className="individual-attention-records">
                {outcomeNeededHearings.length > 0 && <div className="attention-task-group is-overdue" role="group" aria-labelledby="attention-outcome-title">
                  <h3 id="attention-outcome-title">Outcome needed <span>{outcomeNeededHearings.length}</span></h3>
                  <div role="list">{outcomeNeededHearings.slice(0, 4).map((hearing) => renderAttentionHearing(hearing, true))}</div>
                  {outcomeNeededHearings.length > 4 && <Link className="attention-task-more" to="/court-deadlines">View all {outcomeNeededHearings.length} hearings needing an outcome<ChevronRight size={14} /></Link>}
                </div>}
                <div className="attention-task-group" role="group" aria-labelledby="attention-scheduled-title">
                  {outcomeNeededHearings.length > 0 && <h3 id="attention-scheduled-title">{attentionRange === 'today' ? 'Scheduled today' : 'Scheduled this week'} <span>{scheduledAttentionHearings.length}</span></h3>}
                  <div role="list">{scheduledAttentionHearings.slice(0, 6).map((hearing) => renderAttentionHearing(hearing, false))}</div>
                  {!attentionLoading && !scheduledAttentionHearings.length && <p className="individual-attention-column-empty">No {outcomeNeededHearings.length ? 'more ' : ''}hearings scheduled {attentionRange === 'today' ? 'today' : 'this week'}.</p>}
                </div>
              </div>
            </section>
            <section className="individual-attention-column is-tasks" aria-labelledby="attention-tasks-title">
              <header><CheckCircle2 size={20} /><div><strong id="attention-tasks-title">Tasks</strong><span>{attentionRange === 'today' ? 'Due today' : 'Due this week'}</span></div></header>
              {/* Overdue work is its own group, listed first; every item shows its day, date and time. */}
              <div className="individual-attention-records">
                {overdueAttentionTasks.length > 0 && <div className="attention-task-group is-overdue" role="group" aria-labelledby="attention-overdue-title">
                  <h3 id="attention-overdue-title">Overdue <span>{overdueAttentionTasks.length}</span></h3>
                  <div role="list">{overdueAttentionTasks.slice(0, 4).map((task) => renderAttentionTask(task, true))}</div>
                  {overdueAttentionTasks.length > 4 && <Link className="attention-task-more" to="/calendar?status=overdue">View all {overdueAttentionTasks.length} overdue tasks<ChevronRight size={14} /></Link>}
                </div>}
                <div className="attention-task-group" role="group" aria-labelledby="attention-due-title">
                  {overdueAttentionTasks.length > 0 && <h3 id="attention-due-title">{attentionRange === 'today' ? 'Due today' : 'Due this week'} <span>{dueAttentionTasks.length}</span></h3>}
                  <div role="list">{dueAttentionTasks.slice(0, 6).map((task) => renderAttentionTask(task, false))}</div>
                  {!attentionLoading && !dueAttentionTasks.length && <p className="individual-attention-column-empty">No tasks {attentionRange === 'today' ? 'due today' : 'due this week'}.</p>}
                </div>
              </div>
            </section>
          </div>
        </section>

        <section className="individual-modules-panel" aria-labelledby="modules-title">
          <header className="individual-panel-header">
            <div><h2 id="modules-title">Modules</h2></div>
          </header>
          <nav className="individual-module-grid" aria-label="Practice modules">
            {(isLawFirmWorkspace ? lawFirmModules : individualModules).filter(([, , to]) => canAccessRoute(to.replace(/^\//, ''))).map(([title, detail, to, Icon]) => (
              <Link key={title} state={{ from: '/dashboard', fromLabel: 'Back to Dashboard' }} to={to}>
                <span><Icon size={16} /></span>
                <div><strong>{title}</strong><small>{detail}</small></div>
                <ChevronRight size={15} />
              </Link>
            ))}
          </nav>
        </section>

        <section className="individual-usage-panel" aria-labelledby="usage-title">
          <header className="individual-panel-header">
            <div>
              <h2 id="usage-title">Plan &amp; Usage</h2>
              <p>{subscriptionDetails.currentPlan} · Live usage</p>
            </div>
            <Link className="individual-filter-action" to="/settings?tab=usage">Manage plan</Link>
          </header>
          <div className={`individual-usage-grid${isLawFirmWorkspace ? ' is-law-firm' : ''}`}>
            {practiceUsageRows.map(({ key, label, percent, used, limit, usedValue, limitValue }) => {
              const Icon = usageIconMap[key] ?? FileText
              const parsedPercent = Math.max(0, Math.min(Number.parseInt(percent, 10) || 0, 100))
              const usedDisplay = used || (typeof usedValue === 'number' ? formatUsageValue(usedValue, key) : '—')
              const limitDisplay = limit || (typeof limitValue === 'number' ? formatUsageValue(limitValue, key) : '—')
              return (
                <article key={key}>
                  <span className="individual-usage-icon"><Icon size={16} /></span>
                  <strong>{label}</strong>
                  <div className="individual-usage-values"><span><b>{usedDisplay}</b>Used</span><span><b>{limitDisplay}</b>Limit</span></div>
                  <div className="individual-usage-meter"><i style={{ width: `${parsedPercent}%` }} /></div>
                  <small>{typeof limitValue === 'number' && typeof usedValue === 'number' ? getUsageRemaining({ key, limitValue, usedValue }) : 'Usage is updating'}</small>
                  {key === 'users' && <Link className="individual-manage-users" to="/team">Manage users <ChevronRight size={13} /></Link>}
                </article>
              )
            })}
          </div>
        </section>
      </section>
    )
  }

  return (
    <section className="dashboard-page">
      <PageHeader
        eyebrow="Dashboard"
        title="Legal World"
        description="AI Powered Legal Operating System"
        context={[getWorkspaceHeaderLabel()]}
        action={<Link className="primary-button" to="/cases/new"><Plus size={17} />Add Case</Link>}
      />

      <section className="cases-stat-grid" aria-label="Dashboard summary">
        {computedDashboardStats.map(([label, value, detail, tone, Icon]) => (
          <article className={`cases-stat cases-stat-${tone}`} key={label}>
            <div className="cases-stat-icon"><Icon size={25} /></div>
            {dashboardStatsLoading ? <><p className="loading-skeleton loading-skeleton-label" /><strong className="loading-skeleton loading-skeleton-value" /><small className="loading-skeleton loading-skeleton-detail" /></> : <><p>{label}</p><strong>{value}</strong><small>{detail}</small></>}
            <Icon className="cases-stat-watermark" size={92} strokeWidth={1.1} />
          </article>
        ))}
      </section>

      <section className="dashboard-main-grid" aria-label="Today and quick actions">
        <ContentCard title="Today" description="Most important work for the firm.">
          <div className="dashboard-today-list" role="list">
            {(todayItems.length ? todayItems : []).map(([time, title, matter, priority]) => (
              <div className="dashboard-today-item" key={title} role="listitem">
                <time>{time}</time>
                <div>
                  <strong>{title}</strong>
                  <p>{matter}</p>
                </div>
                <Badge tone={priority === 'High' ? 'danger' : 'warning'}>{priority}</Badge>
              </div>
            ))}
            {!todayItems.length && <p className="premium-usage-remaining">No live dashboard items available yet.</p>}
          </div>
        </ContentCard>

        <ContentCard title="Quick Start" description="Open common work fast.">
          <nav className="dashboard-action-list" aria-label="Quick start actions">
            <Link to="/cases/new"><Plus size={17} />Add Case</Link>
            <Link to="/clients/new"><UsersRound size={17} />Add Client</Link>
            <Link to="/documents/upload"><FileText size={17} />Upload File</Link>
            <Link to="/billing/new"><BadgeDollarSign size={17} />Create Invoice</Link>
            <Link to="/court-deadlines/new"><Gavel size={17} />Add Hearing</Link>
            <Link to="/feedback"><MessageSquareText size={17} />Feedback</Link>
          </nav>
        </ContentCard>
      </section>

      <section className="dashboard-main-grid" aria-label="Modules and AI briefing">
        <ContentCard title="Modules" description="Your complete legal operating system.">
          <nav className="dashboard-module-grid" aria-label="Module shortcuts">
            {visibleModules.map(([title, detail, to, Icon]) => (
              <Link to={to} key={title}>
                <Icon size={20} />
                <div>
                  <strong>{title}</strong>
                  <span>{detail}</span>
                </div>
              </Link>
            ))}
          </nav>
        </ContentCard>

        <ContentCard title="AI Briefing" description="Short daily summary.">
          <div className="dashboard-briefing">
            <Bot size={24} />
            <p>
              {billingStatus === 'ready' && billingStats
                ? `${formatCount(billingStats.overdue_invoices)} overdue invoices, ${formatCount(billingStats.unpaid_invoices)} unpaid invoices, and ${formatMoney(billingStats.pending_revenue)} pending revenue need attention.`
                : 'No live data available yet. Connect dashboard APIs to show real attention items.'}
            </p>
          </div>
          {/* {invoiceSummary && (
            <div className="dashboard-today-list" role="list">
              {invoiceSummary.map(([label, value, tone]) => (
                <div className="dashboard-today-item" key={label} role="listitem">
                  <time>Billing</time>
                  <div>
                    <strong>{label}</strong>
                    <p>{formatCount(value)} invoices</p>
                  </div>
                  <Badge tone={tone}>{formatCount(value)}</Badge>
                </div>
              ))}
            </div>
          )} */}
          <div className="dashboard-ai-usage" aria-label="AI Usage">
            <div className="dashboard-ai-usage-head">
              <span>AI Tokens</span>
              <strong>{typeof aiTokenRemaining === 'number' ? `${formatNumber(aiTokenRemaining)} remaining` : '—'}</strong>
            </div>
            <div className="dashboard-ai-meter" aria-hidden="true"><i style={{ width: `${aiTokenPercent}%` }} /></div>
            <div className="dashboard-ai-usage-values">
              <span>Total {typeof aiTokenLimit === 'number' ? formatNumber(aiTokenLimit) : '—'}</span>
              <span>{typeof aiTokenUsed === 'number' ? `Used ${aiTokenPercent}%` : '—'}</span>
            </div>
          </div>
          {aiUsageStatus === 'loading' && <p className="premium-usage-remaining">Loading AI usage data...</p>}
          {aiUsageStatus === 'error' && <p className="premium-usage-remaining">Live AI usage data is unavailable right now.</p>}
          {billingStatus === 'loading' && <p className="premium-usage-remaining">Loading billing dashboard data...</p>}
          {billingStatus === 'unauthenticated' && <p className="premium-usage-remaining">Sign in with your integrated account to load live billing data.</p>}
          {billingStatus === 'error' && <p className="premium-usage-remaining">Live billing data is unavailable right now. Showing design defaults.</p>}
          <Link className="secondary-button dashboard-full-button" to="/ask-lex-ai">Ask Lex AI</Link>
        </ContentCard>
      </section>

      <section className="premium-usage-limits" aria-label="Usage limits">
        <div className="premium-usage-head">
          <span className="premium-usage-head-icon"><FileText size={31} /></span>
          <div>
            <h2>Usage Limits</h2>
            <p>Included limits from the selected package.</p>
          </div>
          <span className="premium-plan-pill"><Crown size={24} />{workspaceUsage ? planPillLabel : '—'}</span>
        </div>

        <div className="premium-usage-grid">
          {usageRows.map(({ key, label, percent, used, limit, usedValue, limitValue }) => {
              const Icon = usageIconMap[key] ?? Bot
              const meta = usageMetaMap[key] ?? usageMetaMap.storage
              const normalizedPercent = Number.parseInt(percent, 10)
              const usedDisplay = used || (typeof usedValue === 'number' ? formatUsageValue(usedValue, key) : '—')
              const limitDisplay = limit || (typeof limitValue === 'number' ? formatUsageValue(limitValue, key) : '—')
              const hasUsageValue = usedDisplay !== '—' || limitDisplay !== '—'
              const isUnlimited = limitDisplay === 'Unlimited'

              return (
                <article className="premium-usage-card" key={key}>
                  <div className="premium-usage-card-title">
                    <span><Icon size={36} /></span>
                    <strong>{label}</strong>
                  </div>
                  <div className="premium-usage-values">
                    <div>
                      <strong>{usedDisplay}</strong>
                      <span>{meta.usedLabel}</span>
                    </div>
                    <i aria-hidden="true" />
                    <div>
                      <strong>{limitDisplay}</strong>
                      <span>{meta.limitLabel}</span>
                    </div>
                  </div>
                  {isUnlimited ? (
                    <div className="premium-usage-unlimited">
                      <b><CheckCircle2 size={18} />Active</b>
                      <span>{hasUsageValue ? meta.remainingLabel : '—'}</span>
                    </div>
                  ) : (
                    <>
                      <div className="premium-usage-progress" aria-label={`${label} ${percent}`}>
                        <span style={{ width: `${Math.max(0, Math.min(normalizedPercent || 0, 100))}%` }} />
                        <b>{percent || '—'}</b>
                      </div>
                      <p className="premium-usage-remaining">{hasUsageValue ? getUsageRemaining({ key, limitValue, usedValue }) : 'Live usage data not available yet.'}</p>
                    </>
                  )}
                </article>
              )
            })}
        </div>

        <div className="premium-usage-footer">
          <span><Info size={18} />Limits refresh automatically as you use the system.</span>
          <time>Last updated: {workspaceUsage?.updatedAt || '—'}</time>
        </div>
      </section>
    </section>
  )
}

export default Dashboard
