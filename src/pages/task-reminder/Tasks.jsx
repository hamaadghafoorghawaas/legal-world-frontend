import { AlarmClock, CalendarDays, CheckCircle2, Gavel, Plus, TrendingUp } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import { ActionMenu, Badge, Tabs, Toolbar, ViewToggle } from '../../components/UI'
import useTeamMemberOptions from '../../hooks/useTeamMemberOptions'
import { completeTask, deleteTask, fetchTaskDashboard, fetchTasks, reopenTask } from '../../services/taskReminderService'
import { TASK_TYPE_LABELS } from './taskOptions'

const priorityTone = { High: 'danger', Medium: 'warning', Low: 'success' }
const statusTone = { 'In Progress': 'info', Scheduled: 'purple', Pending: 'neutral', Completed: 'success', Overdue: 'danger' }
const statFallback = [
  ['Today', '8', 'Due today', '12%', 'blue', CheckCircle2],
  ['Hearings', '6', 'Next 7 days', '8%', 'teal', Gavel],
  ['Overdue', '3', 'Need action', '5%', 'purple', AlarmClock],
  ['Deadlines', '14', 'Upcoming', '7%', 'orange', CalendarDays],
]
const tabFilters = [
  {},
  { period: 'today' },
  { period: 'overdue' },
  { task_type: 'hearing' },
  { task_type: 'filing' },
]

function Tasks() {
  const [viewMode, setViewMode] = useState('list')
  const [activeTab, setActiveTab] = useState(0)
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

  const selectedPriority = filterValues.Priority
  const selectedStatus = filterValues.Status
  const selectedLawyer = showLawyerFilter ? filterValues.Lawyer : undefined

  const listFilters = useMemo(() => {
    const filters = [
      { label: 'Priority', options: ['High', 'Medium', 'Low'] },
      { label: 'Status', options: ['Pending', 'Scheduled', 'In Progress', 'Completed', 'Overdue'] },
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
          ['Today', String(summary.today || 0), 'Due today', '12%', 'blue', CheckCircle2],
          ['Overdue', String(summary.overdue || 0), 'Need action', '5%', 'purple', AlarmClock],
          ['Hearings', String(summary.hearings || 0), 'Hearing prep', '8%', 'teal', Gavel],
          ['Deadlines', String(summary.deadlines || 0), 'Upcoming', '7%', 'orange', CalendarDays],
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
    due: item.due || item.due_date || '--',
    taskType: TASK_TYPE_LABELS[item.task_type] || item.task_type || '--',
    priority: item.priority || 'Medium',
    status: item.status || 'Pending',
  }))
  const calendarGroups = rows.reduce((groups, item) => {
    const day = String(item.due).slice(0, 10)
    groups[day] = [...(groups[day] || []), item]
    return groups
  }, {})

  return (
    <section className="tasks-page" aria-label="Tasks and Reminders workspace">
      <PageHeader
        backLabel="Back to Dashboard"
        backTo="/dashboard"
        eyebrow="Tasks & Reminders"
        title="Tasks"
        description="Track work, reminders, hearings, and filing deadlines."
        action={<Link className="primary-button" to="/calendar/new"><Plus size={17} />Add Task</Link>}
      />

      <section className="cases-stat-grid" aria-label="Task summary">
        {(loadingSummary ? statFallback : stats).map(([label, value, detail, trend, tone, Icon]) => (
          <article className={`cases-stat cases-stat-${tone}`} key={label}>
            <div className="cases-stat-icon"><Icon aria-hidden="true" size={25} /></div>
            <span className="cases-stat-trend"><TrendingUp aria-hidden="true" size={14} />{trend}</span>
            <p>{label}</p>
            <strong>{loading ? '--' : value}</strong>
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
        {viewMode === 'list' ? (
          <div className="data-table tasks-table" aria-label="Task list table">
            <div className="data-row data-head">
              <span>Task</span><span>Related Case</span><span>Due</span><span>Type</span><span>Priority</span><span>Status</span><span>Action</span>
            </div>
            {loading && <p className="cases-table-placeholder">Loading tasks...</p>}
            {!loading && rows.length === 0 && <p className="cases-table-placeholder">No tasks found.</p>}
            {!loading && rows.map((item) => (
              <div className="data-row" key={item.id}>
                <strong><Link className="list-detail-link" to={`/calendar/new?task=${item.id}&mode=view`}>{item.title}</Link></strong>
                <span>{item.caseName}</span>
                {/* <span>{item.client}</span> */}
                {/* <span>{item.assignedTo}</span> */}
                <span>{item.due}</span>
                <span>{item.taskType}</span>
                <Badge tone={priorityTone[item.priority] || 'neutral'}>{item.priority}</Badge>
                <Badge tone={statusTone[item.status] || 'neutral'}>{item.status}</Badge>
                <ActionMenu itemRoutes={{ 'View Details': `/calendar/new?task=${item.id}&mode=view`, 'Edit Task': `/calendar/new?task=${item.id}&mode=edit` }} items={['View Details', 'Edit Task', item.status === 'Completed' ? 'Reopen' : 'Mark as Complete', 'Delete Task']} onAction={(action) => handleAction(action, item.id)} />
              </div>
            ))}
          </div>
        ) : viewMode === 'calendar' ? (
          <div className="task-calendar-view" aria-label="Task calendar">{Object.entries(calendarGroups).sort(([a], [b]) => a.localeCompare(b)).map(([day, items]) => <section key={day}><h3>{new Date(`${day}T00:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</h3>{items.map((item) => <article key={item.id}><Link to={`/calendar/new?task=${item.id}&mode=view`}>{item.title}</Link><span>{String(item.due).slice(11, 16) || 'All day'} · {item.taskType}</span><Badge tone={statusTone[item.status] || 'neutral'}>{item.status}</Badge></article>)}</section>)}</div>
        ) : (
          <div className="module-grid-view" aria-label="Task grid">
            {!loading && rows.length === 0 && <p className="cases-table-placeholder">No tasks found.</p>}
            {rows.map((item) => (
              <article className="module-grid-card" key={item.id}>
                <div className="module-grid-card-head"><strong><Link className="list-detail-link" to={`/calendar/new?task=${item.id}&mode=view`}>{item.title}</Link></strong><ActionMenu itemRoutes={{ 'View Details': `/calendar/new?task=${item.id}&mode=view`, 'Edit Task': `/calendar/new?task=${item.id}&mode=edit` }} items={['View Details', 'Edit Task', item.status === 'Completed' ? 'Reopen' : 'Mark as Complete', 'Delete Task']} onAction={(action) => handleAction(action, item.id)} /></div>
                <div className="module-grid-card-meta">
                  <span><b>Case</b>{item.caseName}</span><span><b>Client</b>{item.client}</span><span><b>Assigned To</b>{item.assignedTo}</span><span><b>Due</b>{item.due}</span>
                  <span><b>Priority</b><Badge tone={priorityTone[item.priority] || 'neutral'}>{item.priority}</Badge></span><span><b>Status</b><Badge tone={statusTone[item.status] || 'neutral'}>{item.status}</Badge></span>
                </div>
              </article>
            ))}
          </div>
        )}
      </ContentCard>

      {notice && <p className="action-toast" role="status">{notice}{undoTaskId && <button onClick={() => handleAction('Reopen', undoTaskId)} type="button">Undo</button>}</p>}
      {error && <p className="cases-table-placeholder" role="alert">{error}</p>}
    </section>
  )
}

export default Tasks
