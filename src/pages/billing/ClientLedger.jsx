import { ArrowLeft, Download, ReceiptText } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '../../components/UI'
import WatchGuide from '../../components/WatchGuide'

const rows = [
  ['20 May 2026', 'Invoice LW-2026-042', 'PKR 1,200,000', '-', 'PKR 1,200,000'],
  ['22 May 2026', 'Payment received', '-', 'PKR 400,000', 'PKR 800,000'],
  ['26 May 2026', 'Court filing expense', 'PKR 35,000', '-', 'PKR 835,000'],
]

function ClientLedger() {
  return (
    <section className="add-case-page invoice-form-page" aria-label="Client ledger workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back" to="/billing"><ArrowLeft size={14} />Back to Billing</Link>
          <h1>Client Ledger</h1>
          <p>One simple balance view for invoices, receipts, adjustments, and expenses.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="ClientLedger" />
          <button className="secondary-button" type="button"><Download size={16} />Download PDF</button>
        </div>
      </header>
      <section className="case-card">
        <div className="case-card-title"><span><ReceiptText size={18} /></span><div><h2>Apex Textiles</h2><p>Corporate Advisory</p></div></div>
        <div className="briefcase-simple-review filing-review">
          <div><strong>Total Billed</strong><span>PKR 1,235,000</span></div>
          <div><strong>Paid</strong><span>PKR 400,000</span></div>
          <div><strong>Balance</strong><span>PKR 835,000</span></div>
          <div><strong>Status</strong><Badge tone="warning">Open</Badge></div>
        </div>
        <div className="data-table ledger-mini-table" aria-label="Client ledger table">
          <div className="data-row data-head"><span>Date</span><span>Entry</span><span>Debit</span><span>Credit</span><span>Balance</span></div>
          {rows.map(([date, entry, debit, credit, balance]) => (
            <div className="data-row" key={`${date}-${entry}`}>
              <span>{date}</span><strong>{entry}</strong><span>{debit}</span><span>{credit}</span><span>{balance}</span>
            </div>
          ))}
        </div>
      </section>
    </section>
  )
}

export default ClientLedger
