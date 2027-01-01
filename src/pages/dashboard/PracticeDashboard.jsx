import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Sym from '../../components/Sym'
import { getCreateActions } from '../../data/createActions'
import {
  canAccessRoute,
  getCurrentWorkspace,
  getStoredSubscriptionState,
  getSubscriptionDetails,
  isFirmWorkspace,
  renewalLabel,
  subscriptionStatusLabel,
} from '../../data/workspaceAccess'
import { completeTask, reopenTask } from '../../services/taskReminderService'
import { showErrorToast } from '../../utils/appToast'
import { displayCaseNumber } from '../../utils/caseNumber'
import { hearingCaseTitle } from '../../utils/hearingCaseTitle'
import { countsOnItsDay, formatPakistanDate, formatPakistanDayDate, pakistanTimeValue, pakistanToday } from '../../utils/pakistanTime'
import { tokenReset, tokenShare } from '../../utils/tokenReset'
import {
  activeCaseTrend, addDays, CASE_STAGES, compactNumber, dashboardRequests, hearingDay, isOpenHearing,
  isOverdueTask, minutesUntil, monthlyBilling, PRIORITIES, stageIcons, stageTone, taskDay, weekOf,
} from './dashboardData'
import { BillingChart, PriorityDonut, Sparkline, StageBars } from './DashboardCharts'

const plural = (count, noun) => `${count} ${noun}${count === 1 ? '' : 's'}`
const joinDots = (...parts) => parts.filter(Boolean).join(' · ')

const priorityIcons = { High: 'keyboard_double_arrow_up', Medium: 'equal', Low: 'keyboard_arrow_down' }

const lexModes = [
  ['Legal Research', 'Research for me: '],
  ['Drafting', 'Draft for me: '],
  ['Document Review', 'Review this document and list the risks and key clauses: '],
  ['Legal Strategy', 'These are the facts of my case. Give me the arguments, defences and strategy: '],
]

// "09:30" and "AM" for the two lines of a hearing's time.
function clockParts(hearing) {
  const value = hearing.time_not_fixed ? '' : pakistanTimeValue(hearing.hearing_datetime)
  if (!value) return ['Any', 'time']
  const [hours, minutes] = value.split(':')
  return [`${String(Number(hours) % 12 || 12).padStart(2, '0')}:${minutes}`, Number(hours) >= 12 ? 'PM' : 'AM']
}
const clockText = (hearing) => (hearing.time_not_fixed ? 'time not fixed' : clockParts(hearing).join(' '))

const taskTime = (value) => {
  const match = String(value || '').match(/^(\d{1,2}):(\d{2})/)
  return match ? `, ${Number(match[1]) % 12 || 12}:${match[2]} ${Number(match[1]) >= 12 ? 'PM' : 'AM'}` : ''
}

const shortDay = (key) => formatPakistanDayDate(key).split(' ').slice(1).join(' ')

