import { BadgeDollarSign, CheckCircle2, FileUp, Loader2, MessageSquareText, ShieldAlert, UsersRound } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import StatCard from '../../components/StatCard'
import { ActionMenu, Badge, Tabs, Toolbar } from '../../components/UI'

const initialPortalUsers = [
  { id: 1, client: 'Ahmed Khan', matter: 'Khan v Federation', access: 'Documents, invoices, updates', security: '2FA Enabled', status: 'Active', category: 'Access' },
  { id: 2, client: 'Apex Textiles', matter: 'Corporate Advisory', access: 'Documents, ledger, messages', security: 'Invite Sent', status: 'Pending', category: 'Documents' },
  { id: 3, client: 'Rahman Family', matter: 'Estate of Rahman', access: 'Updates only', security: '2FA Enabled', status: 'Active', category: 'Messages' },
  { id: 4, client: 'Malik Builders', matter: 'Payment Recovery', access: 'Invoices, payments, ledger', security: '2FA Enabled', status: 'Active', category: 'Payments' },
  { id: 5, client: 'Zainab Foods', matter: 'Employment Advisory', access: 'Approvals and documents', security: '2FA Required', status: 'Suspended', category: 'Approvals' },
]

const portalTabs = ['Access', 'Documents', 'Invoices', 'Payments', 'Messages', 'Approvals']

function ClientPortal() {
  const [portalUsers, setPortalUsers] = useState(initialPortalUsers)
  const [activeTab, setActiveTab] = useState(0)
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState({})
  const [pendingAction, setPendingAction] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const [toast, setToast] = useState('')

  const filteredUsers = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    const activeTabName = portalTabs[activeTab]
    const statusFilter = filters.Status

    return portalUsers.filter((user) => {
      const matchesTab = activeTabName === 'Access' || user.category === activeTabName || user.access.toLowerCase().includes(activeTabName.toLowerCase())
      const matchesStatus = !statusFilter || user.status === statusFilter
      const matchesQuery = !normalizedQuery || [user.client, user.matter, user.access, user.security, user.status].some((value) => value.toLowerCase().includes(normalizedQuery))

      return matchesTab && matchesStatus && matchesQuery
    })
  }, [activeTab, filters.Status, portalUsers, query])

  const handleAction = (label, user) => {
    setPendingAction({ label, user })
  }

  const confirmAction = () => {
    if (!pendingAction) return

    setIsLoading(true)
    window.setTimeout(() => {
      const { label, user } = pendingAction
      const nextStatus =
        label === 'Suspend Access' ? 'Suspended' :
          label === 'Send Invite' ? 'Pending' :
            label === 'Reset 2FA' ? 'Pending' :
              user.status
      const nextSecurity =
        label === 'Reset 2FA' ? '2FA Reset Sent' :
          label === 'Send Invite' ? 'Invite Sent' :
            user.security

      setPortalUsers((users) => users.map((item) => (
        item.id === user.id ? { ...item, status: nextStatus, security: nextSecurity } : item
      )))
      setToast(`${label} completed for ${user.client}.`)
      window.localStorage.setItem('legal-world-client-portal-audit', JSON.stringify({ label, client: user.client, at: new Date().toISOString() }))
      setIsLoading(false)
      setPendingAction(null)
      window.setTimeout(() => setToast(''), 2800)
    }, 650)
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
        <StatCard label="Portal Users" value="76" detail="Active client accounts" icon={UsersRound} />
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
        <div className="data-table portal-table">
          <div className="data-row data-head"><span>Client</span><span>Case</span><span>Access</span><span>Security</span><span>Status</span><span>Action</span></div>
          {filteredUsers.map(({ id, client, matter, access, security, status }) => (
            <div className="data-row" key={id}>
              <strong>{client}</strong><span>{matter}</span><span>{access}</span><span>{security}</span>
              <Badge tone={status === 'Active' ? 'success' : 'warning'}>{status}</Badge>
              <ActionMenu
                items={['Open Portal View', 'Edit Access', 'Send Invite', 'Reset 2FA', 'Suspend Access']}
                onAction={(label) => handleAction(label, { id, client, matter, access, security, status })}
              />
            </div>
          ))}
          {!filteredUsers.length && (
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

      {pendingAction && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Client portal action" aria-modal="true" role="dialog">
            <div className="action-modal-heading">
              <span className={`action-modal-icon ${isLoading ? 'is-loading' : ''}`}>{isLoading ? <Loader2 size={21} /> : <ShieldAlert size={21} />}</span>
              <div>
                <strong>{isLoading ? 'Processing Action' : pendingAction.label}</strong>
                <p>{isLoading ? 'Updating client portal access.' : `Apply this action to ${pendingAction.user.client}?`}</p>
              </div>
            </div>
            {!isLoading && (
              <div className="action-modal-actions">
                <button className="secondary-button" onClick={() => setPendingAction(null)} type="button">Cancel</button>
                <button className="primary-button" onClick={confirmAction} type="button">Confirm</button>
              </div>
            )}
          </section>
        </div>
      )}
      {toast && <div className="action-toast" role="status"><CheckCircle2 size={16} />{toast}</div>}
    </>
  )
}

export default ClientPortal
