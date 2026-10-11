import { BadgeDollarSign, HandCoins, Landmark, ReceiptText } from 'lucide-react'
import { Link } from 'react-router-dom'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import StatCard from '../../components/StatCard'
import { ActionMenu, Badge, Tabs, Toolbar } from '../../components/UI'

const ledger = [
  // ['Ahmed Khan', 'Khan v Federation', 'Retainer received', 'PKR 500,000', 'PKR 180,000', 'PKR 320,000'],
  // ['Apex Textiles', 'Corporate Advisory', 'Monthly retainer', 'PKR 1,000,000', 'PKR 640,000', 'PKR 360,000'],
  // ['Rahman Family', 'Estate of Rahman', 'Court expenses', 'PKR 250,000', 'PKR 90,000', 'PKR 160,000'],
]

const expenses = [
    // ['Court fee', 'Khan v Federation', 'PKR 28,000', 'Reimbursable', 'Approved'],
    // ['Courier and copies', 'Estate of Rahman', 'PKR 7,500', 'Reimbursable', 'Pending'],
    // ['Expert witness', 'Naveed Employment Claim', 'PKR 85,000', 'Client approval', 'Requested'],
]

function AccountingExpenses() {
  return (
    <section aria-label="Trust accounting and expenses workspace">
      <PageHeader
        backLabel="Back to Billing"
        backTo="/billing"
        context="Client: Ahmed Khan"
        eyebrow="Firm money control"
        title="Trust Accounting & Expenses"
        description="Manage retainers, client ledgers, advance payments, refunds, matter expenses, reimbursements, and expense approvals."
        action={<Link className="primary-button" to="/accounting/expense"><ReceiptText size={17} />Add expense</Link>}
      />
      <section className="stats-grid">
        <StatCard label="Retainers Held" value="PKR 6.8M" detail="Client advances" icon={HandCoins} />
        <StatCard label="Retainer Used" value="PKR 2.4M" detail="Converted to billable work" icon={BadgeDollarSign} />
        <StatCard label="Expenses Pending" value="PKR 410K" detail="Approval/reimbursement" icon={ReceiptText} />
        <StatCard label="Client Ledger Items" value="96" detail="Across active matters" icon={Landmark} />
      </section>

      <ContentCard title="Client ledger" description="Retainer received, amount used, balance, refunds, and reimbursements.">
        <Tabs tabs={['Client Ledger', 'Retainers', 'Expenses', 'Refunds', 'Reimbursements']} />
        <Toolbar placeholder="Search client, matter, transaction, or amount..." filters={[{ label: 'Type', options: ['Retainer', 'Expense', 'Refund', 'Reimbursement'] }]} />
        <div className="data-table ledger-table" aria-label="Client ledger table">
          <div className="data-row data-head"><span>Client</span><span>Case</span><span>Transaction</span><span>Received</span><span>Used</span><span>Balance</span><span>Action</span></div>
          {ledger.map(([client, matter, transaction, received, used, balance]) => (
            <div className="data-row" key={`${client}-${transaction}`}>
              <strong>{client}</strong><span>{matter}</span><span>{transaction}</span><span>{received}</span><span>{used}</span><Badge tone="success">{balance}</Badge>
              <ActionMenu items={['View Ledger', 'Apply to Invoice', 'Record Refund', 'Export Statement']} />
            </div>
          ))}
        </div>
      </ContentCard>

      <ContentCard title="Matter expenses" description="Court fees, stamp paper, filing fees, travel, copying, courier, experts, and witnesses.">
        <div className="data-table expense-table" aria-label="Matter expenses table">
          <div className="data-row data-head"><span>Expense</span><span>Case</span><span>Amount</span><span>Billing</span><span>Status</span><span>Action</span></div>
          {expenses.map(([expense, matter, amount, billing, status]) => (
            <div className="data-row" key={`${expense}-${matter}`}>
              <strong>{expense}</strong><span>{matter}</span><span>{amount}</span><span>{billing}</span>
              <Badge tone={status === 'Approved' ? 'success' : 'warning'}>{status}</Badge>
              <ActionMenu items={['Approve', 'Attach Receipt', 'Bill to Client', 'Mark Non-reimbursable']} />
            </div>
          ))}
        </div>
      </ContentCard>
    </section>
  )
}

export default AccountingExpenses