function timeAgo(value, now) {
  const minutes = Math.floor((now - new Date(value).getTime()) / 60_000)
  if (!Number.isFinite(minutes)) return ''
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} min ago`
  if (minutes < 1440) return `${Math.floor(minutes / 60)} h ago`
  if (minutes < 2880) return 'Yesterday'
  return formatPakistanDate(value)
}

const fileIcon = (name) => {
  if (/\.pdf$/i.test(name)) return 'picture_as_pdf'
  return /\.(png|jpe?g|gif|webp|heic|tiff?)$/i.test(name) ? 'image' : 'description'
}

function Card({ title, detail, link, className = '', children }) {
  return (
    <section aria-label={title} className={`lw-card ${className}`}>
      <header className="lw-card-head">
        <div><h2>{title}</h2><p>{detail}</p></div>
        {link && <Link className="lw-card-link" to={link[1]}>{link[0]}<Sym name="chevron_right" size={20} /></Link>}
      </header>
      {children}
    </section>
  )
}

const Skeleton = ({ rows = 5 }) => (
  <div aria-label="Loading" className="lw-skeleton-rows" role="status">
    {Array.from({ length: rows }, (_, index) => <div key={index}><i /><span><b /><b /></span></div>)}
  </div>
)

const SkeletonCard = () => <section aria-label="Loading" className="lw-card lw-skeleton-card" role="status"><b /><b /><i /></section>

const LoadError = ({ what, onRetry }) => (
  <div className="lw-empty" role="alert">
    <span><Sym name="error" /></span>
    <p>We couldn’t load {what}.</p>
    <button className="lw-btn is-outline" onClick={onRetry} type="button">Try again</button>
  </div>
)

const Empty = ({ icon, text, action, to }) => (
  <div className="lw-empty">
    <span><Sym name={icon} /></span>
    <p>{text}</p>
    {action && canAccessRoute(to.slice(1)) && <Link className="lw-btn is-primary" to={to}><Sym name="add" size={18} />{action}</Link>}
  </div>
)

function Stat({ icon, tone, label, value, detail, detailIcon, alert, to, state, children }) {
  return (
    <Link className="lw-card lw-stat" to={to}>
      {state === 'loading' ? <div aria-label={`Loading ${label}`} className="lw-stat-skeleton" role="status"><i /><b /><b /><b /></div> : <>
        <span className="lw-stat-label"><i className={`tone-${tone}`}><Sym name={icon} size={20} /></i>{label}</span>
        <span className="lw-stat-value"><strong>{state === 'error' ? '—' : value}</strong>{state !== 'error' && children}</span>
        <small className={alert && state !== 'error' ? 'is-alert' : ''}>{state === 'error' ? 'Could not load' : <>{detailIcon && <Sym name={detailIcon} size={16} />}{detail}</>}</small>
      </>}
    </Link>
  )
}

function HearingRow({ hearing, showDay }) {
  const [clock, half] = clockParts(hearing)
  const number = hearing.case_number || hearing.case_detail?.case_number
  return (
    <li className="lw-hearing">
      <time dateTime={hearing.hearing_datetime}><b>{clock}</b><small>{showDay ? `${half} · ${formatPakistanDayDate(hearing.hearing_datetime)}` : half}</small></time>
      <i aria-hidden="true" />
      <div>
        <b>{hearingCaseTitle(hearing) || 'Untitled hearing'}</b>
        <p>{joinDots(hearing.court_forum, hearing.bench, number) || 'Court not specified'}</p>
        {hearing.purpose && <small><Sym name="flag" size={16} />Purpose: {hearing.purpose}</small>}
      </div>
      <Link className="lw-btn is-outline" to={`/court-deadlines/${hearing.id}/details`}>
        <Sym name="edit_note" size={20} />{hearing.requires_review ? 'Add outcome' : 'Prepare'}
      </Link>
    </li>
  )
}

function TaskRow({ task, today, busy, onComplete }) {
  const overdue = isOverdueTask(task)
  const day = taskDay(task)
  const when = overdue ? `Overdue · ${shortDay(day)}`
    : !day ? 'No due date' : `Due ${day === today ? 'today' : shortDay(day)}${taskTime(task.due_time)}`
  const matter = [task.case_number, task.case_name || task.client_name].filter(Boolean).join(' ')
  const priority = PRIORITIES.includes(task.priority) ? task.priority : 'Medium'
  return (
    <li className="lw-task">
      <input aria-label={`Mark “${task.title}” complete`} checked={busy} disabled={busy} onChange={() => onComplete(task)} type="checkbox" />
      <Link to={`/calendar/new?task=${task.id}&mode=view`}>
        <span className="lw-task-text">
          <b>{task.title || 'Untitled task'}</b>
          <small><em className={overdue ? 'is-alert' : ''}><Sym name={overdue ? 'error' : 'event'} size={17} />{when}</em>{matter && <span>{matter}</span>}</small>
        </span>
        <span className={`lw-chip tone-${priority.toLowerCase()}`}><Sym name={priorityIcons[priority]} size={16} />{priority}</span>
        <Sym className="lw-task-go" name="chevron_right" size={20} />
      </Link>
    </li>
  )
}

function Usage({ label, used, limit, percent, detail }) {
  const level = percent >= 95 ? 'is-full' : percent >= 80 ? 'is-high' : ''
  return (
    <div className={`lw-usage ${level}`}>
      <p><span>{label}</span><b>{limit ? `${used} of ${limit}` : used}</b></p>
      <div aria-label={`${label} used`} aria-valuemax={100} aria-valuemin={0} aria-valuenow={percent} role="progressbar"><i style={{ width: `${percent}%` }} /></div>
      <small>{level && <Sym name={level === 'is-full' ? 'error' : 'warning'} size={16} />}{detail}</small>
    </div>
  )
}

function LexCard() {
  const navigate = useNavigate()
  const [mode, setMode] = useState(0)
  const [question, setQuestion] = useState('')
  const ask = (event) => {
    event.preventDefault()
    navigate('/ask-lex-ai', { state: { lexPrompt: `${lexModes[mode][1]}${question.trim()}` } })
  }
  return (
    <section aria-label="Ask Lex AI" className="lw-card lw-lex">
      <header><span><Sym name="auto_awesome" size={20} /></span><div><h2>Ask Lex AI</h2><p>Research, draft and review in seconds</p></div></header>
      <form onSubmit={ask}>
        <input aria-label="Ask Lex AI a question" onChange={(event) => setQuestion(event.target.value)} placeholder="Ask about a case, statute or draft" value={question} />
        <button aria-label="Open in Ask Lex AI" type="submit"><Sym name="arrow_upward" /></button>
      </form>
      <div aria-label="What you need" className="lw-lex-modes" role="group">
        {lexModes.map(([name], index) => (
          <button aria-pressed={mode === index} key={name} onClick={() => setMode(index)} type="button">{mode === index && <Sym name="check" size={18} />}{name}</button>
        ))}
      </div>
      <small>Answers cite their sources. Always check before filing.</small>
    </section>
  )
}

function WeekCard({ counted, hearings, today, now }) {
  const days = weekOf(today)
  const inWeek = counted.filter((hearing) => days.includes(hearingDay(hearing)))
  const next = hearings.find((hearing) => !hearing.requires_review && (hearing.time_not_fixed ? hearingDay(hearing) >= today : minutesUntil(hearing, now) >= 0))
  const nextDay = next && hearingDay(next)
  return (
    <Card detail={`${shortDay(days[0])} – ${formatPakistanDate(days[6])} · ${inWeek.length ? plural(inWeek.length, 'hearing') : 'no hearings'}`} link={['Calendar', '/court-deadlines']} title="This week">
      <ol className="lw-week">
        {days.map((day) => {
          const count = inWeek.filter((hearing) => hearingDay(hearing) === day).length
          const [weekday, date] = formatPakistanDayDate(day).split(' ')
          return (
            <li aria-current={day === today ? 'date' : undefined} key={day} title={plural(count, 'hearing')}>
              <small>{weekday}</small><b>{date}</b><span>{Array.from({ length: Math.min(count, 3) }, (_, index) => <i key={index} />)}</span>
            </li>
          )
        })}
      </ol>
      <Link className="lw-next" to={next ? `/court-deadlines/${next.id}/details` : '/court-deadlines'}>
        <Sym name="event" size={20} />
        <span>
          <b>{next ? `Next: ${nextDay === today ? 'Today' : nextDay === addDays(today, 1) ? 'Tomorrow' : formatPakistanDayDate(nextDay)}, ${clockText(next)}` : 'No upcoming hearings'}</b>
          <small>{next ? joinDots(next.court_forum, hearingCaseTitle(next)) : 'Add one from a case or the calendar'}</small>
        </span>
      </Link>
    </Card>
  )
}

function PlanCard({ data }) {
  const details = getSubscriptionDetails(getCurrentWorkspace())
  const subscription = getStoredSubscriptionState()
  const planLine = subscription.status && subscription.status !== 'active'
    ? subscriptionStatusLabel(subscription.status)
    : joinDots(`${details.packageName} plan`, renewalLabel(subscription.renewalDate))
  const { storage, ai, team } = data
  const storagePercent = Math.min(Math.round(Number(storage?.storage_usage_percent) || 0), 100)
  const tokens = ai?.summary
  const aiShare = tokenShare(tokens)
  const seats = Array.isArray(team) ? team.filter((member) => member?.is_active !== false).length : null
  const seatLimit = typeof details.limits.users === 'number' ? details.limits.users : null
  const seatPercent = seatLimit ? Math.min(Math.round((seats / seatLimit) * 100), 100) : 0
  return (
    <Card detail={planLine} title="Plan & usage">
      {storage && <Usage
        detail={storagePercent >= 95 ? `${storagePercent}% used. Almost full.` : Number(storage.storage_used) ? `${storagePercent}% used` : 'Nothing uploaded yet'}
        label="Document storage" limit={storage.storage_limit_label} percent={storagePercent} used={storage.storage_used_label}
      />}
      {tokens && <Usage
        detail={tokens.used_tokens ? tokenReset(tokens.period_start) : 'Ask Lex AI a question to get started'}
        label="Lex AI usage" limit="" percent={aiShare.percent ?? 0} used={aiShare.label}
      />}
      {seats !== null && <Usage detail={seatLimit ? `${Math.max(seatLimit - seats, 0)} seats left` : 'No seat limit'} label="Team members" limit={seatLimit} percent={seatPercent} used={seats} />}
      {!storage && !tokens && <p className="lw-note">Usage is not available right now.</p>}
      <Link className="lw-link" to="/settings?tab=usage">{isFirmWorkspace() ? 'Manage plan' : 'Upgrade plan'}<Sym name="arrow_forward" size={20} /></Link>
    </Card>
  )
}

function GetStarted({ steps }) {
  const [open, setOpen] = useState(true)
  const done = steps.filter((step) => step.done).length
  const current = steps.findIndex((step) => !step.done)
  return (
    <section aria-label="Get started" className="lw-card lw-start">
      <button aria-expanded={open} onClick={() => setOpen(!open)} type="button">
        <span className="lw-start-icon"><Sym name="rocket_launch" size={20} /></span>
        <span className="lw-start-title"><b>Get started with Legal World</b><small>{done} of {steps.length} done</small></span>
        <span className="lw-start-bar"><i style={{ width: `${(done / steps.length) * 100}%` }} /></span>
        <Sym name={open ? 'keyboard_arrow_up' : 'keyboard_arrow_down'} />
      </button>
      {open && <>
        <ol>
          {steps.map((step, index) => (
            <li className={step.done ? 'is-done' : index === current ? 'is-current' : ''} key={step.title}>
              <i>{step.done ? <Sym name="check" size={18} /> : index + 1}</i>
              <span><b>{step.title}</b><small>{step.done ? 'Done' : step.detail}</small></span>
              {!step.done && <Link className={`lw-btn ${index === current ? 'is-tonal' : 'is-text'}`} to={step.to}>{step.action}</Link>}
            </li>
          ))}
        </ol>
        <p className="lw-note">This card disappears once all steps are done.</p>
      </>}
    </section>
  )
}

function FileRow({ file, now }) {
  const [open, setOpen] = useState(false)
  const name = file.original_name || 'Untitled file'
  return (
    <li>
      <span className="lw-file-icon"><Sym name={fileIcon(name)} size={20} /></span>
      <Link to={`/documents/${file.folder}/${file.id}`}><b>{name}</b><small>{joinDots(file.case_name || file.folder_name, file.size_label, timeAgo(file.updated_at, now))}</small></Link>
      <div className="lw-menu" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false) }} onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false) }}>
        <button aria-expanded={open} aria-label={`More for ${name}`} className="lw-icon-btn" onClick={() => setOpen(!open)} type="button"><Sym name="more_vert" /></button>
        {open && <div className="lw-pop lw-pop-menu">
          <Link to={`/documents/${file.folder}/${file.id}`}><Sym name="description" size={20} />Open document</Link>
          <Link to={`/documents/${file.folder}`}><Sym name="folder_open" size={20} />Open folder</Link>
        </div>}
      </div>
    </li>
  )
}

function PracticeDashboard() {
  // A key is missing while loading, null when it failed or the user has no access to it.
  const [data, setData] = useState({})
  const [range, setRange] = useState('today')
  const [completing, setCompleting] = useState([])
  const [undo, setUndo] = useState(null)
  const [alertClosed, setAlertClosed] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const createButton = useRef(null)
  const [now, setNow] = useState(() => Date.now())

  const load = useCallback((only) => {
    dashboardRequests().filter(([key]) => !only || only.includes(key)).forEach(([key, request]) => {
      request().then((value) => value, () => null).then((value) => setData((current) => ({ ...current, [key]: value })))
    })
  }, [])
  useEffect(() => { load() }, [load])
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])
  // On the document, because a tap does not move focus into the menu in every browser.
  useEffect(() => {
    if (!createOpen) return undefined
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return
      setCreateOpen(false)
      createButton.current?.focus()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [createOpen])
  useEffect(() => {
    if (!undo) return undefined
    const timer = window.setTimeout(() => setUndo(null), 8000)
    return () => window.clearTimeout(timer)
  }, [undo])

  const retry = (...keys) => {
    setData((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !keys.includes(key))))
    load(keys)
  }

  const can = {
    cases: canAccessRoute('cases'), hearings: canAccessRoute('court-deadlines'), tasks: canAccessRoute('calendar'),
    billing: canAccessRoute('billing'), files: canAccessRoute('documents'), lex: canAccessRoute('ask-lex-ai'),
  }
  const stateOf = (key) => (data[key] === undefined ? 'loading' : data[key] === null ? 'error' : 'ready')

  const today = pakistanToday()
  const days = weekOf(today)
  const cases = data.cases || []
  // Counts use every hearing that takes place; "Needs attention" and "Next" use the ones still open.
  const countedHearings = (data.hearings || []).filter(countsOnItsDay)
  const hearings = (data.hearings || []).filter(isOpenHearing)
  const tasks = data.tasks || []
  const { invoices, storage } = data

  const activeCases = cases.filter((item) => item.status !== 'Closed')
  const courts = new Set(activeCases.map((item) => item.court).filter(Boolean)).size
  const todayHearings = hearings.filter((hearing) => hearingDay(hearing) === today)
  const countedIn = { today: countedHearings.filter((hearing) => hearingDay(hearing) === today).length, week: countedHearings.filter((hearing) => days.includes(hearingDay(hearing))).length }
  const weekHearings = hearings.filter((hearing) => days.includes(hearingDay(hearing)))
  const overdueTasks = tasks.filter(isOverdueTask)
  const dueBy = (last) => tasks.filter((task) => !isOverdueTask(task) && taskDay(task) && taskDay(task) <= last)
  const todayTasks = dueBy(today)
  const attention = {
    today: { hearings: todayHearings, tasks: todayTasks },
    week: { hearings: weekHearings, tasks: dueBy(days[6]) },
  }
  // Overdue tasks are not due today or this week, so they are always counted on their own.
  const overdueText = overdueTasks.length > 0 && plural(overdueTasks.length, 'overdue task')
  const shown = attention[range]
  const taskGroups = [
    { title: 'Overdue tasks', list: overdueTasks, to: '/calendar?status=overdue', all: `View all ${overdueTasks.length} overdue tasks` },
    { title: range === 'today' ? 'Tasks due today' : 'Tasks due this week', list: shown.tasks, to: '/calendar', all: 'View all tasks' },
  ].filter((group) => group.list.length > 0)
  const taskRows = taskGroups.length > 1 ? 4 : 6
  const attentionKeys = [can.hearings && 'hearings', can.tasks && 'tasks'].filter(Boolean)
  const attentionState = attentionKeys.some((key) => stateOf(key) === 'loading') ? 'loading'
    : attentionKeys.some((key) => stateOf(key) === 'error') ? 'error' : 'ready'

  const upcomingToday = todayHearings.filter((hearing) => !hearing.requires_review)
  const nextToday = upcomingToday.find((hearing) => minutesUntil(hearing, now) >= 0 && !hearing.time_not_fixed)
  const nextIn = minutesUntil(nextToday, now)
  const soon = upcomingToday.filter((hearing) => { const minutes = minutesUntil(hearing, now); return minutes !== null && minutes >= 0 && minutes <= 120 }).length

  const stageCounts = Object.fromEntries(CASE_STAGES.map((stage) => [stage, cases.filter((item) => item.status === stage).length]))
  const topStage = CASE_STAGES.filter((stage) => stage !== 'Closed').reduce((best, stage) => (stageCounts[stage] > stageCounts[best] ? stage : best))
  const priorityCounts = Object.fromEntries(PRIORITIES.map((name) => [name, tasks.filter((task) => (PRIORITIES.includes(task.priority) ? task.priority : 'Medium') === name).length]))
  const highOverdue = overdueTasks.filter((task) => task.priority === 'High').length
  const billingRows = data.billing ? monthlyBilling(data.billing) : []
  const billed = billingRows.reduce((sum, row) => sum + row.billed, 0)
  const collected = billingRows.reduce((sum, row) => sum + row.collected, 0)
  const outstanding = Number(invoices?.total_unpaid_amount) || 0
  const overdueInvoices = Number(invoices?.overdue_invoices) || 0

  const workspace = getCurrentWorkspace()
  const firstName = String(workspace.userName || '').split(' ')[0]
  const hour = Number(pakistanTimeValue(new Date(now)).slice(0, 2))
  const clientCount = Number(data.clients?.count ?? data.clients?.items?.length ?? (Array.isArray(data.clients) ? data.clients.length : 0))
  const profile = data.profile?.user || data.profile
  const steps = [
    profile && { title: 'Complete your profile', detail: isFirmWorkspace() ? 'Your name and phone number' : 'Your name, phone and enrolment number', done: Boolean(profile.full_name && profile.phone && (isFirmWorkspace() || profile.enrolment_number)), action: 'Open profile', to: '/settings' },
    can.cases && canAccessRoute('clients') && { title: 'Add your first client', detail: 'Keep contact details and matters together', done: clientCount > 0, action: 'Add client', to: '/clients/new' },
    can.cases && { title: 'Create your first case', detail: 'Track hearings, documents and fees in one place', done: cases.length > 0, action: 'Create case', to: '/cases/new' },
    can.hearings && { title: 'Add a hearing', detail: 'See it here and in your calendar', done: (data.hearings || []).length > 0, action: 'Add hearing', to: '/court-deadlines/new' },
    can.lex && { title: 'Try Lex AI', detail: 'Ask a legal question or draft a notice', done: Number(data.ai?.summary?.used_tokens) > 0, action: 'Ask Lex AI', to: '/ask-lex-ai' },
  ].filter(Boolean)
  const settled = ['cases', 'clients', 'hearings', 'ai'].every((key) => data[key]) && (data.profile !== undefined || !canAccessRoute('settings'))
  // Only a workspace that is still being set up sees this, never an established one.
  const isNew = settled && cases.length <= 1 && steps.some((step) => !step.done)

  const storagePercent = Math.round(Number(storage?.storage_usage_percent) || 0)
  const warnings = [
    overdueTasks.length >= 5 && `${overdueTasks.length} tasks are overdue`,
    soon > 0 && `${plural(soon, 'hearing')} ${soon === 1 ? 'starts' : 'start'} in the next 2 hours`,
    storagePercent >= 95 && `storage is ${storagePercent}% full`,
  ].filter(Boolean)
  const warningTo = overdueTasks.length >= 5 ? '/calendar?status=overdue' : soon ? '/court-deadlines' : '/settings?tab=usage'
  const warningText = warnings.join(', ').replace(/, ([^,]*)$/, ' and $1')

  const daySummary = attentionState === 'loading' ? 'Loading your day…'
    : isNew ? 'Let’s set up your workspace'
      : attentionState === 'error' ? '' : joinDots(`${plural(countedIn.today, 'hearing')} and ${plural(todayTasks.length, 'task')} today`, overdueText)

  const markComplete = async (task) => {
    setCompleting((current) => [...current, task.id])
    try {
      await completeTask(task.id)
      setData((current) => ({ ...current, tasks: (current.tasks || []).filter((item) => item.id !== task.id) }))
      setUndo(task)
    } catch (error) {
      showErrorToast(error.message || 'The task could not be completed.')
    } finally {
      setCompleting((current) => current.filter((id) => id !== task.id))
    }
  }
  const undoComplete = async () => {
    const task = undo
    setUndo(null)
    try {
      await reopenTask(task.id)
      load(['tasks'])
    } catch (error) {
      showErrorToast(error.message || 'The task could not be reopened.')
    }
  }

  const quickActions = getCreateActions()

  return (
    <div className="lw-dash">
      <header className="lw-hello">
        <div>
          <h1>{isNew ? 'Welcome to Legal World' : `Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}`}{firstName && `, ${firstName}`}</h1>
          <p>{joinDots(new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Karachi' }).format(now), daySummary)}</p>
        </div>
        {can.lex && <Link className="lw-btn is-tonal" to="/ask-lex-ai"><Sym name="auto_awesome" size={20} />Ask Lex AI</Link>}
      </header>
      <nav aria-label="Quick actions" className="lw-quick">
        {quickActions.slice(0, 4).map(({ label, to, icon }) => <Link className="lw-btn is-outline" key={to} to={to}><Sym name={icon} size={20} />{label}</Link>)}
      </nav>

      {warnings.length > 0 && !alertClosed && (
        <div className="lw-alert" role="status">
          <Sym name="warning" size={20} /><p>{warningText[0].toUpperCase() + warningText.slice(1)}.</p>
          <Link to={warningTo}>Review now</Link>
          <button aria-label="Dismiss" className="lw-icon-btn" onClick={() => setAlertClosed(true)} type="button"><Sym name="close" size={20} /></button>
        </div>
      )}
      {isNew && <GetStarted steps={steps} />}

      <div className="lw-stats">
        {can.hearings && <Stat
          alert={nextIn !== null && nextIn <= 120} icon="gavel" label="Hearings today" state={stateOf('hearings')} to="/court-deadlines" tone="blue" value={countedIn.today}
          detail={nextToday ? joinDots(`Next at ${clockText(nextToday)}`, nextIn <= 120 ? `in ${nextIn} min` : nextToday.court_forum) : countedIn.today ? 'No more scheduled today' : 'None today'}
        />}
        {can.cases && <Stat detail={courts ? `Across ${plural(courts, 'court')}` : 'None yet'} detailIcon="work" icon="work" label="Active cases" state={stateOf('cases')} to="/cases" tone="teal" value={activeCases.length}>
          {cases.length > 1 && <Sparkline label="Active cases over the last six months" values={activeCaseTrend(cases)} />}
        </Stat>}
        {can.tasks && <Stat
          alert={overdueTasks.length >= 5} detail={tasks.length ? joinDots(`${todayTasks.length} due today`, `${overdueTasks.length} overdue`) : 'Nothing pending'}
          icon="task_alt" label="Pending tasks" state={stateOf('tasks')} to="/calendar" tone="yellow" value={tasks.length}
        />}
        {can.billing && <Stat
          alert={overdueInvoices > 0} detail={overdueInvoices ? `${plural(overdueInvoices, 'invoice')} overdue · PKR ${compactNumber(invoices?.overdue_amount)}` : outstanding ? 'Nothing overdue' : 'Nothing owed'}
          icon="account_balance_wallet" label="Outstanding" state={stateOf('invoices')} to="/billing" tone="green"
          value={`PKR ${outstanding >= 999_500 ? compactNumber(outstanding) : Math.round(outstanding).toLocaleString('en-US')}`}
        />}
      </div>

      <div className="lw-grid">
        {attentionKeys.length > 0 && <Card
          className="lw-attention" title="Needs attention" link={can.hearings ? ['View all', '/court-deadlines'] : ['View all', '/calendar']}
          detail={attentionState === 'loading' ? 'Loading hearings and tasks…' : attentionState === 'error' ? 'Something went wrong' : !shown.hearings.length && !shown.tasks.length && !overdueText ? `Nothing needs you ${range === 'today' ? 'today' : 'this week'}`
            : joinDots(`${plural(shown.hearings.length, 'open hearing')} and ${plural(shown.tasks.length, 'task')} ${range === 'today' ? 'today' : 'this week'}`, overdueText)}
        >
          <div aria-label="Period" className="lw-tabs" role="group">
            {[['today', 'Today'], ['week', 'This week']].map(([key, label]) => (
              <button aria-pressed={range === key} key={key} onClick={() => setRange(key)} type="button">{label}{attentionState === 'ready' && <small>{attention[key].hearings.length + attention[key].tasks.length}</small>}</button>
            ))}
          </div>
          {attentionState === 'loading' && <Skeleton rows={7} />}
          {attentionState === 'error' && <LoadError onRetry={() => retry(...attentionKeys)} what="your hearings and tasks" />}
          {attentionState === 'ready' && <>
            {can.hearings && (shown.hearings.length > 0 ? <>
              <h3>{range === 'today' ? 'Hearings today' : 'Hearings this week'}<small>{plural(shown.hearings.length, 'hearing')}{range === 'today' && soon > 0 && ` · ${soon} within 2 hours`}</small></h3>
              <ul>{shown.hearings.slice(0, 4).map((hearing) => <HearingRow hearing={hearing} key={hearing.id} showDay={range === 'week'} />)}</ul>
              {shown.hearings.length > 4 && <Link className="lw-more" to="/court-deadlines">+{shown.hearings.length - 4} more hearings<Sym name="arrow_forward" size={20} /></Link>}
            </> : <Empty action="Add hearing" icon="event_available" text={`No ${countedIn[range] ? 'more hearings to attend' : 'hearings'} ${range === 'today' ? 'today' : 'this week'}.`} to="/court-deadlines/new" />)}
            {can.tasks && taskGroups.map(({ title, list, to, all }) => <div className="lw-task-block" key={title}>
              <h3>{title}<small>{plural(list.length, 'task')}</small></h3>
              <ul>{list.slice(0, taskRows).map((task) => <TaskRow busy={completing.includes(task.id)} key={task.id} onComplete={markComplete} task={task} today={today} />)}</ul>
              {list.length > taskRows && <Link className="lw-more" to={to}>{all}<Sym name="arrow_forward" size={20} /></Link>}
            </div>)}
          </>}
        </Card>}

        <div className="lw-side-cards">
          {can.lex && <LexCard />}
          {can.hearings && (stateOf('hearings') === 'loading' ? <SkeletonCard /> : data.hearings && <WeekCard counted={countedHearings} hearings={hearings} now={now} today={today} />)}
          {stateOf('ai') === 'loading' || (can.files && stateOf('storage') === 'loading') ? <SkeletonCard /> : <PlanCard data={data} />}
        </div>
      </div>

      <div className="lw-charts">
        {can.cases && (stateOf('cases') === 'loading' ? <SkeletonCard /> : <Card className="lw-chart-cases" detail={data.cases ? `${plural(cases.length, 'case')} · as of ${formatPakistanDate(today)}` : ''} link={['View cases', '/cases']} title="Cases by stage">
          {data.cases === null ? <LoadError onRetry={() => retry('cases')} what="your cases" />
            : cases.length ? <><StageBars counts={stageCounts} />{activeCases.length > 0 && <p className="lw-note"><Sym name="arrow_forward" size={18} />Most active cases are {topStage === 'New' ? 'new' : topStage.toLowerCase()}.</p>}</>
              : <Empty action="Add case" icon="bar_chart" text="Add a case to see it by stage." to="/cases/new" />}
        </Card>)}
        {can.billing && (stateOf('billing') === 'loading' ? <SkeletonCard /> : <Card className="lw-chart-billing" detail="PKR · last 6 months" link={['Invoices', '/billing']} title="Billing">
          {data.billing === null ? <LoadError onRetry={() => retry('billing')} what="billing" />
            : billed || collected ? <>
              <dl className="lw-totals"><div><dt><i className="is-billed" />Billed</dt><dd>PKR {compactNumber(billed)}</dd></div><div><dt><i className="is-collected" />Collected</dt><dd>PKR {compactNumber(collected)}</dd></div></dl>
              <BillingChart rows={billingRows} />
            </> : <Empty action="Create invoice" icon="bar_chart" text="Create an invoice to see billing here." to="/billing/new" />}
        </Card>)}
        {can.tasks && (stateOf('tasks') === 'loading' ? <SkeletonCard /> : <Card className="lw-chart-tasks" detail={data.tasks ? plural(tasks.length, 'open task') : ''} link={['Tasks', '/calendar']} title="Tasks by priority">
          {data.tasks === null ? <LoadError onRetry={() => retry('tasks')} what="your tasks" />
            : tasks.length ? <><PriorityDonut counts={priorityCounts} total={tasks.length} />{highOverdue > 0 && <p className="lw-note is-alert"><Sym name="error" size={20} />{highOverdue} high-priority {highOverdue === 1 ? 'task is' : 'tasks are'} overdue</p>}</>
              : <Empty action="Add task" icon="bar_chart" text="Add a task to see them by priority." to="/calendar/new" />}
        </Card>)}
      </div>

      <div className="lw-grid">
        {can.cases && (stateOf('cases') === 'loading' ? <SkeletonCard /> : <Card className="lw-recent" detail="Your latest updated cases" link={['All cases', '/cases']} title="Recent cases">
          {data.cases === null ? <LoadError onRetry={() => retry('cases')} what="your cases" /> : cases.length ? (
            <table>
              <thead><tr><th scope="col">Case</th><th scope="col">Court</th><th scope="col">Next date</th><th scope="col">Status</th></tr></thead>
              <tbody>{cases.slice(0, 5).map((item) => {
                const nextDate = item.next_hearing?.hearing_datetime ? formatPakistanDate(item.next_hearing.hearing_datetime) : ''
                return (
                  <tr key={item.id}>
                    <td><Link to={`/cases/view/${item.id}`}>{item.name}</Link><small>{joinDots(displayCaseNumber(item, ''), item.client_display_name || item.client_name)}</small><small className="lw-phone-only">{nextDate ? `Next ${nextDate}` : 'No date set'}</small></td>
                    <td>{item.court || '—'}</td>
                    <td>{nextDate || 'Not set'}</td>
                    <td><span className={`lw-chip tone-${stageTone(item.status)}`}><Sym fill={item.status === 'Awaiting Order'} name={stageIcons[item.status] || 'work'} size={16} />{item.status}</span></td>
                  </tr>
                )
              })}</tbody>
            </table>
          ) : <Empty action="Add case" icon="work" text="Your cases will show here." to="/cases/new" />}
        </Card>)}
        {can.files && (stateOf('files') === 'loading' ? <SkeletonCard /> : <Card className="lw-files" detail="From My Briefcase" link={['Open', '/documents']} title="Recent documents">
          {data.files === null ? <LoadError onRetry={() => retry('files')} what="your documents" />
            : data.files.length ? <ul>{data.files.slice(0, 5).map((file) => <FileRow file={file} key={file.id} now={now} />)}</ul>
              : <Empty action="Upload document" icon="folder" text="Files you upload will show here." to="/documents/upload" />}
        </Card>)}
      </div>

      {quickActions.length > 0 && <div className="lw-fab">
        {createOpen && <><button aria-label="Close create menu" className="lw-fab-scrim" onClick={() => setCreateOpen(false)} type="button" /><div className="lw-pop lw-pop-menu">{quickActions.map(({ label, to, icon }) => <Link key={to} to={to}><Sym name={icon} size={20} />{label}</Link>)}</div></>}
        <button aria-expanded={createOpen} className="lw-btn is-primary" onClick={() => setCreateOpen(!createOpen)} ref={createButton} type="button"><Sym name="add" size={20} />Create</button>
      </div>}
      {undo && <div className="lw-snack" role="status"><span>“{undo.title}” completed</span><button onClick={undoComplete} type="button">Undo</button></div>}
    </div>
  )
}

export default PracticeDashboard
