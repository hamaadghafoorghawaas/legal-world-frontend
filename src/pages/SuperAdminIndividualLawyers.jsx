import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  BriefcaseBusiness,
  CheckCircle2,
  CircleHelp,
  CreditCard,
  Download,
  Eye,
  HardDrive,
  KeyRound,
  Loader2,
  LockKeyhole,
  Plus,
  Receipt,
  Settings,
  UserRound,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import ContentCard from '../components/ContentCard'
import PageHeader from '../components/PageHeader'
import { Badge, Toolbar } from '../components/UI'
import { fetchAIUsageAdminLawyerUsage } from '../services/aiUsageService'
import { formatTokens } from '../data/workspaceAccess'

const lawyerStats = [
  ['Active Lawyers', '318', 'Solo workspaces', 'blue', UserRound],
  ['Trial Lawyers', '44', 'Need conversion', 'teal', CreditCard],
  ['Suspended Lawyers', '12', 'Blocked accounts', 'orange', LockKeyhole],
  ['Individual Revenue', 'PKR 5.2M', 'Monthly recurring', 'purple', Receipt],
]

const lawyers = [
  ['Hamaad', 'hamaad@example.com', 'Islamabad', 'Individual Pro', '18', '42', '28.6 GB', '184K', 'PKR 18,000', 'Paid', 'Active', 'Today'],
  ['Adv. Farah Ali', 'farah@law.pk', 'Karachi', 'Individual Pro', '31', '74', '42 GB', '310K', 'PKR 18,000', 'Paid', 'Active', 'Yesterday'],
  ['Adv. Imran Shah', 'imran@law.pk', 'Lahore', 'Individual Basic', '9', '21', '8 GB', '64K', 'Trial', 'Trial', 'Review', '2 days ago'],
  ['Adv. Ayesha Noor', 'ayesha@law.pk', 'Rawalpindi', 'Individual Pro', '27', '58', '36 GB', '240K', 'Overdue', 'Overdue', 'Active', '10 May'],
  ['Adv. Bilal Ahmed', 'bilal@law.pk', 'Peshawar', 'Individual Basic', '6', '15', '5 GB', '41K', 'PKR 8,000', 'Paid', 'Suspended', '02 May'],
]

const individualUsage = [
  ['Cases', '91', 'Active solo matters', BriefcaseBusiness],
  ['Storage Used', '119.6 GB', 'Individual storage', HardDrive],
  ['AI Tokens Used', '839K', 'Monthly usage', Bot],
  ['Payments Due', 'PKR 36,000', 'Needs follow-up', Receipt],
]

const billingRows = [
  ['Hamaad', 'LW-SAAS-2026-221', 'PKR 18,000', 'Paid'],
  ['Adv. Ayesha Noor', 'LW-SAAS-2026-222', 'PKR 18,000', 'Overdue'],
  ['Adv. Imran Shah', 'Trial account', 'PKR 0', 'Review'],
]

const actions = [
  ['View Account', Eye],
  ['Edit Account', Settings],
  ['Manage Subscription', CreditCard],
  ['View Billing', Receipt],
  ['View Usage', Bot],
  ['Reset Password', KeyRound],
  ['Suspend Account', LockKeyhole],
]

