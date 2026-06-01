import { BadgeDollarSign, Bot, Building2, CreditCard, Database, FileClock, LifeBuoy, Settings, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import ContentCard from '../components/ContentCard'
import PageHeader from '../components/PageHeader'
import StatCard from '../components/StatCard'
import { Badge, Toolbar } from '../components/UI'

const tenants = [
  ['Ahmad & Associates', 'Law Firm', '24 users', 'Active'],
  ['Hamaad Legal Practice', 'Individual', '1 user', 'Active'],
  ['Karachi Corporate Counsel', 'Law Firm', '12 users', 'Review'],
]

const supportTickets = [
  ['SUP-2041', 'Invoice export issue', 'Billing', 'Open'],
  ['SUP-2042', 'AI token top-up request', 'Subscription', 'Review'],
  ['SUP-2043', 'Document upload slow', 'Storage', 'Planned'],
]

function SuperAdmin() {
  return (
    <section className="super-admin-page" aria-label="Super Admin workspace">
      <PageHeader
        backLabel="Back to Dashboard"
        backTo="/dashboard"
        eyebrow="Super Admin"
        title="Platform Control"
        description="Manage tenants, subscriptions, payments, AI usage, support, and audit logs."
      />

      <section className="stats-grid" aria-label="Platform summary">
        <StatCard label="Law Firms" value="42" detail="Active tenants" icon={Building2} />
        <StatCard label="Individual Lawyers" value="318" detail="Solo accounts" icon={UserRound} />
        <StatCard label="Monthly Revenue" value="PKR 18.4M" detail="Subscriptions" icon={BadgeDollarSign} />
        <StatCard label="AI Usage" value="14.2M" detail="Tokens this month" icon={Bot} />
      </section>

      <ContentCard title="Tenants" description="Search law firms and individual lawyers.">
        <Toolbar
          placeholder="Search tenant, owner, email, city..."
          filters={[
            { label: 'Type', options: ['Law Firm', 'Individual'] },
            { label: 'Status', options: ['Active', 'Review', 'Suspended'] },
          ]}
        />
        <div className="data-table firm-report-table" aria-label="Tenant management table">
          <div className="data-row data-head"><span>Tenant</span><span>Type</span><span>Users</span><span>Status</span></div>
          {tenants.map(([name, type, users, status]) => (
            <div className="data-row" key={name}>
              <strong>{name}</strong><span>{type}</span><span>{users}</span><Badge tone={status === 'Active' ? 'success' : 'warning'}>{status}</Badge>
            </div>
          ))}
        </div>
      </ContentCard>

      <section className="super-admin-grid">
        <ContentCard title="Platform Areas" description="Core admin work.">
          <div className="settings-defaults">
            <div><CreditCard size={18} /><span>Subscriptions</span><strong>Plans and renewals</strong></div>
            <div><Database size={18} /><span>Content Database</span><strong>Legal data management</strong></div>
            <div><FileClock size={18} /><span>Audit Logs</span><strong>Platform activity</strong></div>
            <div><Settings size={18} /><span>Settings</span><strong>System defaults</strong></div>
          </div>
        </ContentCard>

        <ContentCard title="Support Tickets" description="Open requests and status.">
          <div className="data-table feedback-table" aria-label="Support tickets table">
            <div className="data-row data-head"><span>Ticket</span><span>Subject</span><span>Area</span><span>Status</span></div>
            {supportTickets.map(([id, subject, area, status]) => (
              <div className="data-row" key={id}>
                <strong>{id}</strong><span>{subject}</span><span>{area}</span><Badge tone={status === 'Open' ? 'warning' : 'info'}>{status}</Badge>
              </div>
            ))}
          </div>
          <div className="case-action-buttons">
            <Link className="primary-button" to="/feedback"><LifeBuoy size={16} />Open Feedback</Link>
          </div>
        </ContentCard>
      </section>
    </section>
  )
}

export default SuperAdmin
