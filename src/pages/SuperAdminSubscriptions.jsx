import { useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Bot,
  Building2,
  CheckCircle2,
  CircleHelp,
  CreditCard,
  Download,
  Edit,
  HardDrive,
  Loader2,
  LockKeyhole,
  Plus,
  RefreshCw,
  Receipt,
  UserRound,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import ContentCard from '../components/ContentCard'
import PageHeader from '../components/PageHeader'
import { Badge, Toolbar } from '../components/UI'

const subscriptionStats = [
  ['Active Subscriptions', '412', 'Paid accounts', 'blue', BadgeCheck],
  ['Trial Subscriptions', '55', 'Conversion pipeline', 'teal', CreditCard],
  ['Expiring Soon', '29', 'Next 14 days', 'orange', RefreshCw],
  ['Plan Revenue', 'PKR 18.4M', 'Monthly recurring', 'purple', Receipt],
]

const plans = [
  ['Individual Basic', 'PKR 8,000', '1 user', '20 GB', '100K', 'Active'],
  ['Individual Pro', 'PKR 18,000', '1 user', '100 GB', '1M', 'Active'],
  ['Firm Starter', 'PKR 48,000', '5 users', '250 GB', '2M', 'Active'],
  ['Firm Growth', 'PKR 95,000', '30 users', '1 TB', '10M', 'Active'],
  ['Enterprise', 'Custom', 'Custom users', 'Custom storage', 'Custom tokens', 'Review'],
]

const subscriptions = [
  ['Ahmad & Associates', 'Law Firm', 'Firm Growth', 'Monthly', 'PKR 95,000', '03 Jun 2026', 'Paid', 'Active'],
  ['Hamaad Legal Practice', 'Individual', 'Individual Pro', 'Monthly', 'PKR 18,000', '08 Jun 2026', 'Paid', 'Active'],
  ['Karachi Corporate Counsel', 'Law Firm', 'Enterprise', 'Annual', 'Custom', '15 Jun 2026', 'Trial', 'Review'],
  ['Islamabad Legal Chamber', 'Law Firm', 'Firm Starter', 'Monthly', 'PKR 48,000', '01 Jun 2026', 'Overdue', 'Active'],
  ['Adv. Ayesha Noor', 'Individual', 'Individual Pro', 'Monthly', 'PKR 18,000', '28 May 2026', 'Overdue', 'Active'],
]

const limitCards = [
  ['Users', 'Controls seats for law firms', Users],
  ['Storage', 'Blocks upload when full', HardDrive],
  ['AI Tokens', 'Blocks Ask Lex AI when finished', Bot],
  ['Billing Cycle', 'Monthly or annual renewal', Receipt],
]

const actions = [
  ['Edit Plan', Edit],
  ['Disable Plan', LockKeyhole],
  ['Assign Plan', BadgeCheck],
  ['Upgrade Customer', RefreshCw],
  ['Downgrade Customer', CreditCard],
  ['Renew Subscription', Receipt],
  ['Cancel Subscription', LockKeyhole],
]

function SuperAdminSubscriptions() {
  const [flow, setFlow] = useState('idle')
  const [selectedAction, setSelectedAction] = useState('')
  const [selectedTarget, setSelectedTarget] = useState('')

  function openFlow(action, target = 'Firm Growth') {
    setSelectedAction(action)
    setSelectedTarget(target)
    setFlow('confirm')
  }

  function processAction() {
    setFlow('saving')
    window.setTimeout(() => setFlow('success'), 650)
  }

  return (
    <section className="super-admin-subscriptions-page super-admin-page" aria-label="Super Admin Subscriptions">
      <PageHeader
        backLabel="Back to Super Admin"
        backTo="/super-admin"
        eyebrow="Subscription Management"
        title="Subscriptions"
        description="Manage plans, pricing, renewals, limits, upgrades, downgrades, and subscription status."
        action={<button className="primary-button local-action-flow" onClick={() => openFlow('Create Plan', 'New Plan')} type="button"><Plus size={17} />Create Plan</button>}
      />

      <section className="cases-stat-grid" aria-label="Subscription summary">
        {subscriptionStats.map(([label, value, detail, tone, Icon]) => (
          <article className={`cases-stat cases-stat-${tone}`} key={label}>
            <div className="cases-stat-icon"><Icon size={25} /></div>
            <p>{label}</p>
            <strong>{value}</strong>
            <small>{detail}</small>
            <Icon className="cases-stat-watermark" size={92} strokeWidth={1.1} />
          </article>
        ))}
      </section>

      <section className="super-admin-grid">
        <ContentCard title="Plan Catalog" description="Subscription plans and limits.">
          <div className="data-table super-admin-plan-table" aria-label="Plan catalog table">
            <div className="data-row data-head"><span>Plan</span><span>Price</span><span>Users</span><span>Storage</span><span>AI Tokens</span><span>Status</span><span>Action</span></div>
            {plans.map(([plan, price, users, storage, tokens, status]) => (
              <div className="data-row" key={plan}>
                <strong>{plan}</strong>
                <span>{price}</span>
                <span>{users}</span>
                <span>{storage}</span>
                <span>{tokens}</span>
                <Badge tone={status === 'Active' ? 'success' : 'warning'}>{status}</Badge>
                <div className="super-admin-row-actions">
                  {actions.slice(0, 3).map(([action, Icon]) => (
                    <button aria-label={`${action} ${plan}`} key={action} onClick={() => openFlow(action, plan)} type="button">
                      <Icon size={15} />
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </ContentCard>

        <ContentCard title="Limit Rules" description="What every plan controls.">
          <div className="super-admin-role-grid">
            {limitCards.map(([title, detail, Icon]) => (
              <button className="local-action-flow" key={title} onClick={() => openFlow('Edit Limit Rule', title)} type="button">
                <Icon size={18} />
                <span><strong>{title}</strong><small>{detail}</small></span>
              </button>
            ))}
          </div>
        </ContentCard>
      </section>

      <ContentCard title="Customer Subscriptions" description="Active, trial, overdue, and renewal accounts.">
        <Toolbar
          placeholder="Search customer, plan, billing cycle..."
          filters={[
            { label: 'Account Type', options: ['Law Firm', 'Individual'] },
            { label: 'Plan', options: ['Individual Basic', 'Individual Pro', 'Firm Starter', 'Firm Growth', 'Enterprise'] },
            { label: 'Payment', options: ['Paid', 'Trial', 'Overdue'] },
            { label: 'Status', options: ['Active', 'Review', 'Cancelled'] },
          ]}
          actions={<button className="secondary-button local-action-flow" onClick={() => openFlow('Export Subscriptions', 'All Subscriptions')} type="button"><Download size={16} />Export</button>}
        />
        <div className="data-table super-admin-subscriptions-table" aria-label="Customer subscriptions table">
          <div className="data-row data-head"><span>Customer</span><span>Type</span><span>Plan</span><span>Cycle</span><span>Amount</span><span>Renewal</span><span>Payment</span><span>Status</span><span>Action</span></div>
          {subscriptions.map(([customer, type, plan, cycle, amount, renewal, payment, status]) => (
            <div className="data-row" key={customer}>
              <strong>{type === 'Law Firm' ? <Building2 size={16} /> : <UserRound size={16} />}{customer}</strong>
              <span>{type}</span>
              <span>{plan}</span>
              <span>{cycle}</span>
              <span>{amount}</span>
              <span>{renewal}</span>
              <Badge tone={payment === 'Paid' ? 'success' : payment === 'Overdue' ? 'danger' : 'warning'}>{payment}</Badge>
              <Badge tone={status === 'Active' ? 'success' : 'warning'}>{status}</Badge>
              <div className="super-admin-row-actions">
                {actions.slice(3).map(([action, Icon]) => (
                  <button aria-label={`${action} ${customer}`} key={action} onClick={() => openFlow(action, customer)} type="button">
                    <Icon size={15} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </ContentCard>

      <div className="client-sticky-footer">
        <Link className="secondary-button" to="/super-admin"><ArrowLeft size={16} />Back</Link>
        <button className="secondary-button local-action-flow" onClick={() => openFlow('Export Subscriptions', 'All Subscriptions')} type="button"><Download size={16} />Export Subscriptions</button>
        <button className="primary-button local-action-flow" onClick={() => openFlow('Create Plan', 'New Plan')} type="button"><Plus size={16} />Create Plan</button>
      </div>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Subscription action" aria-modal="true" role="dialog">
            {flow === 'confirm' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><CircleHelp size={21} /></span>
                  <div>
                    <strong>{selectedAction}?</strong>
                    <p>Please confirm this subscription action for {selectedTarget}.</p>
                  </div>
                </div>
                {(selectedAction === 'Disable Plan' || selectedAction === 'Cancel Subscription') && (
                  <div className="action-warning-box"><AlertTriangle size={17} />This change may affect customer access, billing, AI tokens, storage, or renewal status.</div>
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
                <div><strong>Processing...</strong><p>Please wait while Legal World updates this subscription action.</p></div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div><strong>Action Completed Successfully</strong><p>The selected subscription action has been completed and logged.</p></div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Back to Subscriptions</button>
                  <button className="primary-button local-action-flow" onClick={() => setFlow('idle')} type="button">View Subscription</button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </section>
  )
}

export default SuperAdminSubscriptions
