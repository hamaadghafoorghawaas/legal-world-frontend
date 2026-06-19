import { BadgeDollarSign, BellRing, CheckCheck, FilePlus2, ReceiptText, TrendingUp, WalletCards } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import { ActionMenu, Badge, Tabs, Toolbar, ViewToggle } from '../../components/UI'

const invoices = [
  ['LW-2026-042', 'Apex Textiles', 'Corporate Advisory', '20 May 2026', '04 Jun 2026', 'PKR 1,200,000', 'PKR 400,000', 'PKR 800,000', 'Partially Paid'],
  ['LW-2026-043', 'Ahmed Khan', 'Khan v Federation', '22 May 2026', '06 Jun 2026', 'PKR 420,000', 'PKR 0', 'PKR 420,000', 'Unpaid'],
  ['LW-2026-044', 'Rahman Family', 'Estate of Rahman', '24 May 2026', '08 Jun 2026', 'PKR 180,000', 'PKR 180,000', 'PKR 0', 'Paid'],
  ['LW-2026-045', 'Naveed Ali', 'Employment Claim', 'Draft', 'Draft', 'PKR 95,000', 'PKR 0', 'PKR 95,000', 'Draft'],
  ['LW-2026-046', 'State v Imran Ahmad', 'Bail Matter', '26 May 2026', '10 Jun 2026', 'PKR 150,000', 'PKR 50,000', 'PKR 100,000', 'Partially Paid'],
  ['LW-2026-047', 'Zara Retail Pvt Ltd', 'Trademark Notice', '27 May 2026', '12 Jun 2026', 'PKR 260,000', 'PKR 0', 'PKR 260,000', 'Unpaid'],
]

const statusTone = {
  Paid: 'success',
  Unpaid: 'danger',
  'Partially Paid': 'warning',
  Draft: 'info',
}

const stats = [
  ['Outstanding', 'PKR 8.1M', '31 unpaid invoices', '12%', 'blue', BadgeDollarSign],
  ['Collected', 'PKR 3.4M', 'This month', '18%', 'teal', TrendingUp],
  ['Overdue', '12', 'Need reminder', '7%', 'orange', BellRing],
  ['Drafts', '7', 'Awaiting review', '5%', 'purple', ReceiptText],
]

function Billing() {
  const [viewMode, setViewMode] = useState('list')

  return (
    <section className="billing-page" aria-label="Billing and Invoices workspace">
      <PageHeader
        backLabel="Back to Dashboard"
        backTo="/dashboard"
        eyebrow="Billing & Invoices"
        title="Billing & Invoices"
        description="Create invoices, record payments, send reminders, and view client ledgers."
        action={
          <div className="toolbar-actions">
            <Link className="secondary-button" to="/accounting"><ReceiptText size={17} />Expenses</Link>
            <Link className="secondary-button" to="/approvals"><CheckCheck size={17} />Approvals</Link>
            <Link className="secondary-button" to="/billing/payment"><WalletCards size={17} />Record Payment</Link>
            <Link className="secondary-button" to="/billing/reminder"><BellRing size={17} />Reminder</Link>
            <Link className="primary-button" to="/billing/new"><FilePlus2 size={17} />Create Invoice</Link>
          </div>
        }
      />

      <section className="cases-stat-grid" aria-label="Billing summary">
        {stats.map(([label, value, detail, trend, tone, Icon]) => (
          <article className={`cases-stat cases-stat-${tone}`} key={label}>
            <div className="cases-stat-icon"><Icon aria-hidden="true" size={25} /></div>
            <span className="cases-stat-trend"><TrendingUp aria-hidden="true" size={14} />{trend}</span>
            <p>{label}</p>
            <strong>{value}</strong>
            <small>{detail}</small>
            <Icon aria-hidden="true" className="cases-stat-watermark" size={92} strokeWidth={1.1} />
          </article>
        ))}
      </section>

      <ContentCard title="Invoice List" description="Search and manage invoices.">
        <Tabs tabs={['All', 'Unpaid', 'Paid', 'Drafts', 'Overdue']} />
        <Toolbar
          placeholder="Search invoice, client, case, amount..."
          filters={[
            { label: 'Status', options: ['Paid', 'Unpaid', 'Partially Paid', 'Draft'] },
            { label: 'Client', options: ['Apex Textiles', 'Ahmed Khan', 'Rahman Family'] },
            { label: 'Month', options: ['May 2026', 'June 2026', 'July 2026'] },
          ]}
          actions={<ViewToggle onChange={setViewMode} value={viewMode} />}
        />
        {viewMode === 'list' ? (
          <div className="data-table invoice-table" aria-label="Invoice list table">
            <div className="data-row data-head">
              <span>Invoice</span><span>Client</span><span>Case</span><span>Date</span><span>Due</span><span>Total</span><span>Paid</span><span>Balance</span><span>Status</span><span>Action</span>
            </div>
            {invoices.map(([number, client, matter, date, due, total, paid, amountDue, status]) => (
              <div className="data-row" key={number}>
                <strong>{number}</strong><span>{client}</span><span>{matter}</span><span>{date}</span><span>{due}</span><span>{total}</span><span>{paid}</span><span>{amountDue}</span>
                <Badge tone={statusTone[status]}>{status}</Badge>
                <ActionMenu items={['Preview', 'Edit', 'Record Payment', 'Send Reminder', 'Download']} />
              </div>
            ))}
          </div>
        ) : (
          <div className="module-grid-view" aria-label="Invoice grid">
            {invoices.map(([number, client, matter, date, due, total, paid, amountDue, status]) => (
              <article className="module-grid-card" key={number}>
                <div className="module-grid-card-head"><strong>{number}</strong><ActionMenu items={['Preview', 'Edit', 'Record Payment', 'Send Reminder', 'Download']} /></div>
                <div className="module-grid-card-meta">
                  <span><b>Client</b>{client}</span><span><b>Case</b>{matter}</span><span><b>Date</b>{date}</span><span><b>Due</b>{due}</span>
                  <span><b>Total</b>{total}</span><span><b>Paid</b>{paid}</span><span><b>Balance</b>{amountDue}</span><span><b>Status</b><Badge tone={statusTone[status]}>{status}</Badge></span>
                </div>
              </article>
            ))}
          </div>
        )}
      </ContentCard>

    </section>
  )
}

export default Billing
