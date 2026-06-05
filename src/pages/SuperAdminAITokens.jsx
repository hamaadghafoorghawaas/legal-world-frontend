import { useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  Bot,
  CheckCircle2,
  CircleHelp,
  Download,
  Eye,
  Gauge,
  Loader2,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  UserRound,
  Users,
  WalletCards,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import ContentCard from '../components/ContentCard'
import PageHeader from '../components/PageHeader'
import { Badge, Toolbar } from '../components/UI'

const tokenStats = [
  ['Total Tokens Sold', '42M', 'Monthly allocation', '12%', 'blue', Bot],
  ['Tokens Used', '14.2M', 'This month', '8%', 'teal', Gauge],
  ['Tokens Remaining', '27.8M', 'Available balance', '5%', 'purple', WalletCards],
  ['Over Limit Accounts', '9', 'Need attention', '7%', 'orange', AlertTriangle],
]

const usageCards = [
  ['Firm Shared Pool', '10M used', 'Across law firms', Users],
  ['Individual Tokens', '839K used', 'Solo lawyers', UserRound],
  ['Reset Date', '01 Jul 2026', 'Monthly reset', RefreshCw],
  ['Blocked AI Access', '3 accounts', 'Tokens finished', Ban],
]

const tokenAccounts = [
  ['Ahmad & Associates', 'Law Firm', 'Firm Growth', '10M', '4.2M', '5.8M', '01 Jul 2026', 'Active'],
  ['Hamaad Legal Practice', 'Individual', 'Individual Pro', '1M', '184K', '816K', '01 Jul 2026', 'Active'],
  ['Karachi Corporate Counsel', 'Law Firm', 'Enterprise', 'Custom', '7.8M', 'Custom', 'Contract reset', 'Review'],
  ['Islamabad Legal Chamber', 'Law Firm', 'Firm Starter', '2M', '2M', '0', '01 Jul 2026', 'Blocked'],
  ['Adv. Ayesha Noor', 'Individual', 'Individual Pro', '1M', '980K', '20K', '01 Jul 2026', 'Warning'],
]

const tokenPackages = [
  ['AI Token Top-up', '500K', 'PKR 12,000', 'Individual lawyers', 'Active'],
  ['Firm Token Pack', '2M', 'PKR 42,000', 'Small law firms', 'Active'],
  ['Growth Token Pack', '5M', 'PKR 95,000', 'Busy litigation teams', 'Active'],
  ['Enterprise Token Pool', 'Custom', 'Custom', 'Large firms', 'Review'],
]

const tokenActions = [
  ['Add Tokens', Plus],
  ['Reduce Tokens', WalletCards],
  ['Reset Tokens', RefreshCw],
  ['Block AI Access', Ban],
  ['Unblock AI Access', CheckCircle2],
  ['View AI Usage History', Eye],
  ['Send Token Warning', Send],
  ['Export Usage', Download],
]

const accessRules = [
  ['Monthly Reset', 'Reset active plan tokens on billing cycle date.', RefreshCw],
  ['Usage Warning', 'Send warning when account reaches 80% token use.', AlertTriangle],
  ['Block at Limit', 'Stop AI generation when available tokens finish.', ShieldAlert],
  ['Export Usage', 'Download account-wise AI usage for audit.', Download],
]

function getStatusTone(status) {
  if (status === 'Active') return 'success'
  if (status === 'Blocked') return 'danger'
  if (status === 'Review') return 'info'
  return 'warning'
}

function SuperAdminAITokens() {
  const [flow, setFlow] = useState('idle')
  const [selectedAction, setSelectedAction] = useState('')
  const [selectedAccount, setSelectedAccount] = useState('')

  function openFlow(action, account = 'Ahmad & Associates') {
    setSelectedAction(action)
    setSelectedAccount(account)
    setFlow('confirm')
  }

  function processAction() {
    setFlow('saving')
    window.setTimeout(() => setFlow('success'), 650)
  }

  return (
    <section className="super-admin-ai-tokens-page super-admin-page" aria-label="Super Admin AI Tokens">
      <PageHeader
        backLabel="Back to Super Admin"
        backTo="/super-admin"
        eyebrow="AI Usage Management"
        title="AI Tokens"
        description="Manage token limits, usage, reset dates, top users, warnings, and AI access control."
        action={<button className="primary-button local-action-flow" onClick={() => openFlow('Add Tokens')} type="button"><Plus size={17} />Add Tokens</button>}
      />

      <section className="cases-stat-grid" aria-label="AI token summary">
        {tokenStats.map(([label, value, detail, trend, tone, Icon]) => (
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

      <section className="super-admin-usage-grid" aria-label="AI token usage">
        {usageCards.map(([label, value, detail, Icon]) => (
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

      <ContentCard title="AI Token Accounts" description="Customer token limits, usage, reset dates, and AI access status.">
        <Toolbar
          placeholder="Search customer, plan, token status..."
          filters={[
            { label: 'Account Type', options: ['Law Firm', 'Individual'] },
            { label: 'Plan', options: ['Individual Pro', 'Firm Starter', 'Firm Growth', 'Enterprise'] },
            { label: 'Status', options: ['Active', 'Warning', 'Blocked', 'Review'] },
            { label: 'Usage', options: ['Under 50%', '50-80%', '80-100%', 'Over Limit'] },
          ]}
          actions={<button className="secondary-button local-action-flow" onClick={() => openFlow('Export Usage', 'All Accounts')} type="button"><Download size={16} />Export Usage</button>}
        />
        <div className="data-table super-admin-ai-token-table" aria-label="AI token accounts table">
          <div className="data-row data-head"><span>Customer</span><span>Type</span><span>Plan</span><span>Monthly Limit</span><span>Used</span><span>Remaining</span><span>Reset Date</span><span>Status</span><span>Action</span></div>
          {tokenAccounts.map(([customer, type, plan, limit, used, remaining, resetDate, status]) => (
            <div className="data-row" key={customer}>
              <strong>{customer}</strong>
              <span>{type === 'Law Firm' ? <Users size={15} /> : <UserRound size={15} />}{type}</span>
              <span>{plan}</span>
              <span>{limit}</span>
              <span>{used}</span>
              <span>{remaining}</span>
              <span>{resetDate}</span>
              <Badge tone={getStatusTone(status)}>{status}</Badge>
              <div className="super-admin-row-actions">
                {tokenActions.map(([action, Icon]) => (
                  <button aria-label={`${action} ${customer}`} key={action} onClick={() => openFlow(action, customer)} type="button">
                    <Icon size={15} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </ContentCard>

      <section className="super-admin-grid">
        <ContentCard title="Token Packages" description="Available AI token packages and pricing.">
          <div className="data-table super-admin-token-package-table" aria-label="AI token package table">
            <div className="data-row data-head"><span>Package</span><span>Tokens</span><span>Price</span><span>Best For</span><span>Status</span><span>Action</span></div>
            {tokenPackages.map(([packageName, tokens, price, bestFor, status]) => (
              <div className="data-row" key={packageName}>
                <strong>{packageName}</strong>
                <span>{tokens}</span>
                <span>{price}</span>
                <span>{bestFor}</span>
                <Badge tone={status === 'Active' ? 'success' : 'warning'}>{status}</Badge>
                <button className="secondary-button local-action-flow" onClick={() => openFlow('Edit Token Package', packageName)} type="button">Edit</button>
              </div>
            ))}
          </div>
        </ContentCard>

        <ContentCard title="AI Access Rules" description="Platform controls for AI token use.">
          <div className="super-admin-role-grid">
            {accessRules.map(([title, detail, Icon]) => (
              <button className="local-action-flow" key={title} onClick={() => openFlow(title, 'Platform Rule')} type="button">
                <Icon size={18} />
                <span><strong>{title}</strong><small>{detail}</small></span>
              </button>
            ))}
          </div>
        </ContentCard>
      </section>

      <div className="client-sticky-footer">
        <Link className="secondary-button" to="/super-admin"><ArrowLeft size={16} />Back</Link>
        <button className="secondary-button local-action-flow" onClick={() => openFlow('Export Usage', 'All Accounts')} type="button"><Download size={16} />Export Usage</button>
        <button className="primary-button local-action-flow" onClick={() => openFlow('Add Tokens')} type="button"><Plus size={16} />Add Tokens</button>
      </div>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="AI token action" aria-modal="true" role="dialog">
            {flow === 'confirm' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><CircleHelp size={21} /></span>
                  <div>
                    <strong>{selectedAction}?</strong>
                    <p>Please confirm this AI token action for {selectedAccount}.</p>
                  </div>
                </div>
                {(selectedAction === 'Block AI Access' || selectedAction === 'Reduce Tokens' || selectedAction === 'Reset Tokens') && (
                  <div className="action-warning-box"><AlertTriangle size={17} />This action may affect AI access, billing limits, or customer usage history.</div>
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
                <div><strong>Processing...</strong><p>Please wait while Legal World updates this AI token action.</p></div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div><strong>Action Completed Successfully</strong><p>The selected AI token action has been completed and logged.</p></div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Back to AI Tokens</button>
                  <button className="primary-button local-action-flow" onClick={() => setFlow('idle')} type="button">View Usage History</button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </section>
  )
}

export default SuperAdminAITokens
