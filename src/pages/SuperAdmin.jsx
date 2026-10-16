import {
  AlertTriangle,
  BadgeDollarSign,
  BarChart3,
  Bell,
  Bot,
  Building2,
  CheckCircle2,
  CreditCard,
  FileClock,
  FileText,
  HardDrive,
  LifeBuoy,
  LockKeyhole,
  Mail,
  MessageSquareText,
  Plus,
  Receipt,
  Settings,
  ShieldCheck,
  UserCog,
  UserRound,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import ContentCard from '../components/ContentCard'
import PageHeader from '../components/PageHeader'
import { Badge, Toolbar } from '../components/UI'
import { fetchAIUsageAdminOverview, fetchAIUsageAdminTokenAccounts } from '../services/aiUsageService'

const platformStats = [
  ['Total Users', '1,248', 'All active accounts', '12%', 'blue', Users],
  ['Law Firms', '42', 'Organization tenants', '8%', 'teal', Building2],
  ['Individual Lawyers', '318', 'Solo workspaces', '5%', 'purple', UserRound],
  ['Monthly Revenue', 'PKR 18.4M', 'Subscriptions', '7%', 'orange', BadgeDollarSign],
]

const usageStats = [
  ['AI Tokens Used', '14.2M', '26.8M remaining', Bot],
  ['Storage Used', '2.8 TB', '6.2 TB remaining', HardDrive],
  ['Open Tickets', '23', '7 high priority', LifeBuoy],
  ['System Alerts', '4', 'Needs admin review', AlertTriangle],
]

const adminActions = [
  ['Add User', 'Create platform user', UserCog],
  ['Add Law Firm', 'Create organization tenant', Building2],
  ['Send Notification', 'Message selected users', Bell],
  ['Manage Plans', 'Subscription packages', CreditCard],
  ['View Payments', 'Invoices and receipts', Receipt],
  ['Open Tickets', 'Support queue', LifeBuoy],
]

const tenantRows = [
  ['Ahmad & Associates', 'Law Firm', '24 users', 'PKR 240,000', '72%', 'Active'],
  ['Hamaad Legal Practice', 'Individual', '1 user', 'PKR 18,000', '31%', 'Active'],
  ['Karachi Corporate Counsel', 'Law Firm', '12 users', 'Trial', '64%', 'Review'],
  ['Lahore Tax Advisors', 'Law Firm', '8 users', 'PKR 95,000', '89%', 'Active'],
]

const subscriptionRows = [
  ['Firm Growth', '18 firms', 'PKR 9.8M', '5 renewals due', 'Active'],
  ['Individual Pro', '214 lawyers', 'PKR 4.2M', '12 renewals due', 'Active'],
  ['Enterprise', '6 firms', 'PKR 3.1M', '2 contract reviews', 'Review'],
]

const supportTickets = [
  ['SUP-2041', 'Invoice export issue', 'Billing', 'High', 'Open'],
  ['SUP-2042', 'AI token top-up request', 'Subscription', 'Medium', 'Review'],
  ['SUP-2043', 'Document upload slow', 'Storage', 'Medium', 'Planned'],
]

const securityRows = [
  ['Role changed', 'Support Admin', '2 minutes ago', 'Success'],
  ['Tokens added', 'Ahmad & Associates', '18 minutes ago', 'Success'],
  ['Failed login', 'Unknown IP', '41 minutes ago', 'Review'],
  ['Firm suspended', 'Manual admin action', 'Yesterday', 'Logged'],
]

const platformAreas = [
  [Users, 'Users', 'Accounts, status, password resets'],
  [Building2, 'Law Firms', 'Tenant profiles and owners'],
  [UserRound, 'Individual Lawyers', 'Solo accounts and plans'],
  [CreditCard, 'Subscriptions', 'Plans, limits, renewals'],
  [Receipt, 'Billing & Payments', 'Invoices, refunds, reminders'],
  [Bot, 'AI Tokens', 'Limits, reset dates, top-ups'],
  [HardDrive, 'Storage', 'Usage, limits, upload blocks'],
  [LifeBuoy, 'Support Tickets', 'Customer help and escalation'],
  [MessageSquareText, 'Feedback', 'Bugs and feature requests'],
  [Bell, 'Notifications', 'Announcements and warnings'],
  [ShieldCheck, 'Roles & Permissions', 'Admin access control'],
  [FileText, 'Content & Templates', 'Legal, invoice, message templates'],
  [FileClock, 'Audit Logs', 'Security and admin activity'],
  [Settings, 'System Settings', 'Platform rules and defaults'],
]

function SuperAdmin() {
  const [usageOverview, setUsageOverview] = useState(null)
  const [usageAccounts, setUsageAccounts] = useState(null)

  useEffect(() => {
    Promise.all([fetchAIUsageAdminOverview(), fetchAIUsageAdminTokenAccounts()])
      .then(([overview, accounts]) => {
        setUsageOverview(overview)
        setUsageAccounts(accounts.results || [])
      })
      .catch(() => {
        setUsageOverview(null)
        setUsageAccounts([])
      })
  }, [])

  const usageSummary = usageOverview?.summary
  const resolvedUsageStats = usageSummary ? [
    ['AI Tokens Used', usageSummary.total_used_label, `${usageSummary.total_remaining_label} remaining`, Bot],
    ...usageStats.slice(1),
  ] : usageStats
  const usageByTenant = new Map((usageAccounts || []).map((row) => [row.customer, row]))
  const resolvedTenantRows = tenantRows.map((row) => {
    const usage = usageByTenant.get(row[0])
    return [...row.slice(0, 4), usage?.status_percent != null ? `${usage.status_percent}%` : (usageAccounts ? '—' : row[4]), ...row.slice(5)]
  })

  return (
    <section className="super-admin-page" aria-label="Super Admin workspace">
      <PageHeader
        backLabel="Back to Dashboard"
        backTo="/dashboard"
        eyebrow="Super Admin"
        title="Platform Control"
        description="Manage tenants, subscriptions, payments, AI usage, support, and audit logs."
        action={<Link className="primary-button" to="/super-admin/users"><Plus size={17} />Add User</Link>}
      />

      <section className="cases-stat-grid" aria-label="Platform summary">
        {platformStats.map(([label, value, detail, trend, tone, Icon]) => (
          <article className={`cases-stat cases-stat-${tone}`} key={label}>
            <div className="cases-stat-icon"><Icon size={25} /></div>
            <span className="cases-stat-trend">+ {trend}</span>
            <p>{label}</p>
            <strong>{value}</strong>
            <small>{detail}</small>
            <Icon className="cases-stat-watermark" size={92} strokeWidth={1.1} />
          </article>
        ))}
      </section>

      <section className="super-admin-usage-grid" aria-label="Platform usage">
        {resolvedUsageStats.map(([label, value, detail, Icon]) => (
          <article className="super-admin-usage-card" key={label}>
            <span><Icon size={18} /></span>
            <div>
              <p>{label}</p>
              <strong>{value}</strong>
              <small>{detail}</small>
            </div>
          </article>
        ))}
      </section>

      <section className="super-admin-grid">
        <ContentCard title="Admin Actions" description="Common platform work.">
          <div className="super-admin-action-grid">
            {adminActions.map(([title, detail, Icon]) => (
              <Link className="local-action-flow" key={title} to={title === 'Add User' ? '/super-admin/users' : title === 'Add Law Firm' ? '/super-admin/law-firms' : title === 'Manage Plans' ? '/super-admin/subscriptions' : title === 'View Payments' ? '/super-admin/billing-payments' : '/super-admin'}>
                <Icon size={18} />
                <span><strong>{title}</strong><small>{detail}</small></span>
              </Link>
            ))}
          </div>
        </ContentCard>

        <ContentCard title="Platform Health" description="Items needing attention.">
          <div className="super-admin-health-list">
            <div><CheckCircle2 size={18} /><span>Application</span><strong>Operational</strong></div>
            <div><Bot size={18} /><span>AI Services</span><strong>Operational</strong></div>
            <div><Mail size={18} /><span>Email Delivery</span><strong>Review queue</strong></div>
            <div><LockKeyhole size={18} /><span>Security</span><strong>4 alerts</strong></div>
          </div>
        </ContentCard>
      </section>

      <ContentCard title="Tenants" description="Search law firms and individual lawyers.">
        <Toolbar
          placeholder="Search tenant, owner, email, city..."
          filters={[
            { label: 'Type', options: ['Law Firm', 'Individual'] },
            { label: 'Plan', options: ['Individual Pro', 'Firm Growth', 'Enterprise'] },
            { label: 'Status', options: ['Active', 'Review', 'Suspended'] },
          ]}
          actions={<button className="secondary-button local-action-flow" type="button"><BarChart3 size={16} />Export</button>}
        />
        <div className="data-table super-admin-tenant-table" aria-label="Tenant management table">
          <div className="data-row data-head"><span>Tenant</span><span>Type</span><span>Users</span><span>Revenue</span><span>Usage</span><span>Status</span><span>Action</span></div>
          {resolvedTenantRows.map(([name, type, users, revenue, usage, status]) => (
            <div className="data-row" key={name}>
              <strong>{name}</strong>
              <span>{type}</span>
              <span>{users}</span>
              <span>{revenue}</span>
              <span>{usage}</span>
              <Badge tone={status === 'Active' ? 'success' : 'warning'}>{status}</Badge>
              <button className="secondary-button local-action-flow" type="button">View</button>
            </div>
          ))}
        </div>
      </ContentCard>

      <section className="super-admin-grid">
        <ContentCard title="Subscriptions" description="Plans, limits, and renewals.">
          <div className="data-table super-admin-subscription-table" aria-label="Subscription table">
            <div className="data-row data-head"><span>Plan</span><span>Accounts</span><span>Revenue</span><span>Renewal</span><span>Status</span></div>
            {subscriptionRows.map(([plan, accounts, revenue, renewal, status]) => (
              <div className="data-row" key={plan}>
                <strong>{plan}</strong>
                <span>{accounts}</span>
                <span>{revenue}</span>
                <span>{renewal}</span>
                <Badge tone={status === 'Active' ? 'success' : 'warning'}>{status}</Badge>
              </div>
            ))}
          </div>
        </ContentCard>

        <ContentCard title="Support Tickets" description="Open requests and status.">
          <div className="data-table super-admin-ticket-table" aria-label="Support tickets table">
            <div className="data-row data-head"><span>Ticket</span><span>Subject</span><span>Area</span><span>Priority</span><span>Status</span></div>
            {supportTickets.map(([id, subject, area, priority, status]) => (
              <div className="data-row" key={id}>
                <strong>{id}</strong>
                <span>{subject}</span>
                <span>{area}</span>
                <Badge tone={priority === 'High' ? 'danger' : 'warning'}>{priority}</Badge>
                <Badge tone={status === 'Open' ? 'warning' : 'info'}>{status}</Badge>
              </div>
            ))}
          </div>
          <div className="case-action-buttons">
            <Link className="primary-button" to="/feedback"><LifeBuoy size={16} />Open Feedback</Link>
          </div>
        </ContentCard>
      </section>

      <section className="super-admin-grid">
        <ContentCard title="Platform Areas" description="Complete Super Admin coverage.">
          <div className="super-admin-area-grid">
            {platformAreas.map(([Icon, title, detail]) => (
              <Link className="local-action-flow" key={title} to={title === 'Users' ? '/super-admin/users' : title === 'Law Firms' ? '/super-admin/law-firms' : title === 'Individual Lawyers' ? '/super-admin/individual-lawyers' : title === 'Subscriptions' ? '/super-admin/subscriptions' : title === 'Billing & Payments' ? '/super-admin/billing-payments' : title === 'AI Tokens' ? '/super-admin/ai-tokens' : title === 'Storage' ? '/super-admin/storage' : title === 'Support Tickets' ? '/super-admin/support-tickets' : title === 'Feedback' ? '/super-admin/feedback' : title === 'Notifications' ? '/super-admin/notifications' : title === 'Roles & Permissions' ? '/super-admin/roles-permissions' : title === 'Content & Templates' ? '/super-admin/content-templates' : title === 'Audit Logs' ? '/super-admin/audit-logs' : title === 'System Settings' ? '/super-admin/system-settings' : '/super-admin'}>
                <Icon size={18} />
                <span><strong>{title}</strong><small>{detail}</small></span>
              </Link>
            ))}
          </div>
        </ContentCard>

        <ContentCard title="Audit & Security" description="Sensitive platform activity.">
          <div className="data-table super-admin-audit-table" aria-label="Audit and security table">
            <div className="data-row data-head"><span>Action</span><span>Target</span><span>Time</span><span>Status</span></div>
            {securityRows.map(([action, target, time, status]) => (
              <div className="data-row" key={`${action}-${time}`}>
                <strong>{action}</strong>
                <span>{target}</span>
                <span>{time}</span>
                <Badge tone={status === 'Review' ? 'warning' : 'success'}>{status}</Badge>
              </div>
            ))}
          </div>
        </ContentCard>
      </section>
    </section>
  )
}

export default SuperAdmin
