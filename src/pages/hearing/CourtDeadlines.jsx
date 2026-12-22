import { formatHearingDateTime, formatHearingDay, formatHearingTime, formatPakistanDate, hearingCourt, pakistanDateKey, pakistanDateTimeValue, pakistanToday } from '../../utils/pakistanTime'
import { AlarmClock, CalendarDays, ChevronLeft, ChevronRight, ClipboardCheck, Gavel, List, Plus, TrendingUp } from 'lucide-react'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import OfficialCauseLists from './OfficialCauseLists'
import { ActionMenu, Badge, Tabs, Toolbar, ViewToggle } from '../../components/UI'
import { COURT_OPTIONS } from '../../data/courtOptions'
import { getCurrentWorkspace, isFirmWorkspace, ROLES } from '../../data/workspaceAccess'
import useTeamMemberOptions from '../../hooks/useTeamMemberOptions'
import {
  deleteHearing,
  fetchCustomCourts,
  fetchHearingDashboard,
  fetchHearing,
  fetchHearingActivity,
  fetchHearings,
  saveHearingOutcome,
  updateHearing,
} from '../../services/hearingService'
import { fetchTasks } from '../../services/taskReminderService'

const hearingStats = (summary = {}) => [
  ['Hearings Today', String(summary.hearings_today ?? '—'), 'Across your courts', 'Live', 'blue', Gavel],
  ['Past Hearings to Review', String(summary.past_hearings_to_review ?? '—'), 'Past scheduled dates', 'Live', 'teal', AlarmClock],
  ['Pending Preparation', String(summary.pending_preparation ?? '—'), 'Incomplete checklists', 'Live', 'purple', ClipboardCheck],
  ['Next 7 Days', String(summary.upcoming_hearings ?? '—'), 'Scheduled hearings, today through 7 days ahead', 'Live', 'orange', CalendarDays],
]

const statFallback = hearingStats()

const hearingStatusOptions = [
  'Scheduled',
  'Completed',
  'Cancelled',
]

const hearingBadgeTone = (status) => (status === 'Completed' ? 'success' : status === 'Cancelled' ? 'danger' : status === 'Adjourned' || status === 'Postponed' || status === 'Past hearing — review' ? 'warning' : 'info')

// Hearing dates are shown, grouped and compared in Pakistan time.
const toDisplayDate = (value) => formatPakistanDate(value)
// Hearing dates and times read the same on every page.
const toDisplayDateTime = (value) => formatHearingDateTime({ hearing_datetime: value }, '--')
const todayInputValue = () => pakistanToday()
const dateKey = (value) => pakistanDateKey(value)

function monthLabel(month) {
  return month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
}

