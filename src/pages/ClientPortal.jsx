import { BadgeDollarSign, FileUp, MessageSquareText, UsersRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import ContentCard from '../components/ContentCard'
import PageHeader from '../components/PageHeader'
import StatCard from '../components/StatCard'
import { ActionMenu, Badge, Tabs, Toolbar } from '../components/UI'

const portalUsers = [
  ['Ahmed Khan', 'Khan v Federation', 'Documents, invoices, updates', '2FA Enabled', 'Active'],
  ['Apex Textiles', 'Corporate Advisory', 'Documents, ledger, messages', 'Invite Sent', 'Pending'],
  ['Rahman Family', 'Estate of Rahman', 'Updates only', '2FA Enabled', 'Active'],
]

function ClientPortal() {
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
        <Tabs tabs={['Access', 'Documents', 'Invoices', 'Payments', 'Messages', 'Approvals']} />
        <Toolbar placeholder="Search client portal users, cases, or permissions..." filters={[{ label: 'Status', options: ['Active', 'Pending', 'Suspended'] }]} />
        <div className="data-table portal-table">
          <div className="data-row data-head"><span>Client</span><span>Case</span><span>Access</span><span>Security</span><span>Status</span><span>Action</span></div>
          {portalUsers.map(([client, matter, access, security, status]) => (
            <div className="data-row" key={client}>
              <strong>{client}</strong><span>{matter}</span><span>{access}</span><span>{security}</span>
              <Badge tone={status === 'Active' ? 'success' : 'warning'}>{status}</Badge>
              <ActionMenu items={['Open Portal View', 'Edit Access', 'Send Invite', 'Reset 2FA', 'Suspend Access']} />
            </div>
          ))}
        </div>
      </ContentCard>
    </>
  )
}

export default ClientPortal
