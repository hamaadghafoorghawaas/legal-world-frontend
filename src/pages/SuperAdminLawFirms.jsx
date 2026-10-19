import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  Building2,
  CheckCircle2,
  CircleHelp,
  CreditCard,
  Download,
  Eye,
  HardDrive,
  Loader2,
  LockKeyhole,
  Plus,
  Receipt,
  Settings,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import ContentCard from '../components/ContentCard'
import PageHeader from '../components/PageHeader'
import { Badge, Toolbar } from '../components/UI'
import { fetchAIUsageAdminFirmUsage } from '../services/aiUsageService'
import { formatTokens } from '../data/workspaceAccess'

const firmStats = [
  ['Active Law Firms', '42', 'Organization tenants', 'blue', Building2],
  ['Trial Law Firms', '11', 'Need conversion', 'teal', CreditCard],
  ['Suspended Firms', '3', 'Blocked access', 'orange', LockKeyhole],
  ['Firm Revenue', 'PKR 13.2M', 'Monthly recurring', 'purple', Receipt],
]

const firms = [
  ['Ahmad & Associates', 'Adv. Ahmad Khan', 'Karachi', 'Firm Growth', '24 / 30', '280 GB', '4.2M', 'PKR 240,000', 'Paid', 'Active'],
  ['Karachi Corporate Counsel', 'Sana Qureshi', 'Karachi', 'Enterprise', '12 / 50', '610 GB', '7.8M', 'Trial', 'Trial', 'Review'],
  ['Lahore Tax Advisors', 'Bilal Noor', 'Lahore', 'Firm Growth', '8 / 10', '94 GB', '1.1M', 'PKR 95,000', 'Paid', 'Active'],
  ['Islamabad Legal Chamber', 'Hina Shah', 'Islamabad', 'Firm Starter', '5 / 5', '78 GB', '890K', 'Overdue', 'Overdue', 'Active'],
  ['Northstar Trading Counsel', 'Omar Raza', 'Faisalabad', 'Firm Starter', '3 / 5', '42 GB', '420K', 'PKR 35,000', 'Paid', 'Suspended'],
]

const firmUsage = [
  ['Seats Used', '52 / 100', 'Across active firms', Users],
  ['Storage Used', '1.1 TB', 'Firm storage only', HardDrive],
  ['AI Tokens Used', '14.4M', 'Firm monthly usage', Bot],
  ['Payments Due', 'PKR 620,000', 'Needs follow-up', Receipt],
]

const billingRows = [
  ['Ahmad & Associates', 'LW-SAAS-2026-118', 'PKR 240,000', 'Paid'],
  ['Islamabad Legal Chamber', 'LW-SAAS-2026-119', 'PKR 48,000', 'Overdue'],
  ['Karachi Corporate Counsel', 'Trial account', 'PKR 0', 'Review'],
]

const actions = [
  ['View Firm', Eye],
  ['Edit Firm', Settings],
  ['Manage Users', Users],
  ['Manage Subscription', CreditCard],
  ['View Billing', Receipt],
  ['View Usage', Bot],
  ['Suspend Firm', LockKeyhole],
]

