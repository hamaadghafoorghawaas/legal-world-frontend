import { CalendarDays, CheckCircle2, FileText, Plus, Receipt } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatPakistanDayDate, formatPakistanTime } from '../../utils/pakistanTime'

const money = (value, currency = 'PKR') => {
  const amount = Number(value || 0)
  return `${currency} ${amount.toLocaleString('en-PK', { maximumFractionDigits: 2 })}`
}

const shortDate = (value) => {
  if (!value) return '—'
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function Section({ title, subtitle, action, empty, loading, children, hasItems }) {
  return (
    <section className="client-linked-cases client-work-section">
      <div className="client-linked-cases-heading"><div><p>{subtitle}</p><h2>{title}</h2></div>{action}</div>
      {loading ? <p className="client-linked-cases-empty">Loading…</p> : hasItems ? <div className="client-linked-cases-list">{children}</div> : <p className="client-linked-cases-empty">{empty}</p>}
    </section>
  )
}

/** Summary cards: outstanding balance, next hearing, open tasks, documents. */
export function ClientWorkSummary({ overview, onOpen }) {
  const billing = overview?.billing
  const nextHearing = overview?.hearings?.items?.[0]
  const tasks = overview?.tasks
  return (
    <section className="client-work-summary" aria-label="Client work summary">
      <button className={`client-work-card ${Number(billing?.overdue_invoices) ? 'is-overdue' : ''}`} onClick={() => onOpen('Billing')} type="button">
        <Receipt size={18} /><span>Outstanding</span>
        <strong>{overview ? money(billing.outstanding_amount) : '…'}</strong>
        <small>{billing && Number(billing.overdue_invoices) ? `${money(billing.overdue_amount)} overdue` : 'Nothing overdue'}</small>
      </button>
      <button className="client-work-card" onClick={() => onOpen('Hearings')} type="button">
        <CalendarDays size={18} /><span>Next hearing</span>
        <strong>{nextHearing ? formatPakistanDayDate(nextHearing.hearing_datetime) : overview ? 'None scheduled' : '…'}</strong>
        <small>{nextHearing ? [formatPakistanTime(nextHearing.hearing_datetime), nextHearing.court_forum].filter(Boolean).join(' · ') : ' '}</small>
      </button>
      <button className={`client-work-card ${Number(tasks?.overdue) ? 'is-overdue' : ''}`} onClick={() => onOpen('Tasks')} type="button">
        <CheckCircle2 size={18} /><span>Open tasks</span>
        <strong>{overview ? tasks.count : '…'}</strong>
        <small>{tasks && Number(tasks.overdue) ? `${tasks.overdue} overdue` : 'None overdue'}</small>
      </button>
      <button className="client-work-card" onClick={() => onOpen('Documents')} type="button">
        <FileText size={18} /><span>Documents</span>
        <strong>{overview ? overview.documents.count : '…'}</strong>
        <small>In Briefcase folders</small>
      </button>
    </section>
  )
}

export function ClientHearingsTab({ overview, loading }) {
  const items = overview?.hearings?.items || []
  return (
    <Section empty="No upcoming hearings for this client." hasItems={items.length > 0} loading={loading} subtitle="Upcoming court dates across this client's cases" title="Hearings">
      {items.map((hearing) => (
        <article key={hearing.id}>
          <div><strong>{formatPakistanDayDate(hearing.hearing_datetime)} · {formatPakistanTime(hearing.hearing_datetime)}</strong><p>{[hearing.case_title, hearing.court_forum, hearing.purpose].filter(Boolean).join(' · ')}</p></div>
          <Link className="secondary-button" to={`/court-deadlines/${hearing.id}/details`}>Open</Link>
        </article>
      ))}
    </Section>
  )
}

export function ClientTasksTab({ overview, loading }) {
  const items = overview?.tasks?.items || []
  return (
    <Section empty="No open tasks for this client." hasItems={items.length > 0} loading={loading} subtitle="Work still to do for this client" title="Open Tasks">
      {items.map((task) => (
        <article key={task.id}>
          <div><strong>{task.title || 'Untitled task'}</strong><p className={task.is_overdue ? 'is-overdue' : undefined}>{[task.is_overdue ? `Overdue · ${shortDate(task.due_date)}` : `Due ${shortDate(task.due_date)}`, task.priority, task.case_name].filter(Boolean).join(' · ')}</p></div>
          <Link className="secondary-button" to={`/calendar/new?task=${task.id}&mode=view`}>Open</Link>
        </article>
      ))}
    </Section>
  )
}

export function ClientDocumentsTab({ overview, loading, clientId }) {
  const items = overview?.documents?.items || []
  return (
    <Section
      action={<Link className="primary-button local-action-flow" to={`/documents/upload?clientId=${clientId}`}><Plus size={17} />Add Document</Link>}
      empty="No documents in Briefcase for this client or their cases."
      hasItems={items.length > 0}
      loading={loading}
      subtitle="Briefcase files for this client and their cases"
      title="Documents"
    >
      {items.map((document) => (
        <article key={document.id}>
          <div><strong>{document.name}</strong><p>{[document.folder_name, document.case_name, shortDate(document.created_at)].filter(Boolean).join(' · ')}</p></div>
          <Link className="secondary-button" to={`/documents/${document.folder_id}/${document.id}`}>Open</Link>
        </article>
      ))}
    </Section>
  )
}

export function ClientBillingTab({ overview, loading, clientId }) {
  const billing = overview?.billing
  const items = billing?.invoices || []
  return (
    <Section
      action={<Link className="primary-button local-action-flow" to={`/billing/new?clientId=${clientId}`}><Plus size={17} />Create Invoice</Link>}
      empty="No invoices for this client yet."
      hasItems={items.length > 0}
      loading={loading}
      subtitle={billing ? `Billed ${money(billing.total_billed)} · Paid ${money(billing.total_paid)} · Outstanding ${money(billing.outstanding_amount)}` : 'Invoices and balances'}
      title="Billing"
    >
      {items.map((invoice) => (
        <article key={invoice.id}>
          <div><strong>{invoice.invoice_number || `Invoice ${invoice.id}`} · {money(invoice.total_amount, invoice.currency)}</strong><p className={invoice.is_overdue ? 'is-overdue' : undefined}>{[invoice.is_overdue ? 'Overdue' : invoice.status, `Balance ${money(invoice.balance_amount, invoice.currency)}`, `Due ${shortDate(invoice.due_date)}`].join(' · ')}</p></div>
          <Link className="secondary-button" to={`/billing/detail?invoiceId=${invoice.id}&readonly=1`}>Open</Link>
        </article>
      ))}
    </Section>
  )
}
