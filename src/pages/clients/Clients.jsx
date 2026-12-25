import { Archive, ArrowLeft, ArrowRight, CircleHelp, Plus, TrendingUp, UserPlus, UserRoundCheck, UsersRound } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import ClientLedgerModal from '../billing/ClientLedgerModal'
import { fetchClients, fetchClientSummary, archiveClient, updateClientStatus } from '../../services/clientService'
import { ActionMenu, Badge, Tabs, Toolbar, ViewToggle } from '../../components/UI'
import { showSuccessToast } from '../../utils/appToast'
import { displayClientNumber } from '../../utils/clientNumber'
import { displayPhone } from '../../utils/phoneNumber'

const statusTone = {
  Active: 'success',
  Review: 'warning',
  'KYC Due': 'purple',
  Suspended: 'warning',
}
const pipelineStages = ['All', 'Active', 'Archived']
const pageLimits = [8, 12, 24]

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
  const [useResponsiveCards, setUseResponsiveCards] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 1024)
  const [search, setSearch] = useState('')
  // The API's historical default omits archived records. Make that scope
  // visible instead of presenting an unqualified "All" list.
  const [filters, setFilters] = useState({ Status: 'Active' })
  const [tabIndex, setTabIndex] = useState(0)
  const [pipelineFilter, setPipelineFilter] = useState('All')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(pageLimits[0])
  const [sort, setSort] = useState({ field: 'updated_at', direction: 'desc' })
  const [totalPages, setTotalPages] = useState(1)
  const [totalCount, setTotalCount] = useState(0)
  const [clients, setClients] = useState([])
  const [clientSummary, setClientSummary] = useState(null)
  const [pendingClientAction, setPendingClientAction] = useState(null)
  const [clientActionLoading, setClientActionLoading] = useState(false)
  const [ledgerClient, setLedgerClient] = useState(null)
  const [ledgerReturnFocus, setLedgerReturnFocus] = useState(null)
  const [refreshKey, setRefreshKey] = useState(0)

  const stats = useMemo(() => {
    return [
      ['Total Clients', String(clientSummary?.total_clients || 0), 'All registered clients', 'Live', 'blue', UsersRound],
      ['Active Clients', String(clientSummary?.active_clients || 0), 'Currently active clients', 'Live', 'teal', UserRoundCheck],
      ['New Clients This Month', String(clientSummary?.new_clients_this_month || 0), 'Registered this month', 'Live', 'purple', UserPlus],
      ['Archived Clients', String(clientSummary?.archived_clients || 0), 'Archived client records', 'Live', 'orange', Archive],
    ]
  }, [clientSummary])

  const filtersPayload = useMemo(() => {
    const activeTab = ['All', 'Individuals', 'Companies'][tabIndex] || 'All'
    const listStatus = pipelineFilter === 'High Value' ? 'High Value' : pipelineFilter === 'All' ? '' : pipelineFilter
    const toolbarClientType = filters['Client Type'] || ''
    const selectedClientType = activeTab === 'Individuals' ? 'Individual' : activeTab === 'Companies' ? 'Company' : toolbarClientType

    return {
      search,
      client_type: selectedClientType,
      status: filters.Status || '',
      practice_tag: filters['Practice Tag'] || '',
      ...(listStatus ? { status: listStatus } : {}),
      page,
      page_size: pageSize,
      ordering: `${sort.direction === 'desc' ? '-' : ''}${sort.field}`,
    }
  }, [search, filters, tabIndex, pipelineFilter, page, pageSize, sort])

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
  }, [filtersPayload, refreshKey])

  useEffect(() => {
    let active = true
    const loadClientSummary = async () => {
      try {
        const response = await fetchClientSummary()
        if (!active) return
        setClientSummary(response)
      } catch {
        // Summary cards remain at zero if the optional request is unavailable.
      }
    }
    loadClientSummary()
    return () => {
      active = false
    }
  }, [refreshKey])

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

  const toggleSort = (field) => {
    setSort((current) => ({
      field,
      direction: current.field === field && current.direction === 'asc' ? 'desc' : 'asc',
    }))
    setPage(1)
  }

  const sortLabel = (field, label) => {
    const active = sort.field === field
    const direction = active ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'
    return <button
      aria-label={`Sort by ${label}${active ? `, currently ${direction}` : ''}`}
      aria-sort={direction}
      className={`client-sort-button ${active ? 'is-active' : ''}`}
      onClick={() => toggleSort(field)}
      type="button"
    >
      {label}<span aria-hidden="true">{active ? (sort.direction === 'asc' ? ' ↑' : ' ↓') : ' ↕'}</span>
    </button>
  }

  const requestClientAction = (client, type) => {
    setError('')
    setPendingClientAction({ client, type })
  }

  const confirmClientAction = async () => {
    if (!pendingClientAction) return

    const { client, type } = pendingClientAction
    setClientActionLoading(true)
    try {
      if (type === 'archive') {
        await archiveClient(client.id)
      } else {
        await updateClientStatus(client.id, 'Active')
      }
      setPendingClientAction(null)
      showSuccessToast(type === 'archive' ? 'Client archived successfully.' : 'Client restored successfully.')
      // Reload both the paged table and the summary cards from the source of truth.
      setRefreshKey((current) => current + 1)
    } catch (errorValue) {
      setError(errorValue.message || `Unable to ${type} client.`)
    } finally {
      setClientActionLoading(false)
    }
  }

  const renderClientRow = (client) => {
    const isArchived = client.is_archived || client.status === 'Archived'

    return <div className="data-row" key={client.id}>
      <strong className="client-cell"><span className="avatar">{safeName(client.name)}</span><span className="client-cell-name"><Link className="list-detail-link" to={`/clients/${client.id}`}>{client.name}</Link><small className="client-number">{displayClientNumber(client)}</small></span></strong>
      <span>{client.email || '--'}</span>
      <span>{displayPhone(client.phone) || '--'}</span>
      <span>{client.active_cases || 0}</span>
      {/* <span>{client.balance_display || moneyFormat(client.outstanding_balance || 0)}</span> */}
      <span>{client.last_activity_display || '--'}</span>
      <Badge tone={statusTone[client.status] || 'neutral'}>{client.status}</Badge>
      <span>{client.client_type}</span>
      <ActionMenu
        itemRoutes={{
          Open: `/clients/${client.id}`,
          Edit: `/clients/new?clientId=${client.id}`,
          Invoice: `/billing/new?clientId=${client.id}`,
          Ledger: '/clients',
          Archive: '/clients',
        }}
        items={isArchived ? ['Open', 'Edit', 'Invoice', 'Ledger', 'Restore'] : ['Open', 'Edit', 'Invoice', 'Ledger', 'Archive']}
        placement="left"
        onAction={(item, trigger) => {
          if (item === 'Ledger') { setLedgerReturnFocus(trigger); setLedgerClient(client) }
          if (item === 'Archive') requestClientAction(client, 'archive')
          if (item === 'Restore') requestClientAction(client, 'restore')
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
            <strong><Link className="list-detail-link" to={`/clients/${client.id}`}>{client.name}</Link></strong>
            <small className="client-number">{displayClientNumber(client)}</small>
            <span>{client.email || '--'}</span>
          </div>
        </div>
        <ActionMenu
          itemRoutes={{
            Open: `/clients/${client.id}`,
            Edit: `/clients/new?clientId=${client.id}`,
            Invoice: `/billing/new?clientId=${client.id}`,
            Ledger: '/clients',
            Archive: '/clients',
          }}
          items={client.is_archived || client.status === 'Archived' ? ['Open', 'Edit', 'Invoice', 'Ledger', 'Restore'] : ['Open', 'Edit', 'Invoice', 'Ledger', 'Archive']}
          onAction={(item, trigger) => {
            if (item === 'Ledger') { setLedgerReturnFocus(trigger); setLedgerClient(client) }
            if (item === 'Archive') requestClientAction(client, 'archive')
            if (item === 'Restore') requestClientAction(client, 'restore')
          }}
        />
      </div>
      <div className="client-grid-card-meta">
        <span><b>Phone</b>{displayPhone(client.phone) || '--'}</span>
        <span><b>Cases</b>{client.active_cases || 0}</span>
        {/* <span><b>Balance</b>{client.balance_display || moneyFormat(client.outstanding_balance || 0)}</span> */}
        <span><b>Last Activity</b>{client.last_activity_display || '--'}</span>
        <span><b>Status</b><Badge tone={statusTone[client.status] || 'neutral'}>{client.status}</Badge></span>
        <span><b>Type</b><Badge>{client.client_type}</Badge></span>
      </div>
    </article>
  )

  const emptyState = !loading && !clients.length
  const showCardList = viewMode === 'grid' || useResponsiveCards
  const selectedStatus = filters.Status || 'all'
  const archivedCount = Number(clientSummary?.archived_clients || 0)
  const listScopeLabel = selectedStatus === 'all'
    ? 'all statuses'
    : `${selectedStatus.toLowerCase()} clients${selectedStatus === 'Active' && archivedCount ? ` (${archivedCount} archived)` : ''}`

  useEffect(() => {
    const updateResponsiveLayout = () => setUseResponsiveCards(window.innerWidth <= 1024)
    updateResponsiveLayout()
    window.addEventListener('resize', updateResponsiveLayout)
    return () => window.removeEventListener('resize', updateResponsiveLayout)
  }, [])

  return (
    <section className="clients-page" aria-label="Clients workspace">
      <PageHeader
        backLabel="Back to Dashboard"
        backTo="/dashboard"
        eyebrow="Legal CRM"
        title="Clients"
        description="Manage client profiles, contact information, and identity verification."
        action={
          <div className="toolbar-actions">
            {/* <Link className="secondary-button" to="/client-portal"><ShieldCheck size={17} />Portal Access</Link> */}
            <Link className="primary-button" to="/clients/new"><Plus size={17} />Add New Client</Link>
          </div>
        }
      />
      <section className="cases-stat-grid clients-stat-grid" aria-label="Client summary">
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

      <ContentCard title="Client List" description="Search and manage client records.">
        <Tabs
          active={tabIndex}
          onChange={onTabChange}
          tabs={['All', 'Individuals', 'Companies']}
        />
        <Toolbar
          placeholder="Search by name, CNIC, phone, email or client number (CL-022)..."
          searchValue={search}
          onSearchChange={onSearchChange}
          filters={[
            // { label: 'Client Type', options: ['Individual', 'Company', 'Government', 'Firm'] },
            // { label: 'Practice Tag', options: ['Civil', 'Criminal', 'Family', 'Property', 'Corporate', 'Tax'] },
            { label: 'Status', options: [{ value: 'all', label: 'All statuses' }, 'Active', 'Archived'] },
          ]}
          filterValues={filters}
          onFilterChange={onFilterChange}
          actions={<ViewToggle onChange={setViewMode} value={viewMode} />}
        />
        {/* <div className="pipeline client-pipeline" aria-label="Client stages">
          {pipelineStages.map((stage) => (
            <button
              aria-pressed={pipelineFilter === stage}
              className={pipelineFilter === stage ? 'is-active' : ''}
              key={stage}
              onClick={() => onPipelineFilter(stage)}
              type="button"
            >
              {stage}
            </button>
          ))}
        </div> */}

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

        {!showCardList ? (
          <div className="data-table clients-table" aria-label="Client list table">
            <div className="data-row data-head">
              {sortLabel('name', 'Client')}<span>Email</span><span>Phone</span>{sortLabel('active_cases', 'Cases')}{sortLabel('last_activity', 'Last Activity')}<span>Status</span><span>Type</span><span>Actions</span>
            </div>
            {emptyState ? <div className="data-row data-empty-row"><span /><strong>No clients found</strong><span>Try adjusting search or filters.</span><span /><span /><span /><span /><span /></div> : clients.map(renderClientRow)}
          </div>
        ) : (
          <div className="client-grid-view" aria-label="Client grid">
            {emptyState ? <div className="data-row data-empty-row"><span /><strong>No clients found</strong><span>Try adjusting search or filters.</span><span /><span /><span /><span /></div> : clients.map(renderClientCard)}
          </div>
        )}
        <div className="cases-table-footer">
          <span>Showing {(clients.length ? ((page - 1) * pageSize + 1) : 0)} to {Math.min(page * pageSize, totalCount)} of {totalCount} {listScopeLabel}</span>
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
      {pendingClientAction && (
        <div className="action-modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !clientActionLoading) setPendingClientAction(null)
        }} role="presentation">
          <section aria-label="Confirm client action" aria-modal="true" className="action-modal" role="dialog">
            <div className="action-modal-heading">
              <span className={`action-modal-icon ${clientActionLoading ? 'is-loading' : ''}`}><CircleHelp size={21} /></span>
              <div>
                <strong>{pendingClientAction.type === 'archive' ? 'Archive client?' : 'Restore client?'}</strong>
                <p>{pendingClientAction.type === 'archive'
                  ? `Archive ${pendingClientAction.client.name}? You can restore this client later.`
                  : `Restore ${pendingClientAction.client.name} as an active client?`}</p>
              </div>
            </div>
            {error && <p className="action-modal-error" role="alert">{error}</p>}
            <div className="action-modal-actions">
              <button className="secondary-button" disabled={clientActionLoading} onClick={() => setPendingClientAction(null)} type="button">Cancel</button>
              <button className="primary-button" disabled={clientActionLoading} onClick={confirmClientAction} type="button">{clientActionLoading ? 'Saving...' : 'Confirm'}</button>
            </div>
          </section>
        </div>
      )}
      {ledgerClient && <ClientLedgerModal client={ledgerClient} onClose={() => setLedgerClient(null)} returnFocusElement={ledgerReturnFocus} />}
    </section>
  )
}

export default Clients
