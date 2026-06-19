import { ArrowLeft, ArrowRight, BriefcaseBusiness, CalendarDays, CheckCheck, ClipboardCheck, Edit3, Gavel, MessageSquareText, Plus, Trash2, TrendingUp } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { baseUrl, isLoggedIn } from '../../@utils/constants'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import { Badge, Tabs, Toolbar, ViewToggle } from '../../components/UI'

const filters = [
  { label: 'Status', options: ['New', 'Drafting', 'Filed', 'Under Hearing', 'Awaiting Order'] },
  { label: 'Case Type', options: ['Civil', 'Criminal', 'Family', 'Property', 'Corporate', 'Tax'] },
  { label: 'Court', options: ['High Court', 'District Court', 'Tribunal'] },
]

const fallbackCases = [
  ['Khan v Federation', 'Ahmed Khan', 'Constitutional', 'Sindh High Court', 'CP-148/2026', '03 Jun 2026', 'Under Hearing', 'Sara Malik'],
  ['Apex Textiles Pvt Ltd', 'Apex Textiles', 'Corporate', 'SECP Tribunal', 'ADV-22/2026', '12 Jun 2026', 'Drafting', 'Omar Raza'],
  ['Naveed Employment Claim', 'Naveed Ali', 'Labor', 'Labor Court', 'LC-887/2025', '18 Jun 2026', 'Awaiting Order', 'Hina Shah'],
  ['Estate of Rahman', 'Rahman Family', 'Civil', 'District Court', 'CS-310/2024', '25 Jun 2026', 'Filed', 'Bilal Noor'],
]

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

const getCaseValue = (item, key, fallback = '--') => item?.[key] || fallback

