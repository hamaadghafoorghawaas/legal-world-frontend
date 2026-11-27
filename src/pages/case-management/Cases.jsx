import { Archive, ArrowLeft, ArrowRight, BriefcaseBusiness, CalendarDays, CheckCheck, Filter, Gavel, MessageSquareText, Plus, TrendingUp } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { baseUrl, isLoggedIn } from '../../@utils/constants'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import { ActionMenu, Badge, Tabs, Toolbar, ViewToggle } from '../../components/UI'
import { isFirmWorkspace } from '../../data/workspaceAccess'
import { fetchHearings } from '../../services/hearingService'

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

const formatDate = (value) => {
  if (!value) return '--'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

const localDateValue = (date = new Date()) => {
  const timezoneOffset = date.getTimezoneOffset() * 60000
  return new Date(date.getTime() - timezoneOffset).toISOString().slice(0, 10)
}

const isClosedCase = (item) => String(item.status || '').trim().toLowerCase() === 'closed'
const isActiveCase = (item) => !isClosedCase(item)

const isUpcomingHearing = (hearing) => {
  const status = String(hearing?.status || '').trim().toLowerCase()
  const hearingDate = new Date(hearing?.hearing_datetime)
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  return !['completed', 'cancelled'].includes(status)
    && !Number.isNaN(hearingDate.getTime())
    && hearingDate >= today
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
  const [notice, setNotice] = useState('')
  const [searchValue, setSearchValue] = useState('')
  const [viewMode, setViewMode] = useState('list')
  const [activeCaseTab, setActiveCaseTab] = useState(0)
  const [isArchiveView, setIsArchiveView] = useState(false)
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false)
  const [advancedFilters, setAdvancedFilters] = useState({ openedFrom: '', openedTo: '', court: '', hearing: '' })

  const showNotice = (text) => {
    setNotice(text)
    window.setTimeout(() => setNotice(''), 2400)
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
      if (searchValue) query.set('search', searchValue)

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
    client: item.client_name || item.client?.full_name || '--',
    type: item.case_type || item.type || 'General',
    court: item.court || item.forum || '--',
    number: item.case_number || item.number || String(item.id || '--'),
    hearing: formatDate(item.end_date || item.next_hearing),
    status: item.status || 'Active',
    lawyer: item.assigned?.name || item.assigned_name || '--',
    raw: item,
  })), [caseList])

  const displayRows = liveRows

  const clientOptions = useMemo(() => [...new Set(liveRows.map((item) => item.client).filter((value) => value && value !== '--'))].sort(), [liveRows])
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

  const filteredRows = displayRows.filter((item) => {
    const haystack = [item.title, item.client, item.type, item.court, item.number, item.status, item.lawyer].join(' ').toLowerCase()
    const matchesSearch = !searchValue || haystack.includes(searchValue.toLowerCase())
    const matchesStatus = !filterValues.Status || filterValues.Status === 'All' || item.status === filterValues.Status
    const matchesClient = !filterValues.Client || item.client === filterValues.Client
    const matchesType = !filterValues['Case Type'] || item.type === filterValues['Case Type']
    const matchesCourt = !filterValues.Court || item.court.includes(filterValues.Court)
    const hasUpcomingHearing = upcomingHearingsByCaseId.has(String(item.id))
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

  const stats = [
    ['Total Cases', String(displayRows.length), 'All your cases', 'Live', 'blue', BriefcaseBusiness],
    ['Active Cases', String(displayRows.filter(isActiveCase).length), 'Open and ongoing', 'Live', 'teal', Gavel],
    ['Upcoming Hearings', String(upcomingHearings.length), 'Scheduled hearings', 'Live', 'purple', CalendarDays],
    ['Archived Cases', String(displayRows.filter(isClosedCase).length), 'Archived cases', 'Live', 'orange', Archive],
  ]

  const archiveCase = async (item) => {
    if (String(item.id).startsWith('demo-')) return

    setLoading(true)
    try {
      const response = await fetch(`${baseUrl}/case-management/cases/${item.id}/`, {
        body: JSON.stringify({ is_archived: true }),
        headers: getAuthHeaders(),
        method: 'PATCH',
      })
      if (!response.ok) throw new Error('Unable to archive case.')
      showNotice('Case archived successfully.')
      caseListCache.clear()
      fetchCases(true)
    } catch (error) {
      showNotice(error.message)
    } finally {
      setLoading(false)
    }
  }

  const renderActions = (item) => (
    <ActionMenu
      itemRoutes={{
        Open: `/cases/view/${item.id}`,
        Edit: `/cases/edit/${item.id}`,
      }}
      items={isArchiveView ? ['Open', 'Edit'] : ['Open', 'Edit', 'Archive']}
      placement="left"
      onAction={(action) => {
        if (action !== 'Archive') return
        archiveCase(item)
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
        {stats.map(([label, value, detail, trend, tone, Icon]) => (
          <article className={`cases-stat cases-stat-${tone}`} key={label}>
            <div className="cases-stat-icon"><Icon aria-hidden="true" size={25} /></div>
            <span className="cases-stat-trend"><TrendingUp aria-hidden="true" size={14} />{trend}</span>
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
          placeholder="Search case, client, court, FIR..."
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
              <span>Case Title</span><span>Client</span><span>Type</span><span>Court</span><span>Case No.</span><span>Next Date</span><span>Status</span><span>Action</span>
            </div>
            {filteredRows.map((item) => (
              <div className="data-row case-list-row" key={item.id}>
                <strong><Link className="list-detail-link" to={`/cases/view/${item.id}`}>{item.title}</Link></strong><span className="case-list-client">{item.client}</span><span className="case-list-type">{item.type}</span><span className="case-list-court">{item.court}</span><span className="case-list-number">{item.number}</span><span className="case-list-hearing">{formatDate(upcomingHearingsByCaseId.get(String(item.id))?.hearing_datetime || item.raw?.next_hearing || item.raw?.end_date)}</span>
                <Badge tone={statusTone[item.status] || 'neutral'}>{item.status}</Badge>{renderActions(item)}
              </div>
            ))}
          </div>
        ) : (
          <div className="case-grid-view" aria-label="Case grid">
            {filteredRows.map((item) => (
              <article className="case-grid-card" key={item.id}>
                <div className="case-grid-card-head"><div><strong><Link className="list-detail-link" to={`/cases/view/${item.id}`}>{item.title}</Link></strong><span>{item.client}</span></div>{renderActions(item)}</div>
                <div className="case-grid-card-meta">
                  <span><b>Type</b>{item.type}</span><span><b>Court</b>{item.court}</span><span><b>Case No.</b>{item.number}</span><span><b>Next Date</b>{formatDate(upcomingHearingsByCaseId.get(String(item.id))?.hearing_datetime || item.raw?.next_hearing || item.raw?.end_date)}</span>
                  <span><b>Status</b><Badge tone={statusTone[item.status] || 'neutral'}>{item.status}</Badge></span>
                </div>
              </article>
            ))}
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
      {notice && <div className="action-toast" role="status">{notice}</div>}
    </section>
  )
}

export default Cases
