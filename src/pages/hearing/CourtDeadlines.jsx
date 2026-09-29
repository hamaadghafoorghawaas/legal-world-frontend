import { AlarmClock, CalendarDays, ClipboardCheck, Gavel, Plus, TrendingUp } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import { ActionMenu, Badge, Tabs, Toolbar, ViewToggle } from '../../components/UI'
import { COURT_OPTIONS } from '../../data/courtOptions'
import useTeamMemberOptions from '../../hooks/useTeamMemberOptions'
import {
  fetchHearingDashboard,
  fetchHearingDeadlines,
  fetchHearings,
  fetchFilingChecklists,
  markDeadlineFiled,
} from '../../services/hearingService'

const statFallback = [
  ['Hearings Today', '7', 'Across 4 courts', 'Live', 'blue', Gavel],
  ['Limitation Risks', '3', 'Due soon', 'Live', 'teal', AlarmClock],
  ['Checklists', '11', 'Ready', 'Live', 'purple', ClipboardCheck],
  ['Deadlines', '19', 'Upcoming', 'Live', 'orange', CalendarDays],
]

function toDisplayDate(value) {
  if (!value) return '--'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

function CourtDeadlines() {
  const navigate = useNavigate()
  const [viewMode, setViewMode] = useState('list')
  const [activeTab, setActiveTab] = useState(0)
  const [hearings, setHearings] = useState([])
  const [deadlines, setDeadlines] = useState([])
  const [checklists, setChecklists] = useState([])
  const [stats, setStats] = useState(statFallback)
  const [loading, setLoading] = useState(false)
  const [loadingSummary, setLoadingSummary] = useState(false)
  const [searchValue, setSearchValue] = useState('')
  const [filterValues, setFilterValues] = useState({})
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const { lawyerNames, showLawyerFilter } = useTeamMemberOptions({ lawyersOnly: true })

  const causeListFilters = useMemo(() => {
    const filters = [
      { label: 'Court', options: COURT_OPTIONS },
      { label: 'Status', options: ['Awaiting call', 'Ready', 'Pending', 'Listed'] },
    ]
    if (showLawyerFilter) {
      filters.splice(1, 0, { label: 'Lawyer', options: lawyerNames })
    }
    return filters
  }, [lawyerNames, showLawyerFilter])

  const getHearingQuery = () => {
    const payload = {
      search: searchValue || undefined,
      court: filterValues.Court || undefined,
      lawyer: showLawyerFilter ? (filterValues.Lawyer || undefined) : undefined,
      status: filterValues.Status || undefined,
    }

    const tab = ['today', 'this_week', 'court_wise', 'lawyer_wise', 'outcomes'][activeTab] || 'today'
    if (tab === 'today') payload.tab = 'today'
    if (tab === 'this_week') payload.tab = 'this_week'

    return payload
  }

  const getDeadlineQuery = () => ({
    search: searchValue || undefined,
    court: filterValues.Court || undefined,
    status: filterValues.Status || undefined,
  })

  const loadData = async () => {
    setLoading(true)
    setError('')

    try {
      const [summary, hearingData, deadlineData, checklistData] = await Promise.all([
        fetchHearingDashboard(),
        fetchHearings(getHearingQuery()),
        fetchHearingDeadlines(getDeadlineQuery()),
        fetchFilingChecklists({ limit: 20 }),
      ])

      if (summary && typeof summary === 'object') {
        setStats([
          ['Hearings Today', String(summary.hearings_today || 0), 'Across 4 courts', 'Live', 'blue', Gavel],
          ['Limitation Risks', String(summary.limitation_risks || 0), 'Due soon', 'Live', 'teal', AlarmClock],
          ['Checklists', String(summary.ready_checklists || 0), 'Ready', 'Live', 'purple', ClipboardCheck],
          ['Deadlines', String(summary.upcoming_deadlines || 0), 'Upcoming', 'Live', 'orange', CalendarDays],
        ])
      }

      setHearings(Array.isArray(hearingData) ? hearingData : [])
      setDeadlines(Array.isArray(deadlineData) ? deadlineData : [])
      setChecklists(Array.isArray(checklistData) ? checklistData : [])
    } catch (err) {
      setError(err.message || 'Unable to load hearing section data.')
      setHearings([])
      setDeadlines([])
      setChecklists([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    setLoadingSummary(true)
    const loadDashboardOnly = async () => {
      try {
        const summary = await fetchHearingDashboard()
        if (summary && typeof summary === 'object') {
          setStats([
            ['Hearings Today', String(summary.hearings_today || 0), 'Across 4 courts', 'Live', 'blue', Gavel],
            ['Limitation Risks', String(summary.limitation_risks || 0), 'Due soon', 'Live', 'teal', AlarmClock],
            ['Checklists', String(summary.ready_checklists || 0), 'Ready', 'Live', 'purple', ClipboardCheck],
            ['Deadlines', String(summary.upcoming_deadlines || 0), 'Upcoming', 'Live', 'orange', CalendarDays],
          ])
        }
      } catch (err) {
        setError((err && err.message) || 'Unable to load hearing summary.')
      } finally {
        setLoadingSummary(false)
      }
    }

    loadDashboardOnly()
    loadData()
  }, [])

  useEffect(() => {
    loadData()
  }, [activeTab, searchValue, filterValues.Court, filterValues.Lawyer, filterValues.Status, showLawyerFilter])

  const clearNotice = () => {
    window.setTimeout(() => setNotice(''), 2200)
  }

  const actionItemRoutes = {
    Open: '/court-deadlines',
    'Add Outcome': '/court-deadlines',
    'Set Next Date': '/court-deadlines',
    'Upload Order': '/court-deadlines',
    'Create Task': '/calendar/new',
    'Add Reminder': '/calendar/new',
    'Assign Task': '/calendar/new',
    'Mark Filed': '/court-deadlines',
  }

  const handleHearingAction = (action, id) => {
    if (action === 'Open') {
      navigate(`/court-deadlines/${id}`)
      return
    }
    setNotice(`Action "${action}" triggered for hearing ${id}.`)
    clearNotice()
  }

  const handleDeadlineAction = async (action, id) => {
    if (action === 'Mark Filed') {
      try {
        await markDeadlineFiled(id)
        setNotice('Deadline marked as filed.')
        await loadData()
      } catch (apiError) {
        setError(apiError.message || 'Unable to mark deadline.')
      }
      clearNotice()
      return
    }

    setNotice(`Action "${action}" triggered for deadline ${id}.`)
    clearNotice()
  }

  const hearingRows = hearings.map((item) => ({
    id: item.id,
    time: item.time || '--',
    court: item.court_forum || '--',
    matter: item.case_title || '--',
    purpose: item.purpose || '--',
    lawyer: item.appearing_lawyer?.name || item.lawyer || '--',
    status: item.status || '--',
  }))

  const deadlineRows = deadlines.map((item) => ({
    id: item.id,
    deadline: item.title || item.deadline_type || '--',
    matter: item.case_title || '--',
    date: toDisplayDate(item.deadline_date),
    remaining: item.remaining || '--',
    risk: item.risk || 'Medium',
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
  })

  const tabs = ['Today', 'This Week', 'Court Wise', 'Lawyer Wise', 'Outcomes']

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
            <Link className="secondary-button" to="/court-deadlines/checklist"><ClipboardCheck size={17} />Checklist</Link>
            <Link className="secondary-button" to="/court-deadlines/deadline"><AlarmClock size={17} />Add Deadline</Link>
            <Link className="primary-button" to="/court-deadlines/new"><Plus size={17} />Add Hearing</Link>
          </div>
        }
      />

      <section className="cases-stat-grid" aria-label="Hearing summary">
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

      <ContentCard title="Cause List" description="Today's court appearances.">
        <Tabs tabs={tabs} onChange={setActiveTab} />
        <Toolbar
          placeholder="Search court, judge, case, lawyer..."
          filters={causeListFilters}
          searchValue={searchValue}
          onSearchChange={setSearchValue}
          filterValues={filterValues}
          onFilterChange={(label, value) => setFilterValues((current) => ({ ...current, [label]: value }))}
          actions={<ViewToggle onChange={setViewMode} value={viewMode} />}
        />
        {viewMode === 'list' ? (
          <div className="data-table hearing-table" aria-label="Cause list table">
            <div className="data-row data-head"><span>Time</span><span>Court</span><span>Case</span><span>Purpose</span><span>Lawyer</span><span>Status</span><span>Action</span></div>
            {loading && <p className="cases-table-placeholder">Loading hearing list...</p>}
            {!loading && hearingRows.length === 0 && <p className="cases-table-placeholder">No hearing entries found.</p>}
            {!loading && hearingRows.map((item) => (
              <div className="data-row" key={item.id}>
                <strong>{item.time}</strong><span>{item.court}</span><span>{item.matter}</span><span>{item.purpose}</span><span>{item.lawyer}</span>
                <Badge tone="info">{item.status}</Badge>
                <ActionMenu
                  items={['Open', 'Add Outcome', 'Set Next Date', 'Upload Order', 'Create Task']}
                  itemRoutes={actionItemRoutes}
                  onAction={(action) => handleHearingAction(action, item.id)}
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="module-grid-view" aria-label="Cause list grid">
            {loading && <p className="cases-table-placeholder">Loading hearing list...</p>}
            {!loading && hearingRows.length === 0 && <p className="cases-table-placeholder">No hearing entries found.</p>}
            {!loading && hearingRows.map((item) => (
              <article className="module-grid-card" key={item.id}>
                <div className="module-grid-card-head"><strong>{item.matter}</strong><ActionMenu
                  items={['Open', 'Add Outcome', 'Set Next Date', 'Upload Order', 'Create Task']}
                  itemRoutes={actionItemRoutes}
                  onAction={(action) => handleHearingAction(action, item.id)}
                /></div>
                <div className="module-grid-card-meta">
                  <span><b>Time</b>{item.time}</span><span><b>Court</b>{item.court}</span><span><b>Purpose</b>{item.purpose}</span><span><b>Lawyer</b>{item.lawyer}</span>
                  <span><b>Status</b><Badge tone="info">{item.status}</Badge></span>
                </div>
              </article>
            ))}
          </div>
        )}
      </ContentCard>

      <section className="hearings-lower-grid">
        <ContentCard title="Deadlines" description="Limitation, replies, evidence, and filing dates.">
          <div className="data-table deadline-table" aria-label="Deadline table">
            <div className="data-row data-head"><span>Deadline</span><span>Case</span><span>Date</span><span>Remaining</span><span>Risk</span><span>Action</span></div>
            {loading && <p className="cases-table-placeholder">Loading deadlines...</p>}
            {!loading && deadlineRows.length === 0 && <p className="cases-table-placeholder">No deadlines found.</p>}
            {!loading && deadlineRows.map((item) => (
              <div className="data-row" key={item.id}>
                <strong>{item.deadline}</strong>
                <span>{item.matter}</span>
                <span>{item.date}</span>
                <span>{item.remaining}</span>
                <Badge tone={item.risk === 'High' ? 'danger' : item.risk === 'Low' ? 'success' : 'warning'}>{item.risk}</Badge>
                <ActionMenu
                  items={['Open', 'Add Reminder', 'Assign Task', 'Mark Filed']}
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
      </section>

      {notice && <p className="action-toast" role="status">{notice}</p>}
      {error && <p className="cases-table-placeholder" role="alert">{error}</p>}
    </section>
  )
}

export default CourtDeadlines
