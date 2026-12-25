import { Archive, ArrowLeft, ArrowRight, BriefcaseBusiness, CalendarDays, CheckCheck, Filter, Gavel, MessageSquareText, Plus, TrendingUp } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { baseUrl, isLoggedIn } from '../../@utils/constants'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import { ActionMenu, Badge, Tabs, Toolbar, ViewToggle } from '../../components/UI'
import { isFirmWorkspace } from '../../data/workspaceAccess'
import { fetchHearings } from '../../services/hearingService'
import { formatPakistanDate, pakistanDateKey, pakistanToday } from '../../utils/pakistanTime'
import { formatDate as formatPreferredDate } from '../../utils/datePreferences'
import { displayCaseNumber } from '../../utils/caseNumber'
import { fetchClients } from '../../services/clientService'

const statusTone = {
  'Under Hearing': 'warning',
  Drafting: 'info',
  'Awaiting Order': 'purple',
  Filed: 'success',
  Investigation: 'info',
  Evidence: 'success',
  'Bail Hearing': 'purple',
  Active: 'success',
}

const getAuthHeaders = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${isLoggedIn()}`,
})

const normalizeList = (payload) => {
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.results)) return payload.results
  return []
}

const formatDate = (value) => formatPreferredDate(value, '--')

const localDateValue = (date = new Date()) => {
  const timezoneOffset = date.getTimezoneOffset() * 60000
  return new Date(date.getTime() - timezoneOffset).toISOString().slice(0, 10)
}

const isClosedCase = (item) => String(item.status || '').trim().toLowerCase() === 'closed'
const isActiveCase = (item) => !isClosedCase(item)

const isUpcomingHearing = (hearing) => {
  const status = String(hearing?.status || '').trim().toLowerCase()
  // Compare Pakistan calendar days, so a 9 PM hearing counts on its own day.
  const hearingDay = pakistanDateKey(hearing?.hearing_datetime)

  return !['completed', 'cancelled'].includes(status)
    && Boolean(hearingDay)
    && hearingDay >= pakistanToday()
}

const getCaseValue = (item, key, fallback = '--') => item?.[key] || fallback

const CASE_LIST_CACHE_MS = 30000
const caseListRequests = new Map()
const caseListCache = new Map()

const loadCaseList = (query, force = false) => {
  const queryString = query.toString()
  const cacheKey = queryString || 'all'
  const cached = caseListCache.get(cacheKey)

  if (!force && cached && Date.now() < cached.expiresAt) {
    return Promise.resolve(cached.data)
  }
  if (!force && caseListRequests.has(cacheKey)) {
    return caseListRequests.get(cacheKey)
  }

  const request = fetch(`${baseUrl}/case-management/cases/?${queryString}`, {
    headers: getAuthHeaders(),
  })
    .then(async (response) => {
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.detail || data.message || 'Unable to load cases.')
      const normalized = normalizeList(data)
      caseListCache.set(cacheKey, { data: normalized, expiresAt: Date.now() + CASE_LIST_CACHE_MS })
      return normalized
    })
    .finally(() => caseListRequests.delete(cacheKey))

  caseListRequests.set(cacheKey, request)
  return request
}

function Cases() {
  const isLawFirmWorkspace = isFirmWorkspace()
  const [caseList, setCaseList] = useState([])
  const [upcomingHearings, setUpcomingHearings] = useState([])
  const [filterValues, setFilterValues] = useState({})
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState(null)
  const noticeTimerRef = useRef(null)
  const [pendingArchive, setPendingArchive] = useState(null)
  const [searchValue, setSearchValue] = useState('')
  const [viewMode, setViewMode] = useState('list')
  const [activeCaseTab, setActiveCaseTab] = useState(0)
  const [isArchiveView, setIsArchiveView] = useState(false)
  // Workspace-wide counts from the server, the same numbers the Dashboard
  // shows. They do not follow the search box, filters or the archive view.
  const [caseSummary, setCaseSummary] = useState(null)
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false)
  const [advancedFilters, setAdvancedFilters] = useState({ openedFrom: '', openedTo: '', court: '', hearing: '' })
  const [filterClients, setFilterClients] = useState([])
  const [sort, setSort] = useState({ field: 'next_date', direction: 'asc' })

  // action: optional { label, onClick } shown as a button in the toast (Undo).
  const showNotice = (text, action = null) => {
    window.clearTimeout(noticeTimerRef.current)
    setNotice({ text, action })
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), action ? 8000 : 2400)
  }

  const fetchCases = async (force = false) => {
    if (!isLoggedIn()) {
      setCaseList([])
      return
    }

    setLoading(true)
    try {
      const query = new URLSearchParams()
      query.set('archived', String(isArchiveView))
      if (!isArchiveView && filterValues.Status && filterValues.Status !== 'All') query.set('status', filterValues.Status)
      if (filterValues['Case Type']) query.set('case_type', filterValues['Case Type'])
      if (filterValues.Court) query.set('court', filterValues.Court)
      const searchTerm = searchValue.trim()
      if (searchTerm) query.set('search', searchTerm)

      setCaseList(await loadCaseList(query, force))
    } catch (error) {
      showNotice(error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchCases()
  }, [filterValues, searchValue, isArchiveView])

  const requestCaseSummary = () => fetch(`${baseUrl}/case-management/cases/summary/`, { headers: getAuthHeaders() })
    .then((response) => (response.ok ? response.json() : null))
    // Cards show a dash until the summary loads; the list still works.
    .catch(() => null)

  const fetchCaseSummary = () => {
    if (!isLoggedIn()) return
    requestCaseSummary().then((summary) => { if (summary) setCaseSummary(summary) })
  }

  useEffect(() => {
    if (!isLoggedIn()) return undefined
    let isCurrent = true
    requestCaseSummary().then((summary) => { if (isCurrent && summary) setCaseSummary(summary) })
    return () => { isCurrent = false }
  }, [])

  useEffect(() => {
    if (!isLoggedIn()) return undefined

    let isCurrent = true
    fetchHearings({ from: localDateValue() })
      .then((hearings) => {
        if (isCurrent) setUpcomingHearings(hearings.filter(isUpcomingHearing))
      })
      .catch(() => {
        if (isCurrent) setUpcomingHearings([])
      })

    return () => {
      isCurrent = false
    }
  }, [])

  const liveRows = useMemo(() => caseList.map((item) => ({
    id: item.id,
    title: getCaseValue(item, 'name'),
    clientId: item.client != null && typeof item.client !== 'object' ? String(item.client) : item.client?.id != null ? String(item.client.id) : '',
    // Current name from the client record; cases whose client no longer exists show the saved text.
    client: item.client_display_name || item.client_name || item.client?.full_name || '--',
    clientExists: Boolean(item.client_display_name),
    clientArchived: Boolean(item.client_archived),
    type: item.case_type || item.type || 'General',
    court: item.court || item.forum || '--',
    number: displayCaseNumber(item),
    // Next date = the next future hearing of an open case; never the end date.
    hearing: item.status === 'Closed' ? '--' : formatDate(item.next_hearing?.hearing_datetime),
    status: item.status || 'Active',
    lawyer: item.assigned?.name || item.assigned_name || '--',
    raw: item,
  })), [caseList])

  const displayRows = liveRows

  // The filter must come from the client table itself, not historic names
  // embedded in case records. This prevents deleted/stale names appearing.
  const clientOptions = useMemo(() => filterClients
    .map((client) => ({
      value: String(client.id),
      label: `${client.display_name || client.name || `Client ${client.id}`}${client.is_archived || client.status === 'Archived' ? ' (archived)' : ''}`,
    }))
    .sort((first, second) => first.label.localeCompare(second.label)), [filterClients])

  useEffect(() => {
    let active = true
    fetchClients({ status: 'all', page_size: 1000 })
      .then((response) => { if (active) setFilterClients(response.items || []) })
      .catch(() => { if (active) setFilterClients([]) })
    return () => { active = false }
  }, [])
  const caseTypeOptions = useMemo(() => [...new Set(liveRows.map((item) => item.type).filter(Boolean))].sort(), [liveRows])
  const courtOptions = useMemo(() => [...new Set(liveRows.map((item) => item.court).filter((value) => value && value !== '--'))].sort(), [liveRows])

  const upcomingHearingsByCaseId = useMemo(
    () => upcomingHearings.reduce((hearingsByCase, hearing) => {
      if (!hearing.case_id) return hearingsByCase

      const caseId = String(hearing.case_id)
      const existing = hearingsByCase.get(caseId)
      if (!existing || new Date(hearing.hearing_datetime) < new Date(existing.hearing_datetime)) {
        hearingsByCase.set(caseId, hearing)
      }
      return hearingsByCase
    }, new Map()),
    [upcomingHearings],
  )

  // Next date: the next future hearing of an open case. Closed cases have none,
  // and the case's end date is never shown as a next date.
  const nextDateFor = (item) => (item.status === 'Closed' ? '' : upcomingHearingsByCaseId.get(String(item.id))?.hearing_datetime || item.raw?.next_hearing?.hearing_datetime || '')

  const filteredRows = displayRows.filter((item) => {
    const haystack = [item.title, item.client, item.type, item.court, item.number, item.status, item.lawyer, item.raw?.city, item.raw?.fir_diary, item.raw?.police_station].join(' ').toLowerCase()
    const searchTerm = searchValue.trim().toLowerCase()
    const matchesSearch = !searchTerm || haystack.includes(searchTerm)
    const matchesStatus = !filterValues.Status || filterValues.Status === 'All' || item.status === filterValues.Status
    const matchesClient = !filterValues.Client || item.clientId === filterValues.Client
    const matchesType = !filterValues['Case Type'] || item.type === filterValues['Case Type']
    const matchesCourt = !filterValues.Court || item.court.includes(filterValues.Court)
    const hasUpcomingHearing = item.status !== 'Closed' && upcomingHearingsByCaseId.has(String(item.id))
    const openedAt = item.raw?.start_date || item.raw?.created_at || ''
    const matchesOpenedFrom = !advancedFilters.openedFrom || (openedAt && openedAt.slice(0, 10) >= advancedFilters.openedFrom)
    const matchesOpenedTo = !advancedFilters.openedTo || (openedAt && openedAt.slice(0, 10) <= advancedFilters.openedTo)
    const matchesAdvancedCourt = !advancedFilters.court || item.court === advancedFilters.court
    const matchesHearing = !advancedFilters.hearing
      || (advancedFilters.hearing === 'upcoming' && hasUpcomingHearing)
      || (advancedFilters.hearing === 'none' && !hasUpcomingHearing)
    const matchesTab = isArchiveView || activeCaseTab === 0
      || (activeCaseTab === 1 && item.status === 'New')
      || (activeCaseTab === 2 && isActiveCase(item))
      || (activeCaseTab === 3 && hasUpcomingHearing)
      || (activeCaseTab === 4 && isClosedCase(item))
    return matchesSearch && matchesStatus && matchesClient && matchesType && matchesCourt && matchesOpenedFrom && matchesOpenedTo && matchesAdvancedCourt && matchesHearing && matchesTab
  })

  const sortedRows = useMemo(() => [...filteredRows].sort((first, second) => {
    const valueFor = (item) => {
      if (sort.field === 'title') return item.title
      if (sort.field === 'client') return item.client
      if (sort.field === 'status') return item.status
      return nextDateFor(item)
    }
    const firstValue = String(valueFor(first) || '')
    const secondValue = String(valueFor(second) || '')
    // Cases without a future hearing always stay below dated cases.
    if (sort.field === 'next_date' && (!firstValue || !secondValue)) {
      if (!firstValue && !secondValue) return 0
      return firstValue ? -1 : 1
    }
    const comparison = firstValue.localeCompare(secondValue, undefined, { numeric: true, sensitivity: 'base' })
    return sort.direction === 'asc' ? comparison : -comparison
  }), [filteredRows, sort, upcomingHearingsByCaseId])

  const toggleSort = (field) => setSort((current) => ({
    field,
    direction: current.field === field && current.direction === 'asc' ? 'desc' : 'asc',
  }))
  const sortHeader = (field, label) => {
    const active = sort.field === field
    const direction = active ? sort.direction : 'none'
    return <button aria-label={`Sort by ${label}${active ? `, currently ${direction}` : ''}`} aria-sort={direction} className={`case-sort-button ${active ? 'is-active' : ''}`} onClick={() => toggleSort(field)} type="button">{label}<span aria-hidden="true">{active ? (sort.direction === 'asc' ? ' ↑' : ' ↓') : ' ↕'}</span></button>
  }

  const summaryCount = (key) => (caseSummary ? String(caseSummary[key] ?? 0) : '—')
  const stats = [
    ['Total Cases', summaryCount('total'), 'All cases, including archived', 'Live', 'blue', BriefcaseBusiness],
    ['Active Cases', summaryCount('active'), 'Open and ongoing, not archived', 'Live', 'teal', Gavel],
    // Server count, same rule as Hearings & Calendar (hearing/upcoming.py), all dates ahead.
    ['Upcoming Hearings', summaryCount('upcoming_hearings'), 'All scheduled, from today on', 'Live', 'purple', CalendarDays],
    ['Archived Cases', summaryCount('archived'), 'Moved to the archive', 'Live', 'orange', Archive],
  ]

  // Archive and Restore are the same request with the flag flipped, so Undo
  // after an archive is simply a restore.
  const setCaseArchived = async (item, archived, { undoable = true } = {}) => {
    if (String(item.id).startsWith('demo-')) return

    setLoading(true)
    try {
      const response = await fetch(`${baseUrl}/case-management/cases/${item.id}/`, {
        body: JSON.stringify({ is_archived: archived }),
        headers: getAuthHeaders(),
        method: 'PATCH',
      })
      if (!response.ok) throw new Error(archived ? 'Unable to archive case.' : 'Unable to restore case.')
      const undo = undoable ? { label: 'Undo', onClick: () => setCaseArchived(item, !archived, { undoable: false }) } : null
      showNotice(archived ? `Case archived. ${item.title || ''}`.trim() : 'Case restored to active cases.', undo)
      caseListCache.clear()
      fetchCases(true)
      fetchCaseSummary()
    } catch (error) {
      showNotice(error.message)
    } finally {
      setLoading(false)
    }
  }

  const confirmArchive = () => {
    const item = pendingArchive
    setPendingArchive(null)
    if (item) setCaseArchived(item, true)
  }

  const renderActions = (item) => (
    <ActionMenu
      itemRoutes={{
        Open: `/cases/view/${item.id}`,
        Edit: `/cases/edit/${item.id}`,
      }}
      items={isArchiveView ? ['Open', 'Edit', 'Restore'] : ['Open', 'Edit', 'Archive']}
      placement="left"
      onAction={(action) => {
        if (action === 'Archive') setPendingArchive(item)
        if (action === 'Restore') setCaseArchived(item, false)
      }}
    />
  )

  const clearAdvancedFilters = () => setAdvancedFilters({ openedFrom: '', openedTo: '', court: '', hearing: '' })
  const toolbarFilters = [
    { label: 'Client', options: clientOptions },
    { label: 'Case Type', options: caseTypeOptions },
  ]

  return (
    <section className="cases-page" aria-label="Case Management workspace">
      <PageHeader
        backLabel="Back to Dashboard"
        backTo="/dashboard"
        eyebrow="Case workspace"
        title="Case Management"
        description="Manage your cases, hearings, and tasks."
        action={
          <div className="toolbar-actions">
            {isLawFirmWorkspace && <Link className="secondary-button" state={{ source: 'case', preserveListState: true }} to="/communications"><MessageSquareText size={17} />Notes</Link>}
            {isLawFirmWorkspace && <Link className="secondary-button" to="/approvals"><CheckCheck size={17} />Approvals</Link>}
            <Link className="primary-button" to="/cases/new"><Plus size={17} />Add New Case</Link>
          </div>
        }
      />

      <section className="cases-stat-grid" aria-label="Case summary">
        {stats.map(([label, value, detail, , tone, Icon]) => (
          <article className={`cases-stat cases-stat-${tone}`} key={label}>
            <div className="cases-stat-icon"><Icon aria-hidden="true" size={25} /></div>
            <p>{label}</p>
            <strong>{loading ? '...' : value}</strong>
            <small>{detail}</small>
            <Icon aria-hidden="true" className="cases-stat-watermark" size={92} strokeWidth={1.1} />
          </article>
        ))}
      </section>

      <ContentCard title={isArchiveView ? 'Archived Cases' : 'Cases'} description={isArchiveView ? 'Search and manage archived cases.' : (isLoggedIn() ? 'Search and manage cases.' : 'Showing design defaults until you sign in.')} action={<button className="archive-view-button local-action-flow" onClick={() => { setIsArchiveView((current) => !current); setActiveCaseTab(0); setFilterValues({}); clearAdvancedFilters() }} type="button">{isArchiveView ? <><ArrowLeft size={16} />Back to Cases</> : <><Archive size={16} />View Archived</>}</button>}>
        {!isArchiveView && <Tabs active={activeCaseTab} onChange={setActiveCaseTab} tabs={['All', 'New', 'Active', 'Upcoming Hearings', 'Closed']} />}
        <Toolbar
          filterValues={filterValues}
          filters={toolbarFilters}
          onFilterChange={(label, value) => setFilterValues((current) => ({ ...current, [label]: value }))}
          onSearchChange={setSearchValue}
          placeholder="Search case, client, court, city, FIR or police station..."
          searchValue={searchValue}
          actions={<><ViewToggle onChange={setViewMode} value={viewMode} /><button aria-expanded={showAdvancedFilters} className={`case-filter-toggle ${showAdvancedFilters ? 'is-active' : ''}`} onClick={() => setShowAdvancedFilters((current) => !current)} type="button"><Filter size={16} />Filters</button></>}
        />
        <div className="case-results-summary" aria-live="polite">
          <span><b>{filteredRows.length}</b> {filteredRows.length === 1 ? 'case' : 'cases'} found</span>
          {(searchValue || Object.values(filterValues).some(Boolean) || Object.values(advancedFilters).some(Boolean)) && <button onClick={() => { setSearchValue(''); setFilterValues({}); clearAdvancedFilters() }} type="button">Reset filters</button>}
        </div>
        {showAdvancedFilters && <div className="case-advanced-filters">
          <label><span>Opened From</span><input onChange={(event) => setAdvancedFilters((current) => ({ ...current, openedFrom: event.target.value }))} type="date" value={advancedFilters.openedFrom} /></label>
          <label><span>Opened To</span><input onChange={(event) => setAdvancedFilters((current) => ({ ...current, openedTo: event.target.value }))} type="date" value={advancedFilters.openedTo} /></label>
          <label><span>Court</span><select onChange={(event) => setAdvancedFilters((current) => ({ ...current, court: event.target.value }))} value={advancedFilters.court}><option value="">All Courts</option>{courtOptions.map((court) => <option key={court}>{court}</option>)}</select></label>
          <label><span>Next Hearing</span><select onChange={(event) => setAdvancedFilters((current) => ({ ...current, hearing: event.target.value }))} value={advancedFilters.hearing}><option value="">Any Date</option><option value="upcoming">Upcoming hearing</option><option value="none">No upcoming hearing</option></select></label>
          <button className="secondary-button local-action-flow" onClick={clearAdvancedFilters} type="button">Clear Filters</button>
        </div>}
        {/* <div className="pipeline" aria-label="Case stages">
          {['All', 'Under Hearing', 'Drafting', 'Awaiting Order', 'Filed', 'Closed'].map((stage) => <span key={stage}>{stage}</span>)}
        </div> */}
        {viewMode === 'list' ? (
          <div className="data-table case-table" aria-label="Case list table">
            <div className="data-row data-head">
              {sortHeader('title', 'Case Title')} {sortHeader('client', 'Client')}<span>Type</span><span>Court</span><span>Case No.</span>{sortHeader('next_date', 'Next Date')}{sortHeader('status', 'Status')}<span>Action</span>
            </div>
            {sortedRows.map((item) => (
              <div className="data-row case-list-row" key={item.id}>
                <strong><Link className="list-detail-link" to={`/cases/view/${item.id}`}>{item.title}</Link></strong><span className="case-list-client">{item.client}</span><span className="case-list-type">{item.type}</span><span className="case-list-court">{item.court}</span><span className="case-list-number">{item.number}</span><span className="case-list-hearing">{formatDate(nextDateFor(item))}</span>
                <Badge tone={statusTone[item.status] || 'neutral'}>{item.status}</Badge>{renderActions(item)}
              </div>
            ))}
            {!loading && !filteredRows.length && <div className="case-list-empty"><strong>No cases found</strong><span>{searchValue.trim() ? 'Try another search or clear the search.' : 'No cases match the selected filters.'}</span>{searchValue.trim() && <button onClick={() => setSearchValue('')} type="button">Clear search</button>}</div>}
          </div>
        ) : (
          <div className="case-grid-view" aria-label="Case grid">
            {sortedRows.map((item) => (
              <article className="case-grid-card" key={item.id}>
                <div className="case-grid-card-head"><div><strong><Link className="list-detail-link" to={`/cases/view/${item.id}`}>{item.title}</Link></strong><span>{item.client}</span></div>{renderActions(item)}</div>
                <div className="case-grid-card-meta">
                  <span><b>Type</b>{item.type}</span><span><b>Court</b>{item.court}</span><span><b>Case No.</b>{item.number}</span><span><b>Next Date</b>{formatPakistanDate(nextDateFor(item))}</span>
                  <span><b>Status</b><Badge tone={statusTone[item.status] || 'neutral'}>{item.status}</Badge></span>
                </div>
              </article>
            ))}
            {!loading && !filteredRows.length && <div className="case-list-empty"><strong>No cases found</strong><span>{searchValue.trim() ? 'Try another search or clear the search.' : 'No cases match the selected filters.'}</span>{searchValue.trim() && <button onClick={() => setSearchValue('')} type="button">Clear search</button>}</div>}
          </div>
        )}
        <div className="cases-table-footer">
          <span>Showing {filteredRows.length} of {displayRows.length} cases</span>
          <div className="cases-pagination" aria-label="Case list pages">
            <button aria-label="Previous page" type="button"><ArrowLeft aria-hidden="true" size={15} /></button>
            <button className="is-active" type="button">1</button>
            <button aria-label="Next page" type="button"><ArrowRight aria-hidden="true" size={15} /></button>
          </div>
        </div>
      </ContentCard>
      {pendingArchive && (
        <div className="action-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setPendingArchive(null) }} role="presentation">
          <section aria-labelledby="archive-case-title" aria-modal="true" className="action-modal" role="dialog">
            <div className="action-modal-heading">
              <span className="action-modal-icon is-warning"><Archive size={21} /></span>
              <div>
                <strong id="archive-case-title">Archive this case?</strong>
                <p>{pendingArchive.title} will move out of your active cases. Its tasks, documents and history are kept, and you can restore it any time from View Archived.</p>
              </div>
            </div>
            <div className="action-modal-actions">
              <button autoFocus className="secondary-button" onClick={() => setPendingArchive(null)} type="button">Cancel</button>
              <button className="primary-button" disabled={loading} onClick={confirmArchive} type="button"><Archive size={16} />Archive Case</button>
            </div>
          </section>
        </div>
      )}
      {notice && (
        <div className="action-toast action-toast-with-action" role="status">
          <span>{notice.text}</span>
          {notice.action && <button onClick={() => { setNotice(null); notice.action.onClick() }} type="button">{notice.action.label}</button>}
        </div>
      )}
    </section>
  )
}

export default Cases