function SuperAdminIndividualLawyers() {
  const [flow, setFlow] = useState('idle')
  const [selectedAction, setSelectedAction] = useState('')
  const [selectedLawyer, setSelectedLawyer] = useState('')
  const [lawyerUsageRows, setLawyerUsageRows] = useState(null)

  useEffect(() => {
    fetchAIUsageAdminLawyerUsage()
      .then((data) => setLawyerUsageRows(data.results || []))
      .catch(() => setLawyerUsageRows([]))
  }, [])

  const parseTokenCount = (value) => {
    const raw = String(value || '').trim().toUpperCase()
    const multiplier = raw.endsWith('M') ? 1000000 : raw.endsWith('K') ? 1000 : 1
    const number = Number.parseFloat(raw.replace(/[MK]/g, ''))
    return Number.isFinite(number) ? number * multiplier : 0
  }
  const usageByLawyer = new Map((lawyerUsageRows || []).map((row) => [row.lawyer, row]))
  const resolvedLawyers = lawyers.map((row) => {
    const usage = usageByLawyer.get(row[0])
    return [...row.slice(0, 7), usage?.used || (lawyerUsageRows ? '—' : row[7]), ...row.slice(8)]
  })
  const individualUsedTokens = (lawyerUsageRows || []).reduce((total, row) => total + parseTokenCount(row.used), 0)
  const resolvedIndividualUsage = individualUsage.map((row) => (
    row[0] === 'AI Tokens Used' && lawyerUsageRows ? [row[0], formatTokens(individualUsedTokens), row[2], row[3]] : row
  ))

  function openFlow(action, lawyer = 'Hamaad') {
    setSelectedAction(action)
    setSelectedLawyer(lawyer)
    setFlow('confirm')
  }

  function processAction() {
    setFlow('saving')
    window.setTimeout(() => setFlow('success'), 650)
  }

  return (
    <section className="super-admin-individual-lawyers-page super-admin-page" aria-label="Super Admin Individual Lawyers">
      <PageHeader
        backLabel="Back to Super Admin"
        backTo="/super-admin"
        eyebrow="Account Management"
        title="Individual Lawyers"
        description="Manage solo lawyer accounts, plans, billing, storage, AI tokens, and account status."
        action={<button className="primary-button local-action-flow" onClick={() => openFlow('Add Individual Lawyer', 'New Individual Lawyer')} type="button"><Plus size={17} />Add Lawyer</button>}
      />

      <section className="cases-stat-grid" aria-label="Individual lawyer summary">
        {lawyerStats.map(([label, value, detail, tone, Icon]) => (
          <article className={`cases-stat cases-stat-${tone}`} key={label}>
            <div className="cases-stat-icon"><Icon size={25} /></div>
            <p>{label}</p>
            <strong>{value}</strong>
            <small>{detail}</small>
            <Icon className="cases-stat-watermark" size={92} strokeWidth={1.1} />
          </article>
        ))}
      </section>

      <section className="super-admin-usage-grid" aria-label="Individual lawyer usage">
        {resolvedIndividualUsage.map(([label, value, detail, Icon]) => (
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

      <ContentCard title="Individual Lawyers" description="Search and manage solo lawyer workspaces.">
        <Toolbar
          placeholder="Search lawyer, email, city, plan..."
          filters={[
            { label: 'Plan', options: ['Individual Basic', 'Individual Pro'] },
            { label: 'Payment', options: ['Paid', 'Trial', 'Overdue'] },
            { label: 'Status', options: ['Active', 'Review', 'Suspended'] },
            { label: 'City', options: ['Karachi', 'Lahore', 'Islamabad', 'Rawalpindi', 'Peshawar'] },
          ]}
          actions={<button className="secondary-button local-action-flow" onClick={() => openFlow('Export Individual Lawyers', 'All Individual Lawyers')} type="button"><Download size={16} />Export</button>}
        />

        <div className="data-table super-admin-individual-lawyers-table" aria-label="Individual lawyers table">
          <div className="data-row data-head"><span>Lawyer</span><span>Email</span><span>City</span><span>Plan</span><span>Cases</span><span>Clients</span><span>Storage</span><span>AI Tokens</span><span>Revenue</span><span>Payment</span><span>Status</span><span>Last Login</span><span>Action</span></div>
          {resolvedLawyers.map(([name, email, city, plan, cases, clients, storage, tokens, revenue, payment, status, lastLogin]) => (
            <div className="data-row" key={email}>
              <strong><UserRound size={16} />{name}</strong>
              <span>{email}</span>
              <span>{city}</span>
              <span>{plan}</span>
              <span>{cases}</span>
              <span>{clients}</span>
              <span>{storage}</span>
              <span>{tokens}</span>
              <span>{revenue}</span>
              <Badge tone={payment === 'Paid' ? 'success' : payment === 'Overdue' ? 'danger' : 'warning'}>{payment}</Badge>
              <Badge tone={status === 'Active' ? 'success' : status === 'Suspended' ? 'danger' : 'warning'}>{status}</Badge>
              <span>{lastLogin}</span>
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
        <ContentCard title="Billing Overview" description="Individual invoices and payment status.">
          <div className="data-table super-admin-firm-billing-table" aria-label="Individual billing table">
            <div className="data-row data-head"><span>Lawyer</span><span>Invoice</span><span>Amount</span><span>Status</span></div>
            {billingRows.map(([lawyer, invoice, amount, status]) => (
              <div className="data-row" key={invoice}>
                <strong>{lawyer}</strong>
                <span>{invoice}</span>
                <span>{amount}</span>
                <Badge tone={status === 'Paid' ? 'success' : status === 'Overdue' ? 'danger' : 'warning'}>{status}</Badge>
              </div>
            ))}
          </div>
        </ContentCard>

        <ContentCard title="Account Controls" description="Safe platform-level actions.">
          <div className="super-admin-role-grid">
            <button className="local-action-flow" onClick={() => openFlow('Manage Subscription')} type="button"><CreditCard size={18} /><span><strong>Manage Subscription</strong><small>Plan, billing cycle, limits</small></span></button>
            <button className="local-action-flow" onClick={() => openFlow('View Usage')} type="button"><Bot size={18} /><span><strong>View Usage</strong><small>AI tokens and storage</small></span></button>
            <button className="local-action-flow" onClick={() => openFlow('Reset Password')} type="button"><KeyRound size={18} /><span><strong>Reset Password</strong><small>Secure account recovery</small></span></button>
            <button className="local-action-flow" onClick={() => openFlow('Suspend Account')} type="button"><LockKeyhole size={18} /><span><strong>Suspend Account</strong><small>Block access safely</small></span></button>
          </div>
        </ContentCard>
      </section>

      <div className="client-sticky-footer">
        <Link className="secondary-button" to="/super-admin"><ArrowLeft size={16} />Back</Link>
        <button className="secondary-button local-action-flow" onClick={() => openFlow('Export Individual Lawyers', 'All Individual Lawyers')} type="button"><Download size={16} />Export Lawyers</button>
        <button className="primary-button local-action-flow" onClick={() => openFlow('Add Individual Lawyer', 'New Individual Lawyer')} type="button"><Plus size={16} />Add Lawyer</button>
      </div>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Individual lawyer action" aria-modal="true" role="dialog">
            {flow === 'confirm' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><CircleHelp size={21} /></span>
                  <div>
                    <strong>{selectedAction}?</strong>
                    <p>Please confirm this individual lawyer account action for {selectedLawyer}.</p>
                  </div>
                </div>
                {selectedAction === 'Suspend Account' && (
                  <div className="action-warning-box"><AlertTriangle size={17} />Suspending an individual lawyer blocks account access and should be recorded in audit logs.</div>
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
                <div><strong>Processing...</strong><p>Please wait while Legal World updates this account action.</p></div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div><strong>Action Completed Successfully</strong><p>The selected individual lawyer action has been completed and logged.</p></div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Back to Individual Lawyers</button>
                  <button className="primary-button local-action-flow" onClick={() => setFlow('idle')} type="button">View Account</button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </section>
  )
}

export default SuperAdminIndividualLawyers
