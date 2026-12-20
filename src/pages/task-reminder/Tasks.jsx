import { AlarmClock, ArrowDown, ArrowUp, ArrowUpDown, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Gavel, Plus } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import { ActionMenu, Badge, Tabs, Toolbar, ViewToggle } from '../../components/UI'
import useTeamMemberOptions from '../../hooks/useTeamMemberOptions'
import { completeTask, deleteTask, fetchTaskDashboard, fetchTasks, reopenTask } from '../../services/taskReminderService'
import { isFirmWorkspace } from '../../data/workspaceAccess'
import { taskDueLabel, weekdayDayMonthYear, clockTime } from '../../utils/taskSchedule'
import { TASK_TYPE_LABELS } from './taskOptions'

const priorityTone = { High: 'danger', Medium: 'warning', Low: 'success' }
const statusTone = { 'In Progress': 'info', Scheduled: 'purple', Pending: 'neutral', Completed: 'success', Overdue: 'danger' }
// The summary cards show counts only; the old trend badges were fixed
// numbers that did not describe anything.
const statFallback = [
  ['Today', '--', 'Due today', 'blue', CheckCircle2],
  ['Overdue', '--', 'Need action', 'purple', AlarmClock],
  ['Hearings', '--', 'Hearing prep', 'teal', Gavel],
  ['Deadlines', '--', 'Upcoming', 'orange', CalendarDays],
]
const PAGE_SIZE = 20
const PRIORITY_ORDER = { High: 0, Medium: 1, Low: 2 }
const STATUS_ORDER = { Overdue: 0, 'In Progress': 1, Pending: 2, Completed: 3 }
const SORT_COLUMNS = [
  ['title', 'Task'],
  ['caseName', 'Related Case'],
  ['dueKey', 'Due'],
  ['taskType', 'Type'],
  ['priorityRank', 'Priority'],
  ['statusRank', 'Status'],
]
const compareRows = (key, direction) => (a, b) => {
  const left = a[key]
  const right = b[key]
  // Empty values ("--", no due date) always go last.
  const leftEmpty = left === '' || left === '--' || left == null
  const rightEmpty = right === '' || right === '--' || right == null
  if (leftEmpty || rightEmpty) return leftEmpty === rightEmpty ? 0 : leftEmpty ? 1 : -1
  const result = typeof left === 'number' && typeof right === 'number'
    ? left - right
    : String(left).localeCompare(String(right), undefined, { numeric: true, sensitivity: 'base' })
  return direction === 'asc' ? result : -result
}
const tabFilters = [
  {},
  { period: 'today' },
  { period: 'overdue' },
  { task_type: 'hearing' },
  { task_type: 'filing' },
]