function Cases() {
  const [caseList, setCaseList] = useState([])
  const [filterValues, setFilterValues] = useState({})
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState('')
  const [searchValue, setSearchValue] = useState('')
  const [viewMode, setViewMode] = useState('list')

  const showNotice = (text) => {
    setNotice(text)
    window.setTimeout(() => setNotice(''), 2400)
  }

  const fetchCases = async () => {
    if (!isLoggedIn()) {
      setCaseList([])
      return
    }

    setLoading(true)
    try {
      const response = await fetch(`${baseUrl}/collaboration/case/management/`, {
        headers: getAuthHeaders(),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.detail || data.message || 'Unable to load cases.')
      setCaseList(normalizeList(data))
    } catch (error) {
      showNotice(error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchCases()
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

  const displayRows = liveRows.length ? liveRows : fallbackCases.map(([title, client, type, court, number, hearing, status, lawyer], index) => ({
    id: `demo-${index}`,
    title,
    client,
    type,
    court,
    number,
    hearing,
    status,
    lawyer,
  }))

  const filteredRows = displayRows.filter((item) => {
    const haystack = [item.title, item.client, item.type, item.court, item.number, item.status, item.lawyer].join(' ').toLowerCase()
    const matchesSearch = !searchValue || haystack.includes(searchValue.toLowerCase())
    const matchesStatus = !filterValues.Status || item.status === filterValues.Status
    const matchesType = !filterValues['Case Type'] || item.type === filterValues['Case Type']
    const matchesCourt = !filterValues.Court || item.court.includes(filterValues.Court)
    return matchesSearch && matchesStatus && matchesType && matchesCourt
  })

  const stats = [
    ['Total Cases', String(displayRows.length), 'All your cases', 'Live', 'blue', BriefcaseBusiness],
    ['Active Matters', String(displayRows.filter((item) => item.status !== 'Closed').length), 'Open and ongoing', 'Live', 'teal', Gavel],
    ['Upcoming Dates', String(displayRows.filter((item) => item.hearing && item.hearing !== '--').length), 'Tracked dates', 'Live', 'purple', CalendarDays],
    ['Tasks', String(caseList.reduce((sum, item) => sum + (item.tasks?.length || 0), 0) || 0), 'Case tasks', 'Live', 'orange', ClipboardCheck],
  ]

  const deleteCase = async (item) => {
    if (String(item.id).startsWith('demo-')) return

    setLoading(true)
    try {
      const response = await fetch(`${baseUrl}/collaboration/case/management/${item.id}/`, {
        headers: getAuthHeaders(),
        method: 'DELETE',
      })
      if (!response.ok) throw new Error('Unable to delete case.')
      showNotice('Case deleted successfully.')
      fetchCases()
    } catch (error) {
      showNotice(error.message)
    } finally {
      setLoading(false)
    }
  }

  const renderActions = (item) => (
    <div className="case-inline-actions">
      {!String(item.id).startsWith('demo-') && <Link aria-label="Edit case" className="icon-button" to={`/cases/edit/${item.id}`}><Edit3 size={16} /></Link>}
      {!String(item.id).startsWith('demo-') && <button aria-label="Delete case" className="icon-button" onClick={() => deleteCase(item)} type="button"><Trash2 size={16} /></button>}
    </div>
  )

  return (
    <section className="cases-page" aria-label="Case Management workspace">
      <PageHeader
        backLabel="Back to Dashboard"
        backTo="/dashboard"
        eyebrow="Case workspace"
        title="Case Management"
        description="Track cases, hearings, status, and lawyers."
        action={
          <div className="toolbar-actions">
            <Link className="secondary-button" state={{ source: 'case', preserveListState: true }} to="/communications"><MessageSquareText size={17} />Notes</Link>
            <Link className="secondary-button" to="/approvals"><CheckCheck size={17} />Approvals</Link>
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

      <ContentCard title="Case list" description={isLoggedIn() ? 'Search and manage matters.' : 'Showing design defaults until you sign in.'}>
        <Tabs tabs={['All', 'My Cases', 'Active', 'Closed']} />
        <Toolbar
          filterValues={filterValues}
          filters={filters}
          onFilterChange={(label, value) => setFilterValues((current) => ({ ...current, [label]: value }))}
          onSearchChange={setSearchValue}
          placeholder="Search case, client, court, FIR..."
          searchValue={searchValue}
          actions={<ViewToggle onChange={setViewMode} value={viewMode} />}
        />
        <div className="pipeline" aria-label="Case stages">
          {['All', 'Under Hearing', 'Drafting', 'Awaiting Order', 'Filed', 'Closed'].map((stage) => <span key={stage}>{stage}</span>)}
        </div>
        {viewMode === 'list' ? (
          <div className="data-table case-table" aria-label="Case list table">
            <div className="data-row data-head">
              <span>Case Title</span><span>Client</span><span>Type</span><span>Court</span><span>Case No.</span><span>Next Date</span><span>Status</span><span>Lawyer</span><span>Action</span>
            </div>
            {filteredRows.map((item) => (
              <div className="data-row" key={item.id}>
                <strong>{item.title}</strong><span>{item.client}</span><span>{item.type}</span><span>{item.court}</span><span>{item.number}</span><span>{item.hearing}</span>
                <Badge tone={statusTone[item.status] || 'neutral'}>{item.status}</Badge><span>{item.lawyer}</span>{renderActions(item)}
              </div>
            ))}
          </div>
        ) : (
          <div className="case-grid-view" aria-label="Case grid">
            {filteredRows.map((item) => (
              <article className="case-grid-card" key={item.id}>
                <div className="case-grid-card-head"><div><strong>{item.title}</strong><span>{item.client}</span></div>{renderActions(item)}</div>
                <div className="case-grid-card-meta">
                  <span><b>Type</b>{item.type}</span><span><b>Court</b>{item.court}</span><span><b>Case No.</b>{item.number}</span><span><b>Next Date</b>{item.hearing}</span>
                  <span><b>Lawyer</b>{item.lawyer}</span><span><b>Status</b><Badge tone={statusTone[item.status] || 'neutral'}>{item.status}</Badge></span>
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