function SuperAdminLawFirms() {
  const [flow, setFlow] = useState('idle')
  const [selectedAction, setSelectedAction] = useState('')
  const [selectedFirm, setSelectedFirm] = useState('')
  const [firmUsageRows, setFirmUsageRows] = useState(null)

  useEffect(() => {
    fetchAIUsageAdminFirmUsage()
      .then((data) => setFirmUsageRows(data.results || []))
      .catch(() => setFirmUsageRows([]))
  }, [])

  const parseTokenCount = (value) => {
    const raw = String(value || '').trim().toUpperCase()
    const multiplier = raw.endsWith('M') ? 1000000 : raw.endsWith('K') ? 1000 : 1
    const number = Number.parseFloat(raw.replace(/[MK]/g, ''))
    return Number.isFinite(number) ? number * multiplier : 0
  }
  const usageByFirm = new Map((firmUsageRows || []).map((row) => [row.law_firm, row]))
  const resolvedFirms = firms.map((row) => {
    const usage = usageByFirm.get(row[0])
    return [...row.slice(0, 6), usage?.used || (firmUsageRows ? '—' : row[6]), ...row.slice(7)]
  })
  const firmUsedTokens = (firmUsageRows || []).reduce((total, row) => total + parseTokenCount(row.used), 0)
  const resolvedFirmUsage = firmUsage.map((row) => (
    row[0] === 'AI Tokens Used' && firmUsageRows ? [row[0], formatTokens(firmUsedTokens), row[2], row[3]] : row
  ))

  function openFlow(action, firm = 'Ahmad & Associates') {
    setSelectedAction(action)
    setSelectedFirm(firm)
    setFlow('confirm')
  }

  function processAction() {
    setFlow('saving')
    window.setTimeout(() => setFlow('success'), 650)
  }

  return (
    <section className="super-admin-law-firms-page super-admin-page" aria-label="Super Admin Law Firms">
      <PageHeader
        backLabel="Back to Super Admin"
        backTo="/super-admin"
        eyebrow="Tenant Management"
        title="Law Firms"
        description="Manage organization tenants, owners, users, subscriptions, billing, storage, and AI usage."
        action={<button className="primary-button local-action-flow" onClick={() => openFlow('Add Law Firm', 'New Law Firm')} type="button"><Plus size={17} />Add Law Firm</button>}
      />

      <section className="cases-stat-grid" aria-label="Law firm summary">
        {firmStats.map(([label, value, detail, tone, Icon]) => (
          <article className={`cases-stat cases-stat-${tone}`} key={label}>
            <div className="cases-stat-icon"><Icon size={25} /></div>
            <p>{label}</p>
            <strong>{value}</strong>
            <small>{detail}</small>
            <Icon className="cases-stat-watermark" size={92} strokeWidth={1.1} />
          </article>
        ))}
      </section>

      <section className="super-admin-usage-grid" aria-label="Law firm usage">
        {resolvedFirmUsage.map(([label, value, detail, Icon]) => (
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

      <ContentCard title="Law Firms" description="Search and manage registered firm workspaces.">
        <Toolbar
          placeholder="Search firm, owner, city, plan..."
          filters={[
            { label: 'Plan', options: ['Firm Starter', 'Firm Growth', 'Enterprise'] },
            { label: 'Payment', options: ['Paid', 'Trial', 'Overdue'] },
            { label: 'Status', options: ['Active', 'Review', 'Suspended'] },
            { label: 'City', options: ['Karachi', 'Lahore', 'Islamabad', 'Faisalabad'] },
          ]}
          actions={<button className="secondary-button local-action-flow" onClick={() => openFlow('Export Law Firms', 'All Law Firms')} type="button"><Download size={16} />Export</button>}
        />

        <div className="data-table super-admin-law-firms-table" aria-label="Law firms table">
          <div className="data-row data-head"><span>Law Firm</span><span>Owner</span><span>City</span><span>Plan</span><span>Users</span><span>Storage</span><span>AI Tokens</span><span>Revenue</span><span>Payment</span><span>Status</span><span>Action</span></div>
          {resolvedFirms.map(([name, owner, city, plan, users, storage, tokens, revenue, payment, status]) => (
            <div className="data-row" key={name}>
              <strong><Building2 size={16} />{name}</strong>
              <span>{owner}</span>
              <span>{city}</span>
              <span>{plan}</span>
              <span>{users}</span>
              <span>{storage}</span>
              <span>{tokens}</span>
              <span>{revenue}</span>
              <Badge tone={payment === 'Paid' ? 'success' : payment === 'Overdue' ? 'danger' : 'warning'}>{payment}</Badge>
              <Badge tone={status === 'Active' ? 'success' : status === 'Suspended' ? 'danger' : 'warning'}>{status}</Badge>
              <div className="super-admin-row-actions">
                {actions.map(([action, Icon]) => (
                  <button aria-label={`${action} ${name}`} key={action} onClick={() => openFlow(action, name)} type="button">
                    <Icon size={15} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </ContentCard>

      <section className="super-admin-grid">
        <ContentCard title="Billing Overview" description="Firm invoices and payment status.">
          <div className="data-table super-admin-firm-billing-table" aria-label="Firm billing table">
            <div className="data-row data-head"><span>Firm</span><span>Invoice</span><span>Amount</span><span>Status</span></div>
            {billingRows.map(([firm, invoice, amount, status]) => (
              <div className="data-row" key={invoice}>
                <strong>{firm}</strong>
                <span>{invoice}</span>
                <span>{amount}</span>
                <Badge tone={status === 'Paid' ? 'success' : status === 'Overdue' ? 'danger' : 'warning'}>{status}</Badge>
              </div>
            ))}
          </div>
        </ContentCard>

        <ContentCard title="Firm Controls" description="Safe platform-level actions.">
          <div className="super-admin-role-grid">
            <button className="local-action-flow" onClick={() => openFlow('Manage Users')} type="button"><Users size={18} /><span><strong>Manage Users</strong><small>Seats, roles, and access</small></span></button>
            <button className="local-action-flow" onClick={() => openFlow('Manage Subscription')} type="button"><CreditCard size={18} /><span><strong>Manage Subscription</strong><small>Plan, limits, and renewal</small></span></button>
            <button className="local-action-flow" onClick={() => openFlow('View Usage')} type="button"><Bot size={18} /><span><strong>View Usage</strong><small>AI tokens and storage</small></span></button>
            <button className="local-action-flow" onClick={() => openFlow('Suspend Firm')} type="button"><LockKeyhole size={18} /><span><strong>Suspend Firm</strong><small>Block firm access safely</small></span></button>
          </div>
        </ContentCard>
      </section>

      <div className="client-sticky-footer">
        <Link className="secondary-button" to="/super-admin"><ArrowLeft size={16} />Back</Link>
        <button className="secondary-button local-action-flow" onClick={() => openFlow('Export Law Firms', 'All Law Firms')} type="button"><Download size={16} />Export Law Firms</button>
        <button className="primary-button local-action-flow" onClick={() => openFlow('Add Law Firm', 'New Law Firm')} type="button"><Plus size={16} />Add Law Firm</button>
      </div>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Law firm action" aria-modal="true" role="dialog">
            {flow === 'confirm' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><CircleHelp size={21} /></span>
                  <div>
                    <strong>{selectedAction}?</strong>
                    <p>Please confirm this law firm management action for {selectedFirm}.</p>
                  </div>
                </div>
                {selectedAction === 'Suspend Firm' && (
                  <div className="action-warning-box"><AlertTriangle size={17} />Suspending a firm blocks organization access and should be recorded in audit logs.</div>
                )}
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Cancel</button>
                  <button className="primary-button local-action-flow" onClick={processAction} type="button">Continue</button>
                </div>
              </>
            )}
            {flow === 'saving' && (
              <div className="action-modal-heading">
                <span className="action-modal-icon is-loading"><Loader2 size={21} /></span>
                <div><strong>Processing...</strong><p>Please wait while Legal World updates this law firm action.</p></div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div><strong>Action Completed Successfully</strong><p>The selected law firm action has been completed and logged.</p></div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Back to Law Firms</button>
                  <button className="primary-button local-action-flow" onClick={() => setFlow('idle')} type="button">View Firm</button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </section>
  )
}

export default SuperAdminLawFirms
