import { ArrowLeft, ArrowRight, BadgeDollarSign, BriefcaseBusiness, Plus, ShieldCheck, TrendingUp, UserRoundCheck, UsersRound } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import { fetchClients, archiveClient, updateClientStatus } from '../../services/clientService'
import { ActionMenu, Badge, Tabs, Toolbar, ViewToggle } from '../../components/UI'

const statusTone = {
  Active: 'success',
  Review: 'warning',
  'KYC Due': 'purple',
  Suspended: 'warning',
}
const pipelineStages = ['All', 'Active', 'KYC Due', 'Review', 'High Value', 'Archived']
const pageLimits = [8, 12, 24]

const defaultClientStats = [
  ['Total Clients', '214', 'Individuals & companies', '10%', 'blue', UsersRound],
  ['Active Clients', '88', 'With open work', '6%', 'teal', UserRoundCheck],
  ['Open Cases', '126', 'Linked matters', '9%', 'purple', BriefcaseBusiness],
  ['Outstanding', 'PKR 8.1M', '31 clients', '4%', 'orange', BadgeDollarSign],
]

function moneyFormat(value) {
  const num = Number(value ?? 0)
  if (Number.isNaN(num)) return 'PKR 0'
  return `PKR ${new Intl.NumberFormat('en-PK').format(num)}`
}