function CourtDeadlines() {
  const navigate = useNavigate()
  const location = useLocation()
  const [viewMode, setViewMode] = useState('list')
  const [workspaceMode, setWorkspaceMode] = useState('hearings')
  const [agendaView, setAgendaView] = useState('month')
  const [calendarMonth, setCalendarMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(todayInputValue())
  const [activeTab, setActiveTab] = useState(0)
  const [hearings, setHearings] = useState([])
  const [calendarTasks, setCalendarTasks] = useState([])
  const [calendarItemMode, setCalendarItemMode] = useState('both')
  const [taskTypeFilter, setTaskTypeFilter] = useState('')
  // Deadlines and filing checklists are temporarily hidden while this page shows hearing data only.
  // const [deadlines, setDeadlines] = useState([])
  // const [checklists, setChecklists] = useState([])
  const [stats, setStats] = useState(statFallback)
  const [loading, setLoading] = useState(false)
  const [loadingSummary, setLoadingSummary] = useState(false)
  const [searchValue, setSearchValue] = useState('')
  const [filterValues, setFilterValues] = useState({})
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [actionDialog, setActionDialog] = useState(null)
  const [actionValues, setActionValues] = useState({})
  const [actionSaving, setActionSaving] = useState(false)
  const [statusAction, setStatusAction] = useState(null)
  const [recordDialog, setRecordDialog] = useState(null)
  const [recordLoading, setRecordLoading] = useState(false)
  const latestLoadRef = useRef(0)
  const { lawyerNames, showLawyerFilter } = useTeamMemberOptions({ lawyersOnly: true })
  const workspace = getCurrentWorkspace()
  const showLawyerColumn = isFirmWorkspace(workspace)
  // Individual lawyer accounts only see their own hearings, so this frontend hides Lawyer Wise.
  const showLawyerWiseTab = isFirmWorkspace(workspace) && String(workspace.roleKey || '').trim().toLowerCase() !== ROLES.lawyer
  const tabKeys = ['all', 'today', 'this_week', 'court_wise', ...(showLawyerWiseTab ? ['lawyer_wise'] : []), 'outcomes']
  const tabs = ['All', 'Today', 'This Week', 'Court Wise', ...(showLawyerWiseTab ? ['Lawyer Wise'] : []), 'Hearing Results']
  const activeTabKey = tabKeys[activeTab] || 'all'
  const outcomesTabIndex = tabKeys.indexOf('outcomes')

  // Same court list as Add Case and Add Hearing: the directory plus the
  // workspace's own courts (added there under "Other").
  const [customCourtNames, setCustomCourtNames] = useState([])
  useEffect(() => {
    let active = true
    fetchCustomCourts().then((items) => active && setCustomCourtNames((Array.isArray(items) ? items : []).map((court) => court.name))).catch(() => {})
    return () => { active = false }
  }, [])

  const causeListFilters = useMemo(() => {
    const filters = [
      { label: 'Court', options: [...new Set([...COURT_OPTIONS, ...customCourtNames])] },
      { label: 'Status', options: hearingStatusOptions },
    ]
    if (showLawyerFilter) {
      filters.splice(1, 0, { label: 'Lawyer', options: lawyerNames })
    }
    return filters
  }, [customCourtNames, lawyerNames, showLawyerFilter])

  const getHearingQuery = () => {
    const payload = {
      search: searchValue || undefined,
      court: filterValues.Court || undefined,
      lawyer: showLawyerFilter ? (filterValues.Lawyer || undefined) : undefined,
      status: activeTabKey === 'outcomes' ? undefined : filterValues.Status || undefined,
    }

    const tab = workspaceMode === 'agenda' ? '' : activeTabKey
    if (tab === 'today') payload.tab = 'today'
    if (tab === 'this_week') payload.tab = 'this_week'
    if (tab === 'outcomes') payload.tab = 'outcomes'

    return payload
  }

  // const getDeadlineQuery = () => ({
  //   search: searchValue || undefined,
  //   court: filterValues.Court || undefined,
  // })

  const loadData = async () => {
    const requestId = ++latestLoadRef.current
    setLoading(true)
    setError('')

    try {
      const monthStart = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1)
      const monthEnd = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0)
      const [summary, hearingData, taskData] = await Promise.all([
        fetchHearingDashboard(),
        fetchHearings(getHearingQuery()),
        fetchTasks({ date_from: `${monthStart.getFullYear()}-${String(monthStart.getMonth() + 1).padStart(2, '0')}-01`, date_to: `${monthEnd.getFullYear()}-${String(monthEnd.getMonth() + 1).padStart(2, '0')}-${String(monthEnd.getDate()).padStart(2, '0')}`, task_type: taskTypeFilter || undefined }),
        // fetchHearingDeadlines(getDeadlineQuery()),
        // fetchFilingChecklists({ limit: 20 }),
      ])

      if (requestId !== latestLoadRef.current) return

      if (summary && typeof summary === 'object') {
        setStats(hearingStats(summary))
      }

      setHearings(Array.isArray(hearingData) ? hearingData : [])
      setCalendarTasks(Array.isArray(taskData) ? taskData : [])
      // setDeadlines(Array.isArray(deadlineData) ? deadlineData : [])
      // setChecklists(Array.isArray(checklistData) ? checklistData : [])
    } catch (err) {
      if (requestId !== latestLoadRef.current) return
      setError(err.message || 'Unable to load hearing section data.')
      setHearings([])
      setCalendarTasks([])
      // setDeadlines([])
      // setChecklists([])
    } finally {
      if (requestId === latestLoadRef.current) setLoading(false)
    }
  }

  useEffect(() => {
    setLoadingSummary(true)
    const loadDashboardOnly = async () => {
      try {
        const summary = await fetchHearingDashboard()
        if (summary && typeof summary === 'object') {
          setStats(hearingStats(summary))
        }
      } catch (err) {
        setError((err && err.message) || 'Unable to load hearing summary.')
      } finally {
        setLoadingSummary(false)
      }
    }

    loadDashboardOnly()
  }, [])

  useEffect(() => {
    loadData()
  }, [activeTab, workspaceMode, searchValue, filterValues.Court, filterValues.Lawyer, filterValues.Status, showLawyerFilter, showLawyerWiseTab, calendarMonth, taskTypeFilter])

  const clearNotice = () => {
    window.setTimeout(() => setNotice(''), 2200)
  }

  const handleTabChange = (index) => {
    setActiveTab(index)
    if (index === outcomesTabIndex) {
      setFilterValues((current) => ({ ...current, Status: '' }))
    }
  }

  // Agenda is a calendar of the whole diary. List tabs and toolbar filters
  // are not shown there, so retaining them makes hearings disappear with no
  // explanation (especially the client-side Hearing Results filter).
  const openAgenda = () => {
    setActiveTab(0)
    setSearchValue('')
    setFilterValues({})
    setWorkspaceMode('agenda')
  }

  const actionItemRoutes = {
    Open: location.pathname,
    Edit: location.pathname,
    'Add Outcome': location.pathname,
    'Set Next Date': location.pathname,
    'Upload Order': location.pathname,
    'Create Task': location.pathname,
    'Add Reminder': location.pathname,
    'Assign Task': location.pathname,
    'Mark Filed': location.pathname,
    'Review Filing': location.pathname,
  }


  const openRecord = async (type, item) => {
    if (type === 'hearing') {
      navigate(`/court-deadlines/${item.id}/details`)
      return
    }
    setRecordDialog({ type, item, details: item, activity: [] })
    setRecordLoading(true)
    setError('')
    try {
      const [details, activity] = await Promise.all([
        fetchHearing(item.id),
        fetchHearingActivity(item.id),
      ])
      // Deadline record calls are temporarily disabled with the Deadline section.
      // const [details, activity] = await Promise.all([
      //   fetchHearingDeadline(item.id),
      //   fetchHearingDeadlineActivity(item.id),
      // ])
      setRecordDialog({ type, item, details, activity: Array.isArray(activity) ? activity : [] })
    } catch (apiError) {
      setError(apiError.message || 'Unable to load the complete record.')
    } finally {
      setRecordLoading(false)
    }
  }

  const statusActionLabels = {
    'Mark completed': 'Completed',
    'Mark adjourned': 'Adjourned',
    'Mark postponed': 'Postponed',
    'Cancel hearing': 'Cancelled',
    'Reopen hearing': 'Scheduled',
  }

  const statusItems = (item) => {
    const resolved = ['Completed', 'Adjourned', 'Postponed', 'Cancelled'].includes(item.status)
    return resolved
      ? ['View details', 'Edit hearing', 'Reopen hearing', 'Delete']
      : ['View details', 'Edit hearing', 'Mark completed', 'Mark adjourned', 'Mark postponed', 'Cancel hearing', 'Delete']
  }

  const handleHearingAction = async (action, id) => {
    if (action === 'View details') {
      navigate(`/court-deadlines/${id}/details`)
      return
    }
    if (action === 'Edit hearing') {
      navigate(`/court-deadlines/${id}`)
      return
    }
    if (action === 'Delete' && !window.confirm('Delete this hearing?')) return
    if (statusActionLabels[action]) {
      setStatusAction({ id, action, status: statusActionLabels[action] })
      return
    }
    try {
      if (action === 'Delete') await deleteHearing(id)
      await loadData()
    } catch (err) {
      setError(err.message || 'Unable to update this hearing.')
    }
  }

  const confirmStatusAction = async () => {
    if (!statusAction) return
    setActionSaving(true)
    setError('')
    try {
      await updateHearing(statusAction.id, { status: statusAction.status })
      setNotice(statusAction.status === 'Scheduled' ? 'Hearing reopened.' : `Hearing marked ${statusAction.status.toLowerCase()}.`)
      setStatusAction(null)
      await loadData()
      clearNotice()
    } catch (apiError) {
      setError(apiError.message || 'Unable to update this hearing status.')
    } finally {
      setActionSaving(false)
    }
  }

  // Deadline actions are temporarily disabled with the Deadline section.
  // const handleDeadlineAction = (action, id) => { ... }

  const submitActionDialog = async (event) => {
    event.preventDefault()
    if (!actionDialog) return
    const { type, item } = actionDialog
    setActionSaving(true)
    setError('')
    try {
      let updatedHearing = null
      if (type === 'outcome') {
        updatedHearing = await saveHearingOutcome(item.id, {
          status: actionValues.status,
          outcome: actionValues.notes,
          source: actionValues.source,
          recorded_date: actionValues.recordedDate,
        })
      } else if (type === 'next-date') {
        const note = `[Next date verified from ${actionValues.source}] ${actionValues.notes || ''}`.trim()
        updatedHearing = await updateHearing(item.id, {
          status: 'Adjourned',
          next_hearing_datetime: pakistanDateTimeValue(...String(actionValues.nextDate).split('T')),
          outcome: [item.outcome, note].filter(Boolean).join('\n'),
        })
      }
      // Deadline update calls are temporarily disabled with the Deadline section.
      // else if (type === 'reminder') await updateHearingDeadline(item.id, { reminder: actionValues.reminder })
      // else if (type === 'filed') await markDeadlineFiled(item.id, { ... })
      setNotice(type === 'filed' ? 'Filing evidence saved and deadline marked filed.' : 'Record updated successfully.')
      setActionDialog(null)
      if (updatedHearing) {
        setHearings((current) => current.map((hearing) => (hearing.id === updatedHearing.id ? updatedHearing : hearing)))
        setFilterValues((current) => ({ ...current, Status: '' }))
        setActiveTab(outcomesTabIndex)
      } else {
        await loadData()
      }
      clearNotice()
    } catch (apiError) {
      setError(apiError.message || 'Unable to complete this action.')
    } finally {
      setActionSaving(false)
    }
  }

  const hearingRows = hearings
    .filter((item) => activeTabKey !== 'outcomes' || String(item.outcome || '').trim())
    .map((item) => ({
    id: item.id,
    date: formatHearingDay(item.hearing_datetime || item.hearing_date),
    time: formatHearingTime(item, item.time || '--'),
    timeNotFixed: Boolean(item.time_not_fixed),
    court: hearingCourt(item),
    matter: item.case_detail?.name || item.case_title || '--',
    purpose: item.purpose || '--',
    lawyer: item.appearing_lawyer?.name || item.lawyer || '--',
    lawyerId: item.appearing_lawyer?.id || '',
    status: item.requires_review ? 'Past hearing — review' : (item.status || '--'),
    clientId: item.client_id || '',
    caseId: item.case_id || '',
    caseNumber: item.case_number || '',
    rawDate: item.hearing_datetime || '',
    outcome: item.outcome || '',
    nextDate: item.next_hearing_datetime || '',
    notes: item.notes || '',
    }))

  const hearingsByCourt = useMemo(() => hearingRows.reduce((groups, hearing) => {
    const court = hearing.court || 'Court not specified'
    groups[court] = [...(groups[court] || []), hearing]
    return groups
  }, {}), [hearingRows])

  const hearingsByDate = useMemo(() => hearingRows.reduce((grouped, hearing) => {
    const key = dateKey(hearing.rawDate)
    if (key) grouped[key] = [...(grouped[key] || []), hearing]
    return grouped
  }, {}), [hearingRows])

  const clashingHearingIds = useMemo(() => {
    const groups = new Map()
    hearingRows.filter((hearing) => !hearing.timeNotFixed && !['Completed', 'Cancelled'].includes(hearing.status)).forEach((hearing) => {
      const ids = groups.get(hearing.rawDate) || []
      groups.set(hearing.rawDate, [...ids, hearing.id])
    })
    return new Set([...groups.values()].filter((ids) => ids.length > 1).flat())
  }, [hearingRows])

  const clashingDates = useMemo(() => new Set(
    hearingRows.filter((hearing) => clashingHearingIds.has(hearing.id)).map((hearing) => dateKey(hearing.rawDate)),
  ), [clashingHearingIds, hearingRows])

  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear()
    const month = calendarMonth.getMonth()
    const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7
    const totalDays = new Date(year, month + 1, 0).getDate()
    return Array.from({ length: Math.ceil((firstWeekday + totalDays) / 7) * 7 }, (_, index) => {
      const day = index - firstWeekday + 1
      if (day < 1 || day > totalDays) return null
      // Grid cells are calendar days, not instants: build the key from the
      // numbers so it never shifts with the browser's time zone.
      const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
      return { day, key, isToday: key === todayInputValue() }
    })
  }, [calendarMonth])

  const selectedDayHearings = hearingsByDate[selectedCalendarDate] || []
  const openDateForHearing = (date) => navigate(`/court-deadlines/new?date=${encodeURIComponent(date)}`)
  const weekDates = useMemo(() => {
    const selected = new Date(`${selectedCalendarDate}T12:00:00+05:00`)
    const offset = (selected.getDay() + 6) % 7
    selected.setDate(selected.getDate() - offset)
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(selected)
      date.setDate(selected.getDate() + index)
      return dateKey(date)
    })
  }, [selectedCalendarDate])
  const tasksByDate = useMemo(() => calendarTasks.reduce((grouped, task) => { const key = dateKey(task.due || task.due_date); if (key) grouped[key] = [...(grouped[key] || []), task]; return grouped }, {}), [calendarTasks])
  const selectedDayTasks = tasksByDate[selectedCalendarDate] || []

  /* const deadlineRows = deadlines.map((item) => ({
    id: item.id,
    deadline: item.title || item.deadline_type || '--',
    matter: item.case_detail?.name || item.case_title || '--',
    date: toDisplayDate(item.deadline_date),
    remaining: item.remaining || '--',
    risk: item.risk || 'Medium',
    status: item.status || 'Upcoming',
    reminder: item.reminder || '7 days before',
    clientId: item.client_id || '',
    caseId: item.case_id || '',
    caseNumber: item.case_number || '',
    court: item.court_forum || '',
    rawDate: item.deadline_date || '',
    lawyerId: item.responsible_lawyer?.id || item.responsible_lawyer || '',
    responsibleLawyer: item.responsible_lawyer?.name || '--',
    filedDate: item.filed_date || '',
    filingReference: item.filing_reference || '',
    filingMethod: item.filing_method || '',
    filingEvidenceReference: item.filing_evidence_reference || '',
  }))

  const checklistRows = checklists.slice(0, 6).map((item) => {
    const items = Array.isArray(item.checklist_items) ? item.checklist_items : []
    const checkedCount = typeof item.checked_count === 'number'
      ? item.checked_count
      : items.filter((row) => row?.checked).length
    const totalCount = items.length
    const progress = totalCount ? `${checkedCount}/${totalCount}` : item.status || 'Preparing'

    return {
      id: item.id,
      label: item.case_title || item.document_type || `Checklist ${item.id}`,
      meta: [item.document_type, item.court_forum, progress].filter(Boolean).join(' · '),
    }
  }) */

  return (
    <section className="hearings-page" aria-label="Hearings and Calendar workspace">
      <PageHeader
        backLabel="Back to Dashboard"
        backTo="/dashboard"
        eyebrow="Hearings & Calendar"
        title="Hearings & Calendar"
        description="Manage court dates, cause list, deadlines, and filing checklists."
        action={
          <div className="toolbar-actions">
            {/* <Link className="secondary-button" to="/court-deadlines/checklist"><ClipboardCheck size={17} />Checklist</Link> */}
            {/* <Link className="secondary-button" to="/court-deadlines/deadline"><AlarmClock size={17} />Add Deadline</Link> */}
            <Link className="primary-button" to="/court-deadlines/new"><Plus size={17} />Add Hearing</Link>
          </div>
        }
      />

      <section className="cases-stat-grid" aria-label="Hearing summary">
        {(loadingSummary ? statFallback : stats).map(([label, value, detail, , tone, Icon]) => (
          <article className={`cases-stat cases-stat-${tone}`} key={label}>
            <div className="cases-stat-icon"><Icon aria-hidden="true" size={25} /></div>
            <p>{label}</p>
            <strong>{loading ? '--' : value}</strong>
            <small>{detail}</small>
            <Icon aria-hidden="true" className="cases-stat-watermark" size={92} strokeWidth={1.1} />
          </article>
        ))}
      </section>

      <ContentCard
        title={workspaceMode === 'official' ? 'Official Court Cause Lists' : 'Cause List'}
        description={workspaceMode === 'official' ? 'Open the court’s website for the latest published lists.' : "Today's court appearances."}
        action={<div className="hearing-workspace-switch" role="tablist" aria-label="Hearing view">
          <button className={workspaceMode === 'hearings' ? 'is-active' : ''} onClick={() => setWorkspaceMode('hearings')} role="tab" aria-selected={workspaceMode === 'hearings'} type="button"><List size={17} />My Hearings</button>
          <button className={workspaceMode === 'agenda' ? 'is-active' : ''} onClick={openAgenda} role="tab" aria-selected={workspaceMode === 'agenda'} type="button"><CalendarDays size={17} />Agenda</button>
          {/* <label className="hearing-calendar-filter"><span className="sr-only">Calendar items</span><select onChange={(event) => setCalendarItemMode(event.target.value)} value={calendarItemMode}><option value="both">Hearings + Tasks</option><option value="hearings">Hearings only</option><option value="tasks">Tasks only</option></select></label>
          <label className="hearing-calendar-filter"><span className="sr-only">Task type</span><select onChange={(event) => setTaskTypeFilter(event.target.value)} value={taskTypeFilter}><option value="">All task types</option><option value="general">General</option><option value="hearing_prep">Hearing preparation</option><option value="filing_deadline">Filing deadline</option><option value="personal_reminder">Personal reminder</option></select></label> */}
          <button className={workspaceMode === 'official' ? 'is-active' : ''} onClick={() => setWorkspaceMode('official')} role="tab" aria-selected={workspaceMode === 'official'} type="button">Official Court Cause Lists</button>
        </div>}
      >
        {workspaceMode === 'official' ? <OfficialCauseLists hearingCourts={hearings.map((hearing) => hearing.court_forum)} /> : workspaceMode === 'agenda' ? (
          <div className="hearing-agenda" aria-label="Hearing agenda calendar">
            <div className="hearing-calendar-toolbar">
              <div><h3>{monthLabel(calendarMonth)}</h3><p>Select a marked date to view its hearings.</p></div>
              <div className="hearing-calendar-actions">
                {['month', 'week', 'day'].map((view) => <button className={agendaView === view ? 'is-active' : ''} key={view} onClick={() => setAgendaView(view)} type="button">{view[0].toUpperCase() + view.slice(1)}</button>)}
                <button aria-label="Previous month" onClick={() => setCalendarMonth((month) => new Date(month.getFullYear(), month.getMonth() - 1, 1))} type="button"><ChevronLeft size={19} /></button>
                <button onClick={() => { const today = new Date(); setCalendarMonth(new Date(today.getFullYear(), today.getMonth(), 1)); setSelectedCalendarDate(todayInputValue()) }} type="button">Today</button>
                <button aria-label="Next month" onClick={() => setCalendarMonth((month) => new Date(month.getFullYear(), month.getMonth() + 1, 1))} type="button"><ChevronRight size={19} /></button>
              </div>
            </div>
            {agendaView === 'month' && <><div className="hearing-calendar-weekdays">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => <span key={day}>{day}</span>)}</div>
            <div className="hearing-calendar-grid">
              {calendarDays.map((calendarDay, index) => !calendarDay ? <span className="hearing-calendar-empty" key={`empty-${index}`} /> : (
                <button className={`hearing-calendar-day${calendarDay.isToday ? ' is-today' : ''}${selectedCalendarDate === calendarDay.key ? ' is-selected' : ''}${hearingsByDate[calendarDay.key]?.length ? ' has-hearings' : ''}${clashingDates.has(calendarDay.key) ? ' has-clash' : ''}`} key={calendarDay.key} onClick={() => openDateForHearing(calendarDay.key)} type="button">
                  <span>{calendarDay.day}</span>
                  {(hearingsByDate[calendarDay.key]?.length || tasksByDate[calendarDay.key]?.length) ? <small>{calendarItemMode !== 'tasks' && `${hearingsByDate[calendarDay.key]?.length || 0} hearing(s) `}{calendarItemMode !== 'hearings' && `${tasksByDate[calendarDay.key]?.length || 0} task(s)`}</small> : null}
                </button>
              ))}
            </div></>}
            {agendaView === 'week' && <div className="hearing-week-view">{weekDates.map((date) => <button key={date} onClick={() => openDateForHearing(date)} type="button"><strong>{toDisplayDate(date)}</strong><span>{hearingsByDate[date]?.length || 0} hearing(s)</span></button>)}</div>}
            {agendaView === 'day' && <div className="hearing-day-view"><h4>{toDisplayDate(selectedCalendarDate)}</h4><button className="primary-button" onClick={() => openDateForHearing(selectedCalendarDate)} type="button"><Plus size={16} />Add Hearing on this date</button></div>}
            <div className="hearing-calendar-legend" aria-label="Calendar legend"><span className="scheduled">Scheduled</span><span className="completed">Completed</span><span className="cancelled">Cancelled</span><span className="clash">Scheduling clash</span></div>
            <section className="hearing-agenda-details" aria-live="polite">
              <div><span>Selected date</span><h3>{toDisplayDate(selectedCalendarDate)}</h3></div>
              {loading ? <p>Loading hearings...</p> : selectedDayHearings.length ? <div className="hearing-agenda-items">{selectedDayHearings.map((item) => <button className={clashingHearingIds.has(item.id) ? 'has-clash' : ''} key={item.id} onClick={() => openRecord('hearing', item)} type="button"><time className={item.timeNotFixed ? 'is-time-not-fixed' : undefined}>{item.time}</time><span><strong>{item.matter}{clashingHearingIds.has(item.id) ? ' · Clash' : ''}</strong><small>{item.court} · {item.purpose}</small></span><Badge tone={hearingBadgeTone(item.status)}>{item.status}</Badge></button>)}</div> : <p>No hearings scheduled for this date.</p>}
            </section>
          </div>
        ) : <>
        <Tabs active={activeTab} tabs={tabs} onChange={handleTabChange} />
        <Toolbar
          placeholder="Search court, judge, case, lawyer..."
          filters={causeListFilters}
          searchValue={searchValue}
          onSearchChange={setSearchValue}
          filterValues={filterValues}
          onFilterChange={(label, value) => setFilterValues((current) => ({ ...current, [label]: value }))}
          actions={activeTabKey === 'outcomes' ? null : <ViewToggle onChange={setViewMode} value={viewMode} />}
        />
        {activeTabKey === 'court_wise' ? (
          <div className="hearing-court-groups" aria-label="Hearings grouped by court">
            {Object.entries(hearingsByCourt).sort(([left], [right]) => left.localeCompare(right)).map(([court, courtHearings]) => <section className="hearing-court-group" key={court}><header><h3>{court}</h3><span>{courtHearings.length} hearing{courtHearings.length === 1 ? '' : 's'}</span></header><div className="data-table hearing-table hearing-court-table"><div className="data-row data-head"><span>Date &amp; time</span><span>Case</span><span>Purpose</span>{showLawyerColumn && <span>Lawyer</span>}<span>Status</span><span>Action</span></div>{courtHearings.map((item) => <div className="data-row" key={item.id}><strong className="hearing-date-cell">{item.date}<small className={item.timeNotFixed ? 'is-time-not-fixed' : undefined}>{item.time}</small></strong><span><Link className="list-detail-link" to={`/court-deadlines/${item.id}/details`}>{item.matter}</Link></span><span>{item.purpose}</span>{showLawyerColumn && <span>{item.lawyer}</span>}<Badge tone={hearingBadgeTone(item.status)}>{item.status}</Badge><ActionMenu items={statusItems(item)} itemRoutes={actionItemRoutes} onAction={(action) => handleHearingAction(action, item.id)} /></div>)}</div></section>)}
            {!loading && !Object.keys(hearingsByCourt).length && <p className="cases-table-placeholder">No hearings match the selected filters.</p>}
          </div>
        ) : activeTabKey === 'outcomes' ? (
          <div className={`data-table hearing-table hearing-results-table${showLawyerColumn ? '' : ' hearing-table--without-lawyer'}`} aria-label="Hearing results list">
            <div className="data-row data-head"><span>Date &amp; time</span><span>Court</span><span>Case</span><span>Outcome</span><span>Next date</span>{showLawyerColumn && <span>Lawyer</span>}<span>Status</span><span>Action</span></div>
            {loading && <p className="cases-table-placeholder">Loading hearing results...</p>}
            {!loading && hearingRows.length === 0 && <p className="cases-table-placeholder">No hearing results recorded yet.</p>}
            {!loading && hearingRows.map((item) => (
              <div className="data-row" key={item.id}>
                <strong className="hearing-date-cell">{item.date}<small className={item.timeNotFixed ? 'is-time-not-fixed' : undefined}>{item.time}</small></strong><span>{item.court}</span><span><Link className="list-detail-link" to={`/court-deadlines/${item.id}/details`}>{item.matter}</Link></span><span className="hearing-result-text">{item.outcome || '—'}</span><span>{toDisplayDateTime(item.nextDate)}</span>{showLawyerColumn && <span>{item.lawyer}</span>}<Badge tone={hearingBadgeTone(item.status)}>{item.status}</Badge>
                <ActionMenu items={statusItems(item)} itemRoutes={actionItemRoutes} onAction={(action) => handleHearingAction(action, item.id)} />
              </div>
            ))}
          </div>
        ) : viewMode === 'list' ? (
          <div className={`data-table hearing-table${showLawyerColumn ? '' : ' hearing-table--without-lawyer'}`} aria-label="Cause list table">
            <div className="data-row data-head"><span>Date &amp; time</span><span>Court</span><span>Case</span><span>Purpose</span>{showLawyerColumn && <span>Lawyer</span>}<span>Status</span><span>Action</span></div>
            {loading && <p className="cases-table-placeholder">Loading hearing list...</p>}
            {!loading && hearingRows.length === 0 && <p className="cases-table-placeholder">No hearing entries found.</p>}
            {/* Hearings come sorted by date and time: a heading starts each day. */}
            {!loading && hearingRows.map((item, index) => (
              <Fragment key={item.id}>
              {(index === 0 || hearingRows[index - 1].date !== item.date) && <div className="hearing-day-heading" role="heading" aria-level="3">{item.date}</div>}
              <div className="data-row">
                <strong className="hearing-date-cell">{item.date}<small className={item.timeNotFixed ? 'is-time-not-fixed' : undefined}>{item.time}</small></strong><span>{item.court}</span><span><Link className="list-detail-link" to={`/court-deadlines/${item.id}/details`}>{item.matter}</Link></span><span>{item.purpose}</span>{showLawyerColumn && <span>{item.lawyer}</span>}
                <Badge tone={item.status === 'Completed' ? 'success' : item.status === 'Cancelled' ? 'danger' : item.status === 'Adjourned' || item.status === 'Postponed' || item.status === 'Past hearing — review' ? 'warning' : 'info'}>{item.status}</Badge>
                <ActionMenu
                  items={statusItems(item)}
                  itemRoutes={actionItemRoutes}
                  onAction={(action) => handleHearingAction(action, item.id)}
                />
              </div>
              </Fragment>
            ))}
          </div>
        ) : (
          <div className="module-grid-view" aria-label="Cause list grid">
            {loading && <p className="cases-table-placeholder">Loading hearing list...</p>}
            {!loading && hearingRows.length === 0 && <p className="cases-table-placeholder">No hearing entries found.</p>}
            {!loading && hearingRows.map((item) => (
              <article className="module-grid-card" key={item.id}>
                <div className="module-grid-card-head"><strong><Link className="list-detail-link" to={`/court-deadlines/${item.id}/details`}>{item.matter}</Link></strong><ActionMenu
                  items={statusItems(item)}
                  itemRoutes={actionItemRoutes}
                  onAction={(action) => handleHearingAction(action, item.id)}
                /></div>
                <div className="module-grid-card-meta">
                  <span className="hearing-grid-date"><b>Date</b>{item.date}</span><span><b>Time</b>{item.time}</span><span><b>Court</b>{item.court}</span><span><b>Purpose</b>{item.purpose}</span>{showLawyerColumn && <span><b>Lawyer</b>{item.lawyer}</span>}
                  <span><b>Status</b><Badge tone={item.status === 'Completed' ? 'success' : item.status === 'Cancelled' ? 'danger' : item.status === 'Adjourned' || item.status === 'Postponed' || item.status === 'Past hearing — review' ? 'warning' : 'info'}>{item.status}</Badge></span>
                  {activeTabKey === 'outcomes' && <><span><b>Outcome</b>{item.outcome}</span><span><b>Next Date</b>{toDisplayDateTime(item.nextDate)}</span></>}
                </div>
              </article>
            ))}
            {calendarItemMode !== 'hearings' && calendarTasks.filter((task) => task.status !== 'Completed').map((task) => <article className="module-grid-card hearing-task-card" key={`month-task-${task.id}`}><div className="module-grid-card-head"><strong><Link className="list-detail-link" to={`/calendar/new?task=${task.id}&mode=view`}>{task.title || 'Task'}</Link></strong><Badge tone="warning">Task</Badge></div><div className="module-grid-card-meta"><span><b>Due</b>{toDisplayDateTime(task.due || task.due_date)}</span><span><b>Type</b>{task.task_type || 'Task'}</span><span><b>Status</b>{task.status || 'Pending'}</span></div></article>)}
          </div>
        )}
        </>}
      </ContentCard>

      {/* Deadlines and Filing Checklist are temporarily hidden while this page displays hearing data only.
      <section className="hearings-lower-grid">
        <ContentCard title="Deadlines" description="Limitation, replies, evidence, and filing dates.">
          <div className="data-table deadline-table" aria-label="Deadline table">
            <div className="data-row data-head"><span>Deadline</span><span>Case</span><span>Date</span><span>Remaining</span><span>Risk / Status</span><span>Action</span></div>
            {loading && <p className="cases-table-placeholder">Loading deadlines...</p>}
            {!loading && deadlineRows.length === 0 && <p className="cases-table-placeholder">No deadlines found.</p>}
            {!loading && deadlineRows.map((item) => (
              <div className="data-row" key={item.id}>
                <strong>{item.deadline}</strong>
                <span>{item.matter}</span>
                <span>{item.date}</span>
                <span>{item.remaining}</span>
                <span><Badge tone={item.risk === 'High' ? 'danger' : item.risk === 'Low' ? 'success' : 'warning'}>{item.risk}</Badge> <Badge tone={item.status === 'Filed' ? 'success' : 'neutral'}>{item.status}</Badge></span>
                <ActionMenu
                  items={['Open', ...(item.status === 'Filed' ? ['Review Filing'] : []), 'Edit', 'Add Reminder', 'Assign Task', ...(item.status === 'Filed' ? [] : ['Mark Filed'])]}
                  itemRoutes={actionItemRoutes}
                  onAction={(action) => handleDeadlineAction(action, item.id)}
                />
              </div>
            ))}
          </div>
        </ContentCard>

        <ContentCard title="Filing Checklist" description="Recent checklists from your workspace.">
          <div className="hearing-checklist-preview">
            {loading && <span>Loading checklists...</span>}
            {!loading && checklistRows.length === 0 && <span>No filing checklists yet. Create one to track court filing items.</span>}
            {!loading && checklistRows.map((item) => (
              <span key={item.id} title={item.meta}>{item.label}{item.meta ? ` · ${item.meta}` : ''}</span>
            ))}
          </div>
          <Link className="primary-button" to="/court-deadlines/checklist">Open Checklist</Link>
        </ContentCard>
      </section> */}

      {recordDialog && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal hearing-record-modal" aria-label={`${recordDialog.type} details`} aria-modal="true" role="dialog">
            <div className="action-modal-heading">
              <span className="action-modal-icon">{recordDialog.type === 'hearing' ? <Gavel size={21} /> : <AlarmClock size={21} />}</span>
              <div>
                <strong>{recordDialog.type === 'hearing' ? 'Hearing Record' : recordDialog.type === 'filing' ? 'Filing Receipt' : 'Deadline Record'}</strong>
                <p>{recordDialog.type === 'filing' ? 'Review the filing proof and receipt details saved for this deadline.' : 'Complete saved details and recent activity for this record.'}</p>
              </div>
            </div>

            {recordLoading ? <p className="cases-table-placeholder">Loading complete record...</p> : recordDialog.type === 'hearing' ? (
              <div className="hearing-record-content">
                <section className="hearing-record-section"><h3>Hearing details</h3><div className="hearing-record-facts">
                  <div><small>Case</small><strong>{recordDialog.details.case_detail?.name || recordDialog.details.case_title || recordDialog.item.matter || '--'}</strong></div>
                  <div><small>Court / forum</small><strong>{hearingCourt(recordDialog.details, recordDialog.item.court || 'Court not specified')}</strong></div>
                  <div><small>Hearing date</small><strong>{formatHearingDateTime(recordDialog.details.hearing_datetime ? recordDialog.details : { hearing_datetime: recordDialog.item.rawDate, time_not_fixed: recordDialog.item.timeNotFixed })}</strong></div>
                  <div><small>Case number</small><strong>{recordDialog.details.case_number || recordDialog.item.caseNumber || '--'}</strong></div>
                  <div><small>Status</small><strong>{recordDialog.details.status || recordDialog.item.status || '--'}</strong></div>
                  <div><small>Purpose</small><strong>{recordDialog.details.purpose || recordDialog.item.purpose || '--'}</strong></div>
                  <div><small>Appearing lawyer</small><strong>{recordDialog.details.appearing_lawyer?.name || recordDialog.item.lawyer || '--'}</strong></div>
                </div></section>
                <section className="hearing-record-section"><h3>Outcome and next date</h3><div className="hearing-record-text"><small>Recorded outcome</small><p>{recordDialog.details.outcome || 'No outcome recorded.'}</p></div><div className="hearing-record-next-date"><CalendarDays size={18} /><span><small>Next hearing</small><strong>{toDisplayDateTime(recordDialog.details.next_hearing_datetime)}</strong></span></div></section>
                <section className="hearing-record-section"><h3>Hearing notes</h3><p className="hearing-record-notes">{recordDialog.details.notes || 'No additional notes.'}</p></section>
              </div>
            ) : (
              <div className="hearing-record-content hearing-record-content--deadline">
                {recordDialog.type !== 'filing' && <section className="hearing-record-section"><h3>Deadline details</h3><div className="hearing-record-facts">
                <div><strong>Deadline</strong><small>{recordDialog.details.title || recordDialog.item.deadline || '--'}</small></div>
                <div><strong>Case</strong><small>{recordDialog.details.case_detail?.name || recordDialog.item.matter || '--'}</small></div>
                <div><strong>Due Date</strong><small>{toDisplayDate(recordDialog.details.deadline_date || recordDialog.item.rawDate)}</small></div>
                <div><strong>Status</strong><small>{recordDialog.details.status || recordDialog.item.status || '--'}</small></div>
                <div><strong>Reminder</strong><small>{recordDialog.details.reminder || recordDialog.item.reminder || '--'}</small></div>
                <div><strong>Responsible Lawyer</strong><small>{recordDialog.details.responsible_lawyer?.name || recordDialog.item.responsibleLawyer || '--'}</small></div>
                <div><strong>Basis / Notes</strong><small>{recordDialog.details.basis_notes || '--'}</small></div>
                </div></section>}
                <section className="hearing-record-section"><h3>{recordDialog.details.status === 'Filed' ? 'Filing proof' : 'Filing details'}</h3>
                  {recordDialog.details.status === 'Filed' ? <div className="hearing-record-facts hearing-filing-facts">
                    <div><small>Filing status</small><strong><Badge tone="success">Filed</Badge></strong></div>
                    <div><small>Filing date</small><strong>{toDisplayDate(recordDialog.details.filed_date)}</strong></div>
                    <div><small>Diary / filing number</small><strong>{recordDialog.details.filing_reference || '--'}</strong></div>
                    <div><small>Filing method</small><strong>{recordDialog.details.filing_method || '--'}</strong></div>
                    <div className="hearing-filing-evidence"><small>Receipt / evidence reference</small><strong>{recordDialog.details.filing_evidence_reference || '--'}</strong></div>
                  </div> : <p className="hearing-record-notes">This deadline has not been marked filed yet.</p>}
                </section>
                {recordDialog.type !== 'filing' && <p className="hearing-record-open-hint">To review filing information later, choose ⋯ → Review Filing on this deadline row.</p>}
              </div>
            )}

            {!recordLoading && <section className="hearing-record-section hearing-record-activity"><h3>Activity history</h3>{recordDialog.activity.length ? <ol>{recordDialog.activity.map((entry) => <li key={entry.id}><span className="hearing-record-activity-dot" /><div><strong>{entry.action}</strong><small>{entry.actor || 'System'} · {toDisplayDateTime(entry.created_at)}{entry.reason ? ` · ${entry.reason}` : ''}</small></div></li>)}</ol> : <p>No changes have been recorded for this item yet.</p>}</section>}

            <div className="action-modal-actions">
              <button className="secondary-button" disabled={recordLoading} onClick={() => setRecordDialog(null)} type="button">Close</button>
              <button className="primary-button" disabled={recordLoading} onClick={() => navigate(recordDialog.type === 'hearing' ? `/court-deadlines/${recordDialog.item.id}` : `/court-deadlines/deadline/${recordDialog.item.id}`)} type="button">Edit Record</button>
            </div>
          </section>
        </div>
      )}

      {actionDialog && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Court record action" aria-modal="true" role="dialog">
            <form onSubmit={submitActionDialog}>
              <div className="action-modal-heading">
                <span className="action-modal-icon"><ClipboardCheck size={21} /></span>
                <div>
                  <strong>{actionDialog.type === 'outcome' ? 'Record Hearing Outcome' : actionDialog.type === 'next-date' ? 'Set Verified Next Date' : actionDialog.type === 'reminder' ? 'Update Deadline Reminder' : 'Confirm Filing Evidence'}</strong>
                  <p>{actionDialog.type === 'filed' ? 'A deadline should be marked filed only from a court receipt or e-filing acknowledgment.' : 'Keep this internal record aligned with the official court record.'}</p>
                </div>
              </div>

              {actionDialog.type === 'outcome' && <div className="form-grid case-form-grid">
                <label><span>Outcome Status *</span><select onChange={(event) => setActionValues((current) => ({ ...current, status: event.target.value }))} required value={actionValues.status}><option>Completed</option><option>Adjourned</option><option>Follow up</option><option>Cancelled</option></select></label>
                <label><span>Verified Source *</span><select onChange={(event) => setActionValues((current) => ({ ...current, source: event.target.value }))} required value={actionValues.source}><option>Signed court order</option><option>Official cause list</option><option>Registry confirmation</option></select></label>
                <label><span>Order / Record Date *</span><input onChange={(event) => setActionValues((current) => ({ ...current, recordedDate: event.target.value }))} required type="date" value={actionValues.recordedDate} /></label>
                <label className="case-wide"><span>Outcome Notes *</span><textarea onChange={(event) => setActionValues((current) => ({ ...current, notes: event.target.value }))} placeholder="Record the operative result without adding unverified conclusions." required value={actionValues.notes} /></label>
              </div>}

              {actionDialog.type === 'next-date' && <div className="form-grid case-form-grid">
                <label><span>Next Hearing Date & Time *</span><input onChange={(event) => setActionValues((current) => ({ ...current, nextDate: event.target.value }))} required type="datetime-local" value={actionValues.nextDate} /></label>
                <label><span>Verified Source *</span><select onChange={(event) => setActionValues((current) => ({ ...current, source: event.target.value }))} required value={actionValues.source}><option>Signed court order</option><option>Official cause list</option><option>Registry confirmation</option></select></label>
                <label className="case-wide"><span>Notes</span><textarea onChange={(event) => setActionValues((current) => ({ ...current, notes: event.target.value }))} placeholder="Purpose or directions for the next date." value={actionValues.notes} /></label>
              </div>}

              {actionDialog.type === 'reminder' && <div className="form-grid case-form-grid">
                <label><span>Reminder *</span><select onChange={(event) => setActionValues({ reminder: event.target.value })} required value={actionValues.reminder}><option>1 day before</option><option>3 days before</option><option>7 days before</option><option>14 days before</option></select></label>
              </div>}

              {actionDialog.type === 'filed' && <div className="form-grid case-form-grid">
                <label><span>Filing Date *</span><input onChange={(event) => setActionValues((current) => ({ ...current, filingDate: event.target.value }))} required type="date" value={actionValues.filingDate} /></label>
                <label><span>Diary / Filing No. *</span><input onChange={(event) => setActionValues((current) => ({ ...current, filingReference: event.target.value }))} placeholder="Official filing reference" required value={actionValues.filingReference} /></label>
                <label><span>Filing Method *</span><select onChange={(event) => setActionValues((current) => ({ ...current, filingMethod: event.target.value }))} required value={actionValues.filingMethod}><option>Physical filing</option><option>E-filing</option><option>Both</option></select></label>
                <label className="case-wide"><span>Receipt / Evidence Reference *</span><input onChange={(event) => setActionValues((current) => ({ ...current, evidenceReference: event.target.value }))} placeholder="Receipt name, acknowledgment number, or document location" required value={actionValues.evidenceReference} /></label>
              </div>}

              {error && <p role="alert">{error}</p>}

              <div className="action-modal-actions">
                <button className="secondary-button" disabled={actionSaving} onClick={() => setActionDialog(null)} type="button">Cancel</button>
                <button className="primary-button local-action-flow" disabled={actionSaving} type="submit">{actionSaving ? 'Saving...' : 'Save Record'}</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {statusAction && (
        <div className="action-modal-backdrop" role="presentation">
          <section aria-label="Confirm hearing status" aria-modal="true" className="action-modal" role="dialog">
            <div className="action-modal-heading">
              <span className="action-modal-icon"><ClipboardCheck size={21} /></span>
              <div><strong>{statusAction.action}?</strong><p>{statusAction.status === 'Scheduled' ? 'This will return the hearing to the active schedule.' : `This will set the hearing status to ${statusAction.status}.`}</p></div>
            </div>
            <div className="action-modal-actions">
              <button className="secondary-button" disabled={actionSaving} onClick={() => setStatusAction(null)} type="button">Cancel</button>
              <button className="primary-button" disabled={actionSaving} onClick={confirmStatusAction} type="button">{actionSaving ? 'Saving...' : 'Confirm'}</button>
            </div>
          </section>
        </div>
      )}

      {notice && <p className="action-toast" role="status">{notice}</p>}
      {error && <p className="cases-table-placeholder" role="alert">{error}</p>}
    </section>
  )
}

export default CourtDeadlines