function Tasks() {
  const [viewMode, setViewMode] = useState('list')
  const [searchParams] = useSearchParams()
  // ?status=overdue (from the Dashboard's Overdue group) opens the Overdue tab.
  const [activeTab, setActiveTab] = useState(() => (searchParams.get('status') === 'overdue' ? 2 : 0))
  const [tasks, setTasks] = useState([])
  const [stats, setStats] = useState(statFallback)
  const [loading, setLoading] = useState(false)
  const [loadingSummary, setLoadingSummary] = useState(true)
  const [searchValue, setSearchValue] = useState('')
  const [filterValues, setFilterValues] = useState({})
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [undoTaskId, setUndoTaskId] = useState(null)
  const { lawyerNames, showLawyerFilter } = useTeamMemberOptions({ lawyersOnly: true })
  // Team fields (Assigned To) only mean something in a law-firm workspace.
  const showTeamFields = isFirmWorkspace()
  const [sort, setSort] = useState({ key: 'dueKey', direction: 'asc' })
  const [page, setPage] = useState(1)

  const selectedPriority = filterValues.Priority
  const selectedStatus = filterValues.Status
  const selectedLawyer = showLawyerFilter ? filterValues.Lawyer : undefined

  const listFilters = useMemo(() => {
    const filters = [
      { label: 'Priority', options: ['High', 'Medium', 'Low'] },
      // Only states a task can reach: Pending and In Progress are set in the task form, Completed with Complete, Overdue from the due date.
      { label: 'Status', options: ['Pending', 'In Progress', 'Completed', 'Overdue'] },
    ]
    if (showLawyerFilter) {
      filters.push({ label: 'Lawyer', options: lawyerNames })
    }
    return filters
  }, [lawyerNames, showLawyerFilter])

  const loadSummary = useCallback(async () => {
    setLoadingSummary(true)
    try {
      const summary = await fetchTaskDashboard()
      if (summary && typeof summary === 'object') {
        setStats([
          ['Today', String(summary.today || 0), 'Due today', 'blue', CheckCircle2],
          ['Overdue', String(summary.overdue || 0), 'Need action', 'purple', AlarmClock],
          ['Hearings', String(summary.hearings || 0), 'Hearing prep', 'teal', Gavel],
          ['Deadlines', String(summary.deadlines || 0), 'Upcoming', 'orange', CalendarDays],
        ])
      }
    } catch (err) {
      setError(err.message || 'Unable to load task summary.')
    } finally {
      setLoadingSummary(false)
    }
  }, [])

  // Only the newest request may update the list: while typing, an older
  // search can answer after a newer one.
  const latestLoadRef = useRef(0)
  const loadData = useCallback(async () => {
    const loadId = latestLoadRef.current + 1
    latestLoadRef.current = loadId
    setLoading(true)
    setPage(1)
    setError('')
    try {
      const taskData = await fetchTasks({
        ...tabFilters[activeTab],
        search: searchValue.trim() || undefined,
        priority: selectedPriority || undefined,
        status: selectedStatus || undefined,
        lawyer: selectedLawyer || undefined,
        period: tabFilters[activeTab]?.period || undefined,
      })
      if (loadId !== latestLoadRef.current) return
      setTasks(Array.isArray(taskData) ? taskData : [])
    } catch (err) {
      if (loadId !== latestLoadRef.current) return
      setError(err.message || 'Unable to load tasks.')
      setTasks([])
    } finally {
      if (loadId === latestLoadRef.current) setLoading(false)
    }
  }, [activeTab, searchValue, selectedPriority, selectedStatus, selectedLawyer])

  useEffect(() => {
    const timeoutId = window.setTimeout(loadSummary, 0)
    return () => window.clearTimeout(timeoutId)
  }, [loadSummary])

  useEffect(() => {
    // Wait for a pause in typing before searching.
    const timeoutId = window.setTimeout(loadData, searchValue ? 250 : 0)
    return () => window.clearTimeout(timeoutId)
  }, [loadData, searchValue])

  const refreshNotice = (message) => {
    setNotice(message)
    window.setTimeout(() => setNotice(''), 2500)
  }

  const handleAction = async (action, id) => {
    if (action === 'Mark as Complete') {
      try {
        await completeTask(id)
        refreshNotice('Task marked as completed.')
        setUndoTaskId(id)
        Promise.all([loadData(), loadSummary()])
      } catch (err) {
        setError(err.message || 'Unable to complete task.')
      }
      return
    }
    if (action === 'Reopen') {
      try {
        await reopenTask(id)
        setUndoTaskId(null)
        refreshNotice('Task reopened.')
        await Promise.all([loadData(), loadSummary()])
      } catch (err) {
        setError(err.message || 'Unable to reopen task.')
      }
      return
    }
    if (action === 'Delete Task') {
      if (!window.confirm('Delete this task permanently?')) return
      try {
        await deleteTask(id)
        refreshNotice('Task deleted successfully.')
        await Promise.all([loadData(), loadSummary()])
      } catch (err) {
        setError(err.message || 'Unable to delete task.')
      }
      return
    }
    refreshNotice(`Action "${action}" triggered for task ${id}.`)
  }

  const rows = tasks.map((item) => ({
    id: item.id,
    title: item.title || '--',
    caseName: item.case_name || item.case?.name || item.case_title || '--',
    client: item.client_name || item.client?.full_name || '--',
    assignedTo: [item.lawyer_name || item.assigned?.name || item.assigned_lawyer?.name, item.support_name || item.support?.name || item.support_staff?.name]
      .filter((name, index, names) => name && names.indexOf(name) === index)
      .join(' · ') || '--',
    dueDate: String(item.due_date || item.due || '').slice(0, 10),
    dueTime: item.due_time || String(item.due || '').slice(11, 16),
    due: taskDueLabel(item.due_date || item.due, item.due_time || String(item.due || '').slice(11, 16)) || 'No due date',
    // Sorts by date, then time; a task with no time comes first on its day.
    dueKey: item.due_date || item.due ? `${String(item.due_date || item.due).slice(0, 10)} ${String(item.due_time || String(item.due || '').slice(11, 16) || '00:00').slice(0, 5)}` : '',
    taskType: TASK_TYPE_LABELS[item.task_type] || item.task_type || '--',
    priority: item.priority || 'Medium',
    priorityRank: PRIORITY_ORDER[item.priority || 'Medium'] ?? 1,
    status: item.status || 'Pending',
    statusRank: STATUS_ORDER[item.status || 'Pending'] ?? 2,
  }))
  const sortedRows = [...rows].sort(compareRows(sort.key, sort.direction))
  const pageCount = Math.max(1, Math.ceil(sortedRows.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const pageRows = sortedRows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
  const toggleSort = (key) => {
    setSort((current) => ({ key, direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc' }))
    setPage(1)
  }
  const sortLabel = (key, label) => {
    const active = sort.key === key
    const Icon = !active ? ArrowUpDown : sort.direction === 'asc' ? ArrowUp : ArrowDown
    return (
      <span aria-sort={active ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'} key={key} role="columnheader">
        <button className={`task-sort-button${active ? ' is-active' : ''}`} onClick={() => toggleSort(key)} title={`Sort by ${label}`} type="button">{label}<Icon aria-hidden="true" size={13} /></button>
      </span>
    )
  }
  const pager = sortedRows.length > PAGE_SIZE && (
    <nav aria-label="Task pages" className="task-pager">
      <span>{(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, sortedRows.length)} of {sortedRows.length} tasks</span>
      <button aria-label="Previous page" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)} type="button"><ChevronLeft size={16} /></button>
      <span aria-current="page">Page {currentPage} of {pageCount}</span>
      <button aria-label="Next page" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)} type="button"><ChevronRight size={16} /></button>
    </nav>
  )
  const calendarGroups = rows.reduce((groups, item) => {
    const day = item.dueDate || 'none'
    groups[day] = [...(groups[day] || []), item]
    return groups
  }, {})

  return (
    <section className="tasks-page" aria-label="Tasks and Reminders workspace">
      <PageHeader
        backLabel="Back to Dashboard"
        backTo="/dashboard"
        eyebrow="Tasks & Reminders"
        title="Tasks & Reminders"
        description="Track work, reminders, hearings, and filing deadlines."
        action={<Link className="primary-button" to="/calendar/new"><Plus size={17} />Add Task</Link>}
      />

      <section className="cases-stat-grid" aria-label="Task summary">
        {(loadingSummary ? statFallback : stats).map(([label, value, detail, tone, Icon]) => (
          <article className={`cases-stat cases-stat-${tone}`} key={label}>
            <div className="cases-stat-icon"><Icon aria-hidden="true" size={25} /></div>
            <p>{label}</p>
            <strong>{loadingSummary ? '--' : value}</strong>
            <small>{detail}</small>
            <Icon aria-hidden="true" className="cases-stat-watermark" size={92} strokeWidth={1.1} />
          </article>
        ))}
      </section>

      <ContentCard title="Task List" description="Search and manage work.">
        <Tabs tabs={['All', 'Today', 'Overdue', 'Hearings', 'Deadlines']} active={activeTab} onChange={setActiveTab} />
        <Toolbar
          placeholder="Search task, case, client, lawyer..."
          filters={listFilters}
          searchValue={searchValue}
          onSearchChange={setSearchValue}
          filterValues={filterValues}
          onFilterChange={(label, value) => setFilterValues((current) => ({ ...current, [label]: value }))}
          actions={<span className="task-view-actions"><ViewToggle onChange={setViewMode} value={viewMode} /><button className={viewMode === 'calendar' ? 'is-active' : ''} onClick={() => setViewMode('calendar')} type="button"><CalendarDays size={16} />Calendar</button></span>}
        />
        {viewMode === 'list' ? (<>
          <div className="data-table tasks-table" aria-label="Task list table">
            <div className="data-row data-head" role="row">
              {SORT_COLUMNS.map(([key, label]) => sortLabel(key, label))}<span role="columnheader">Action</span>
            </div>
            {loading && <p className="cases-table-placeholder">Loading tasks...</p>}
            {!loading && rows.length === 0 && <p className="cases-table-placeholder">No tasks found.</p>}
            {!loading && pageRows.map((item) => (
              <div className="data-row" key={item.id}>
                <strong><Link className="list-detail-link" to={`/calendar/new?task=${item.id}&mode=view`}>{item.title}</Link></strong>
                <span>{item.caseName}</span>
                <span><time dateTime={item.dueKey ? item.dueKey.replace(' ', 'T') : undefined}>{item.due}</time></span>
                <span>{item.taskType}</span>
                <Badge tone={priorityTone[item.priority] || 'neutral'}>{item.priority}</Badge>
                <Badge tone={statusTone[item.status] || 'neutral'}>{item.status}</Badge>
                <ActionMenu itemRoutes={{ 'View Details': `/calendar/new?task=${item.id}&mode=view`, 'Edit Task': `/calendar/new?task=${item.id}&mode=edit` }} items={['View Details', 'Edit Task', item.status === 'Completed' ? 'Reopen' : 'Mark as Complete', 'Delete Task']} onAction={(action) => handleAction(action, item.id)} />
              </div>
            ))}
          </div>
          {pager}</>
        ) : viewMode === 'calendar' ? (
          <div className="task-calendar-view" aria-label="Task calendar">{Object.entries(calendarGroups).sort(([a], [b]) => (a === 'none') - (b === 'none') || a.localeCompare(b)).map(([day, items]) => <section key={day}><h3>{day === 'none' ? 'No due date' : weekdayDayMonthYear(day)}</h3>{items.map((item) => <article key={item.id}><Link to={`/calendar/new?task=${item.id}&mode=view`}>{item.title}</Link><span>{clockTime(item.dueTime) || 'Any time'} · {item.taskType}</span><Badge tone={statusTone[item.status] || 'neutral'}>{item.status}</Badge></article>)}</section>)}</div>
        ) : (<>
          <label className="task-grid-sort"><span>Sort by</span><select onChange={(event) => { const [key, direction] = event.target.value.split(':'); setSort({ key, direction }); setPage(1) }} value={`${sort.key}:${sort.direction}`}>
            {SORT_COLUMNS.flatMap(([key, label]) => [<option key={`${key}:asc`} value={`${key}:asc`}>{label} {key === 'dueKey' ? '(earliest first)' : '(A–Z / high first)'}</option>, <option key={`${key}:desc`} value={`${key}:desc`}>{label} {key === 'dueKey' ? '(latest first)' : '(Z–A / low first)'}</option>])}
          </select></label>
          <div className="module-grid-view" aria-label="Task grid">
            {!loading && rows.length === 0 && <p className="cases-table-placeholder">No tasks found.</p>}
            {!loading && pageRows.map((item) => (
              <article className="module-grid-card" key={item.id}>
                <div className="module-grid-card-head"><strong><Link className="list-detail-link" to={`/calendar/new?task=${item.id}&mode=view`}>{item.title}</Link></strong><ActionMenu itemRoutes={{ 'View Details': `/calendar/new?task=${item.id}&mode=view`, 'Edit Task': `/calendar/new?task=${item.id}&mode=edit` }} items={['View Details', 'Edit Task', item.status === 'Completed' ? 'Reopen' : 'Mark as Complete', 'Delete Task']} onAction={(action) => handleAction(action, item.id)} /></div>
                <div className="module-grid-card-meta">
                  <span><b>Case</b>{item.caseName}</span><span><b>Client</b>{item.client}</span>{showTeamFields && <span><b>Assigned To</b>{item.assignedTo}</span>}<span><b>Due</b>{item.due}</span>
                  <span><b>Priority</b><Badge tone={priorityTone[item.priority] || 'neutral'}>{item.priority}</Badge></span><span><b>Status</b><Badge tone={statusTone[item.status] || 'neutral'}>{item.status}</Badge></span>
                </div>
              </article>
            ))}
          </div>
          {pager}</>
        )}
      </ContentCard>

      {notice && <p className="action-toast" role="status">{notice}{undoTaskId && <button onClick={() => handleAction('Reopen', undoTaskId)} type="button">Undo</button>}</p>}
      {error && <p className="cases-table-placeholder" role="alert">{error}</p>}
    </section>
  )
}

export default Tasks