function safeName(initials) {
  if (!initials || !initials.length) return 'CL'
  return initials
    .split(' ')
    .map((part) => part?.trim()?.[0] ?? '')
    .filter(Boolean)
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

function Clients() {
  const [viewMode, setViewMode] = useState('list')
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState({})
  const [tabIndex, setTabIndex] = useState(0)
  const [pipelineFilter, setPipelineFilter] = useState('All')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(pageLimits[0])
  const [totalPages, setTotalPages] = useState(1)
  const [totalCount, setTotalCount] = useState(0)
  const [clients, setClients] = useState([])
  const [statsClients, setStatsClients] = useState(null)

  const stats = useMemo(() => {
    const activeClients = statsClients
      ? statsClients.filter((item) => item.status === 'Active').length
      : 0
    const openCases = statsClients ? statsClients.reduce((acc, item) => acc + Number(item.active_cases || 0), 0) : 0
    const outstanding = statsClients ? statsClients.reduce((acc, item) => acc + Number(item.outstanding_balance || 0), 0) : 0

    return [
      ['Total Clients', String(totalCount || statsClients?.length || 0), 'Individuals & companies', '10%', 'blue', UsersRound],
      ['Active Clients', String(activeClients), 'With open work', '6%', 'teal', UserRoundCheck],
      ['Open Cases', String(openCases), 'Linked matters', '9%', 'purple', BriefcaseBusiness],
      ['Outstanding', moneyFormat(outstanding), '31 clients', '4%', 'orange', BadgeDollarSign],
    ]
  }, [totalCount, statsClients])

  const filtersPayload = useMemo(() => {
    const activeTab = ['All', 'Individuals', 'Companies', 'KYC Due'][tabIndex] || 'All'
    const listStatus = pipelineFilter === 'High Value' ? 'High Value' : pipelineFilter === 'All' ? '' : pipelineFilter
    const toolbarClientType = filters['Client Type'] || ''
    const selectedClientType = activeTab === 'Individuals' ? 'Individual' : activeTab === 'Companies' ? 'Company' : toolbarClientType

    return {
      search,
      client_type: selectedClientType,
      status: filters.Status || '',
      practice_tag: filters['Practice Tag'] || '',
      ...(activeTab === 'KYC Due' ? { status: 'KYC Due' } : {}),
      ...(listStatus ? { status: listStatus } : {}),
      page,
      page_size: pageSize,
    }
  }, [search, filters, tabIndex, pipelineFilter, page, pageSize])

  useEffect(() => {
    let active = true

    const loadClients = async () => {
      setLoading(true)
      setError('')
      try {
        const response = await fetchClients(filtersPayload)
        if (!active) return

        const list = response.items || []
        setClients(list)
        setTotalPages(Math.max(1, response.total_pages || 1))
        setTotalCount(response.count || 0)
      } catch (errorValue) {
        if (!active) return
        setError(errorValue.message || 'Unable to load clients.')
        setClients([])
      } finally {
        if (active) setLoading(false)
      }
    }

    loadClients()
    return () => {
      active = false
    }
  }, [filtersPayload])

  useEffect(() => {
    let active = true
    const loadStats = async () => {
      try {
        const response = await fetchClients({ page_size: 1000 })
        if (!active) return
        setStatsClients(response.items || [])
      } catch {
        // stats are best-effort only
      }
    }
    loadStats()
    return () => {
      active = false
    }
  }, [])

  const onFilterChange = (label, value) => {
    setFilters((current) => ({
      ...current,
      [label]: value,
    }))
    setPage(1)
  }

  const onSearchChange = (value) => {
    setSearch(value)
    setPage(1)
  }

  const onTabChange = (index) => {
    setTabIndex(index)
    setPage(1)
  }

  const onPipelineFilter = (stage) => {
    setPipelineFilter(stage)
    setPage(1)
  }

  const handleArchive = async (clientId) => {
    try {
      setLoading(true)
      await archiveClient(clientId)
      setClients((current) => current.filter((client) => client.id !== clientId))
      setTotalCount((current) => Math.max(0, current - 1))
    } catch (errorValue) {
      window.alert(errorValue.message || 'Unable to archive client.')
    } finally {
      setLoading(false)
    }
  }

  const handleRestore = async (clientId) => {
    try {
      setLoading(true)
      await updateClientStatus(clientId, 'Active')
      setClients((current) => current.filter((client) => client.id !== clientId))
      setTotalCount((current) => Math.max(0, current - 1))
    } catch (errorValue) {
      window.alert(errorValue.message || 'Unable to restore client.')
    } finally {
      setLoading(false)
    }
  }

  const renderClientRow = (client) => {
    const isArchived = client.is_archived || client.status === 'Archived'

    return <div className="data-row" key={client.id}>
      <strong className="client-cell"><span className="avatar">{safeName(client.name)}</span>{client.name}<Badge>{client.practice_area || client.practice_tag || client.client_category || 'Client'}</Badge></strong>
      <span>{client.email || '--'}</span>
      <span>{client.phone || '--'}</span>
      <span>{client.active_cases || 0}</span>
      <span>{client.balance_display || moneyFormat(client.outstanding_balance || 0)}</span>
      <span>{client.last_activity_display || '--'}</span>
      <Badge tone={statusTone[client.status] || 'neutral'}>{client.status}</Badge>
      <span>{client.client_type}</span>
      <ActionMenu
        itemRoutes={{
          Open: `/clients/new?clientId=${client.id}&readonly=1`,
          Edit: `/clients/new?clientId=${client.id}`,
          Invoice: `/billing/new?clientId=${client.id}`,
          Archive: '/clients',
        }}
        items={isArchived ? ['Open', 'Edit', 'Invoice', 'Restore'] : ['Open', 'Edit', 'Invoice', 'Archive']}
        placement="left"
        onAction={(item) => {
          if (item === 'Archive') {
            if (!window.confirm(`Archive ${client.name}?`)) return
            handleArchive(client.id)
          }
          if (item === 'Restore') {
            if (!window.confirm(`Restore ${client.name} as an active client?`)) return
            handleRestore(client.id)
          }
        }}
      />
    </div>
  }

  const renderClientCard = (client) => (
    <article className="client-grid-card" key={client.id}>
      <div className="client-grid-card-head">
        <div className="client-grid-identity">
          <span className="avatar">{safeName(client.name)}</span>
          <div>
            <strong>{client.name}</strong>
            <span>{client.email || '--'}</span>
          </div>
        </div>
        <ActionMenu
          itemRoutes={{
            Open: `/clients/new?clientId=${client.id}&readonly=1`,
            Edit: `/clients/new?clientId=${client.id}`,
            Invoice: `/billing/new?clientId=${client.id}`,
            Archive: '/clients',
          }}
          items={['Open', 'Edit', 'Invoice', 'Archive']}
          onAction={(item) => {
            if (item === 'Archive') {
              if (!window.confirm(`Archive ${client.name}?`)) return
              handleArchive(client.id)
            }
          }}
        />
      </div>
      <div className="client-grid-card-meta">
        <span><b>Phone</b>{client.phone || '--'}</span>
        <span><b>Cases</b>{client.active_cases || 0}</span>
        <span><b>Balance</b>{client.balance_display || moneyFormat(client.outstanding_balance || 0)}</span>
        <span><b>Last Activity</b>{client.last_activity_display || '--'}</span>
        <span><b>Status</b><Badge tone={statusTone[client.status] || 'neutral'}>{client.status}</Badge></span>
        <span><b>Type</b><Badge>{client.client_type}</Badge></span>
      </div>
    </article>
  )

  const emptyState = !loading && !clients.length

  return (
    <section className="clients-page" aria-label="Clients workspace">
      <PageHeader
        backLabel="Back to Dashboard"
        backTo="/dashboard"
        eyebrow="Legal CRM"
        title="Clients"
        description="Manage clients, cases, KYC, billing, and documents."
        action={
          <div className="toolbar-actions">
            {/* <Link className="secondary-button" to="/client-portal"><ShieldCheck size={17} />Portal Access</Link> */}
            <Link className="primary-button" to="/clients/new"><Plus size={17} />Add New Client</Link>
          </div>
        }
      />
      <section className="cases-stat-grid clients-stat-grid" aria-label="Client summary">
        {stats.length ? stats.map(([label, value, detail, trend, tone, Icon]) => (
          <article className={`cases-stat cases-stat-${tone}`} key={label}>
            <div className="cases-stat-icon"><Icon aria-hidden="true" size={25} /></div>
            <span className="cases-stat-trend"><TrendingUp aria-hidden="true" size={14} />{trend}</span>
            <p>{label}</p>
            <strong>{value}</strong>
            <small>{detail}</small>
            <Icon aria-hidden="true" className="cases-stat-watermark" size={92} strokeWidth={1.1} />
          </article>
        )) : defaultClientStats.map(([label, value, detail, trend, tone, Icon]) => (
          <article className={`cases-stat cases-stat-${tone}`} key={label}>
            <div className="cases-stat-icon"><Icon aria-hidden="true" size={25} /></div>
            <span className="cases-stat-trend"><TrendingUp aria-hidden="true" size={14} />{trend}</span>
            <p>{label}</p>
            <strong>{value}</strong>
            <small>{detail}</small>
            <Icon aria-hidden="true" className="cases-stat-watermark" size={92} strokeWidth={1.1} />
          </article>
        ))}
      </section>

      <ContentCard title="Client List" description="Search and manage client records.">
        <Tabs
          active={tabIndex}
          onChange={onTabChange}
          tabs={['All', 'Individuals', 'Companies', 'KYC Due']}
        />
        <Toolbar
          placeholder="Search name, phone, CNIC, NTN, case..."
          searchValue={search}
          onSearchChange={onSearchChange}
          filters={[
            { label: 'Client Type', options: ['Individual', 'Company', 'Government', 'Firm'] },
            { label: 'Practice Tag', options: ['Civil', 'Criminal', 'Family', 'Property', 'Corporate', 'Tax'] },
            { label: 'Status', options: ['Active', 'Review', 'KYC Due'] },
          ]}
          filterValues={filters}
          onFilterChange={onFilterChange}
          actions={<ViewToggle onChange={setViewMode} value={viewMode} />}
        />
        <div className="pipeline" aria-label="Client stages">
          {pipelineStages.map((stage) => (
            <span
              className={pipelineFilter === stage ? 'is-active' : ''}
              key={stage}
              onClick={() => onPipelineFilter(stage)}
              role="button"
              tabIndex={0}
            >
              {stage}
            </span>
          ))}
        </div>

        {/* <div className="toolbar-inline" style={{ marginBottom: '0.75rem' }}>
          <label className="field search-field">
            <span>Rows</span>
            <select
              aria-label="Rows per page"
              className="select-field"
              onChange={(event) => {
                setPageSize(Number(event.target.value))
                setPage(1)
              }}
              value={pageSize}
            >
              {pageLimits.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
          {loading && <span className="cases-pagination"><em>Loading clients...</em></span>}
          {error ? <span role="status"><em>{error}</em></span> : null}
        </div> */}

        {viewMode === 'list' ? (
          <div className="data-table clients-table" aria-label="Client list table">
            <div className="data-row data-head">
              <span>Client</span><span>Email</span><span>Phone</span><span>Cases</span><span>Balance</span><span>Last Activity</span><span>Status</span><span>Type</span><span>Action</span>
            </div>
            {emptyState ? <div className="data-row data-empty-row"><span /><strong>No clients found</strong><span>Try adjusting search or filters.</span><span /><span /><span /><span /><span /></div> : clients.map(renderClientRow)}
          </div>
        ) : (
          <div className="client-grid-view" aria-label="Client grid">
            {emptyState ? <div className="data-row data-empty-row"><span /><strong>No clients found</strong><span>Try adjusting search or filters.</span><span /><span /><span /><span /></div> : clients.map(renderClientCard)}
          </div>
        )}
        <div className="cases-table-footer">
          <span>Showing {(clients.length ? ((page - 1) * pageSize + 1) : 0)} to {Math.min(page * pageSize, totalCount)} of {totalCount} clients</span>
          <div className="cases-pagination" aria-label="Client list pages">
            <button
              aria-label="Previous page"
              disabled={page <= 1 || loading}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              type="button"
            >
              <ArrowLeft aria-hidden="true" size={15} />
            </button>
            {Array.from({ length: Math.min(totalPages, 5) }, (_, index) => index + 1).map((pageNumber) => (
              <button
                className={pageNumber === page ? 'is-active' : ''}
                key={pageNumber}
                onClick={() => setPage(pageNumber)}
                type="button"
              >
                {pageNumber}
              </button>
            ))}
            {totalPages > 5 && <span>...</span>}
            {totalPages > 5 && (
              <button onClick={() => setPage(totalPages)} type="button">
                {totalPages}
              </button>
            )}
            <button
              aria-label="Next page"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              type="button"
            >
              <ArrowRight aria-hidden="true" size={15} />
            </button>
          </div>
        </div>
      </ContentCard>
    </section>
  )
}

export default Clients
