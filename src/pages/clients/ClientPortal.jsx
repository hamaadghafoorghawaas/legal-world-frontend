import { BadgeDollarSign, CheckCircle2, FileUp, Loader2, MessageSquareText, ShieldAlert, UsersRound } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import StatCard from '../../components/StatCard'
import { ActionMenu, Badge, Tabs, Toolbar } from '../../components/UI'
import { fetchPortalClients } from '../../services/clientService'

const portalTabs = ['Access', 'Documents', 'Invoices', 'Payments', 'Messages', 'Approvals']

function ClientPortal() {
  const [portalUsers, setPortalUsers] = useState([])
  const [activeTab, setActiveTab] = useState(0)
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState({})
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const loadPortalClients = async () => {
      setIsLoading(true)
      setError('')
      const tabName = portalTabs[activeTab]
      try {
        const response = await fetchPortalClients({
          tab: tabName === 'Access' ? 'Access' : tabName,
          status: filters.Status || '',
          search: query,
          page_size: 100,
        })

        if (active) {
          setPortalUsers(response.items || [])
        }
      } catch (errorValue) {
        if (active) setError(errorValue.message || 'Unable to load portal users.')
      } finally {
        if (active) setIsLoading(false)
      }
    }

    loadPortalClients()
    return () => {
      active = false
    }
  }, [activeTab, filters.Status, query])

  const itemLabel = useMemo(() => {
    const filteredUsers = portalUsers
      .filter((user) => {
        const matchesStatus = !filters.Status || user.portal_status === filters.Status
        const searchValue = query.trim().toLowerCase()
        const matchesSearch = !searchValue || [
          user.name,
          user.primary_case,
          user.portal_access_display,
          user.security_status,
          user.portal_status,
        ].some((value) => value?.toLowerCase().includes(searchValue))

        return matchesStatus && matchesSearch
      })

    const total = filteredUsers.length
    const active = filteredUsers.filter((item) => item.portal_status === 'Active').length
    const pending = filteredUsers.filter((item) => item.portal_status === 'Pending').length
    const suspended = filteredUsers.filter((item) => item.portal_status === 'Suspended').length

    return {
      total,
      active,
      pending,
      suspended,
      display: filteredUsers,
    }
  }, [portalUsers, query, filters.Status])

  const getActionRoute = (mode, id) => {
    switch (mode) {
      case 'Open Portal View':
        return `/client-portal/view?clientId=${id}`
      case 'Edit Access':
        return `/client-portal/access?clientId=${id}`
      case 'Send Invite':
        return `/client-portal/invite?clientId=${id}`
      case 'Reset 2FA':
        return `/client-portal/reset-2fa?clientId=${id}`
      case 'Suspend Access':
        return `/client-portal/suspend?clientId=${id}`
      default:
        return '/client-portal'
    }
  }

  return (
    <>
      <PageHeader
        backLabel="Back to Clients"
        backTo="/clients"
        eyebrow="Client experience"
        title="Client Portal"
        description="Secure client access for matter updates, document exchange, invoices, payments, messages, hearings, and approvals."
        action={<Link className="primary-button" to="/client-portal/invite"><UsersRound size={17} />Invite client</Link>}
      />
      <section className="stats-grid">
        <StatCard label="Portal Users" value={itemLabel.total} detail="Active client accounts" icon={UsersRound} />
        <StatCard label="Documents Uploaded" value="214" detail="Last 30 days" icon={FileUp} />
        <StatCard label="Invoices Viewed" value="39" detail="Client-side tracking" icon={BadgeDollarSign} />
        <StatCard label="Secure Messages" value="182" detail="Matter-linked threads" icon={MessageSquareText} />
      </section>

      <ContentCard title="Portal controls" description="Configure exactly what each client can see or do.">
        <Tabs active={activeTab} onChange={setActiveTab} tabs={portalTabs} />
        <Toolbar
          filterValues={filters}
          filters={[{ label: 'Status', options: ['Active', 'Pending', 'Suspended'] }]}
          onFilterChange={(label, value) => setFilters((current) => ({ ...current, [label]: value }))}
          onSearchChange={setQuery}
          placeholder="Search client portal users, cases, or permissions..."
          searchValue={query}
          actions={<button className="secondary-button" onClick={() => { setQuery(''); setFilters({}); setActiveTab(0) }} type="button">Reset</button>}
        />

        {error ? <p role="status" style={{ margin: '0 0 .7rem' }}>{error}</p> : null}

        <div className="data-table portal-table">
          <div className="data-row data-head"><span>Client</span><span>Case</span><span>Access</span><span>Security</span><span>Status</span><span>Action</span></div>
          {isLoading ? (
            <div className="data-row data-empty-row">
              <span><Loader2 size={15} /></span>
              <strong>Loading portal users...</strong>
              <span>Fetching client access list</span>
              <span />
              <span />
              <span />
            </div>
          ) : null}

          {!isLoading && itemLabel.display.map((client) => (
            <div className="data-row" key={client.id}>
              <strong>{client.name}</strong>
              <span>{client.primary_case || '—'}</span>
              <span>{client.portal_access_display || 'No access configured'}</span>
              <span>{client.security_status || '2FA Enabled'}</span>
              <Badge tone={client.portal_status === 'Active' ? 'success' : client.portal_status === 'Pending' ? 'warning' : 'danger'}>{client.portal_status || 'Pending'}</Badge>
              <ActionMenu
                itemRoutes={{
                  'Open Portal View': getActionRoute('Open Portal View', client.id),
                  'Edit Access': getActionRoute('Edit Access', client.id),
                  'Send Invite': getActionRoute('Send Invite', client.id),
                  'Reset 2FA': getActionRoute('Reset 2FA', client.id),
                  'Suspend Access': getActionRoute('Suspend Access', client.id),
                }}
                items={['Open Portal View', 'Edit Access', 'Send Invite', 'Reset 2FA', 'Suspend Access']}
              />
            </div>
          ))}
          {!isLoading && !itemLabel.display.length && (
            <div className="data-row data-empty-row">
              <span />
              <strong>No portal users found</strong>
              <span>Try changing the tab, search, or status filter.</span>
              <span />
              <span />
              <span />
            </div>
          )}
        </div>
      </ContentCard>

      {itemLabel.total > 0 && (
        <div className="client-portal-stats">
          <small>Status: {itemLabel.active} active, {itemLabel.pending} pending, {itemLabel.suspended} suspended</small>
        </div>
      )}
    </>
  )
}

export default ClientPortal
