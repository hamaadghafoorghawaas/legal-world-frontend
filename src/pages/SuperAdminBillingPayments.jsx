import { useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  BadgeDollarSign,
  Banknote,
  Building2,
  CheckCircle2,
  CircleHelp,
  CreditCard,
  Download,
  Eye,
  Loader2,
  LockKeyhole,
  Mail,
  Plus,
  Receipt,
  RefreshCw,
  UserRound,
  WalletCards,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import ContentCard from '../components/ContentCard'
import PageHeader from '../components/PageHeader'
import { Badge, Toolbar } from '../components/UI'

const billingStats = [
  ['Monthly Revenue', 'PKR 18.4M', 'Platform subscriptions', 'blue', BadgeDollarSign],
  ['Pending Payments', 'PKR 1.2M', 'Awaiting confirmation', 'teal', Receipt],
  ['Overdue Accounts', '17', 'Need follow-up', 'orange', AlertTriangle],
  ['Refund Requests', '4', 'Under review', 'purple', RefreshCw],
]

const invoices = [
  ['LW-SAAS-2026-118', 'Ahmad & Associates', 'Law Firm', 'Firm Growth', 'PKR 240,000', 'Bank Transfer', '03 Jun 2026', 'Paid'],
  ['LW-SAAS-2026-119', 'Islamabad Legal Chamber', 'Law Firm', 'Firm Starter', 'PKR 48,000', 'Manual Transfer', '01 Jun 2026', 'Overdue'],
  ['LW-SAAS-2026-120', 'Hamaad Legal Practice', 'Individual', 'Individual Pro', 'PKR 18,000', 'JazzCash', '08 Jun 2026', 'Pending'],
  ['LW-SAAS-2026-121', 'Adv. Ayesha Noor', 'Individual', 'Individual Pro', 'PKR 18,000', 'EasyPaisa', '28 May 2026', 'Overdue'],
  ['LW-SAAS-2026-122', 'Karachi Corporate Counsel', 'Law Firm', 'Enterprise', 'Custom', 'Card', '15 Jun 2026', 'Review'],
]

const paymentMethods = [
  ['Bank Transfer', 'PKR 11.8M', '42 payments', Banknote],
  ['JazzCash', 'PKR 1.4M', '86 payments', WalletCards],
  ['EasyPaisa', 'PKR 940K', '61 payments', WalletCards],
  ['Card', 'PKR 4.2M', '129 payments', CreditCard],
]

const overdueRows = [
  ['Islamabad Legal Chamber', 'PKR 48,000', '1 day overdue', 'Reminder due'],
  ['Adv. Ayesha Noor', 'PKR 18,000', '4 days overdue', 'Follow-up'],
  ['Northstar Trading Counsel', 'PKR 35,000', '9 days overdue', 'Suspend review'],
]

const actions = [
  ['View Invoice', Eye],
  ['Mark Paid', CheckCircle2],
  ['Verify Payment', BadgeDollarSign],
  ['Send Reminder', Mail],
  ['Issue Refund', RefreshCw],
  ['Download Invoice', Download],
  ['Suspend for Non-Payment', LockKeyhole],
]

function SuperAdminBillingPayments() {
  const [flow, setFlow] = useState('idle')
  const [selectedAction, setSelectedAction] = useState('')
  const [selectedInvoice, setSelectedInvoice] = useState('')

  function openFlow(action, invoice = 'LW-SAAS-2026-118') {
    setSelectedAction(action)
    setSelectedInvoice(invoice)
    setFlow('confirm')
  }

  function processAction() {
    setFlow('saving')
    window.setTimeout(() => setFlow('success'), 650)
  }

  return (
    <section className="super-admin-billing-page super-admin-page" aria-label="Super Admin Billing and Payments">
      <PageHeader
        backLabel="Back to Super Admin"
        backTo="/super-admin"
        eyebrow="Platform Billing"
        title="Billing & Payments"
        description="Manage platform invoices, subscription payments, overdue accounts, refunds, and payment verification."
        action={<button className="primary-button local-action-flow" onClick={() => openFlow('Generate Invoice', 'New Invoice')} type="button"><Plus size={17} />Generate Invoice</button>}
      />

      <section className="cases-stat-grid" aria-label="Billing summary">
        {billingStats.map(([label, value, detail, tone, Icon]) => (
          <article className={`cases-stat cases-stat-${tone}`} key={label}>
            <div className="cases-stat-icon"><Icon size={25} /></div>
            <p>{label}</p>
            <strong>{value}</strong>
            <small>{detail}</small>
            <Icon className="cases-stat-watermark" size={92} strokeWidth={1.1} />
          </article>
        ))}
      </section>

      <section className="super-admin-usage-grid" aria-label="Payment methods">
        {paymentMethods.map(([label, value, detail, Icon]) => (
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

      <ContentCard title="Platform Invoices" description="Subscription invoices and payment status.">
        <Toolbar
          placeholder="Search invoice, customer, plan, amount..."
          filters={[
            { label: 'Account Type', options: ['Law Firm', 'Individual'] },
            { label: 'Payment Method', options: ['Bank Transfer', 'JazzCash', 'EasyPaisa', 'Card', 'Manual Transfer'] },
            { label: 'Status', options: ['Paid', 'Pending', 'Overdue', 'Review'] },
            { label: 'Plan', options: ['Individual Pro', 'Firm Starter', 'Firm Growth', 'Enterprise'] },
          ]}
          actions={<button className="secondary-button local-action-flow" onClick={() => openFlow('Export Payments', 'All Payments')} type="button"><Download size={16} />Export</button>}
        />
        <div className="data-table super-admin-billing-table" aria-label="Platform invoices table">
          <div className="data-row data-head"><span>Invoice</span><span>Customer</span><span>Type</span><span>Plan</span><span>Amount</span><span>Method</span><span>Due Date</span><span>Status</span><span>Action</span></div>
          {invoices.map(([invoice, customer, type, plan, amount, method, dueDate, status]) => (
            <div className="data-row" key={invoice}>
              <strong>{invoice}</strong>
              <span>{type === 'Law Firm' ? <Building2 size={15} /> : <UserRound size={15} />}{customer}</span>
              <span>{type}</span>
              <span>{plan}</span>
              <span>{amount}</span>
              <span>{method}</span>
              <span>{dueDate}</span>
              <Badge tone={status === 'Paid' ? 'success' : status === 'Overdue' ? 'danger' : 'warning'}>{status}</Badge>
              <div className="super-admin-row-actions">
                {actions.map(([action, Icon]) => (
                  <button aria-label={`${action} ${invoice}`} key={action} onClick={() => openFlow(action, invoice)} type="button">
                    <Icon size={15} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </ContentCard>

      <section className="super-admin-grid">
        <ContentCard title="Overdue Follow-up" description="Accounts that need payment action.">
          <div className="data-table super-admin-overdue-table" aria-label="Overdue accounts table">
            <div className="data-row data-head"><span>Customer</span><span>Amount</span><span>Age</span><span>Next Action</span></div>
            {overdueRows.map(([customer, amount, age, nextAction]) => (
              <div className="data-row" key={customer}>
                <strong>{customer}</strong>
                <span>{amount}</span>
                <span>{age}</span>
                <Badge tone={nextAction === 'Suspend review' ? 'danger' : 'warning'}>{nextAction}</Badge>
              </div>
            ))}
          </div>
        </ContentCard>

        <ContentCard title="Billing Controls" description="Platform-level money actions.">
          <div className="super-admin-role-grid">
            <button className="local-action-flow" onClick={() => openFlow('Generate Invoice', 'New Invoice')} type="button"><Receipt size={18} /><span><strong>Generate Invoice</strong><small>Create platform invoice</small></span></button>
            <button className="local-action-flow" onClick={() => openFlow('Verify Payment')} type="button"><BadgeDollarSign size={18} /><span><strong>Verify Payment</strong><small>Confirm manual payment</small></span></button>
            <button className="local-action-flow" onClick={() => openFlow('Send Reminder')} type="button"><Mail size={18} /><span><strong>Send Reminder</strong><small>Notify overdue customer</small></span></button>
            <button className="local-action-flow" onClick={() => openFlow('Issue Refund')} type="button"><RefreshCw size={18} /><span><strong>Issue Refund</strong><small>Record refund request</small></span></button>
          </div>
        </ContentCard>
      </section>

      <div className="client-sticky-footer">
        <Link className="secondary-button" to="/super-admin"><ArrowLeft size={16} />Back</Link>
        <button className="secondary-button local-action-flow" onClick={() => openFlow('Export Payments', 'All Payments')} type="button"><Download size={16} />Export Payments</button>
        <button className="primary-button local-action-flow" onClick={() => openFlow('Generate Invoice', 'New Invoice')} type="button"><Plus size={16} />Generate Invoice</button>
      </div>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Billing action" aria-modal="true" role="dialog">
            {flow === 'confirm' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><CircleHelp size={21} /></span>
                  <div>
                    <strong>{selectedAction}?</strong>
                    <p>Please confirm this platform billing action for {selectedInvoice}.</p>
                  </div>
                </div>
                {(selectedAction === 'Issue Refund' || selectedAction === 'Suspend for Non-Payment') && (
                  <div className="action-warning-box"><AlertTriangle size={17} />This billing action may affect account access, payment records, or audit logs.</div>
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
                <div><strong>Processing...</strong><p>Please wait while Legal World updates this billing action.</p></div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div><strong>Action Completed Successfully</strong><p>The selected billing action has been completed and logged.</p></div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Back to Billing</button>
                  <button className="primary-button local-action-flow" onClick={() => setFlow('idle')} type="button">View Invoice</button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </section>
  )
}

export default SuperAdminBillingPayments
