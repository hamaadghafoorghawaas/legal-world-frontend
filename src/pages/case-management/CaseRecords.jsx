import { useState } from 'react'
import { Link } from 'react-router-dom'
import Sym from '../../components/Sym'
import { formatPakistanTime, pakistanToday } from '../../utils/pakistanTime'
import { PaymentReminderModal } from '../billing/PaymentReminder'
import { currenciesOf, isIssued, isPayable, joinDots, money, plural, shortDate } from '../clients/clientData'
import { EmptyState, Panel, PillSelect, StatusChip, Timeline } from '../clients/ClientParts'
import { BillingChart } from '../dashboard/DashboardCharts'
import { dayLabel, fetchHistory, HISTORY_TYPES, historyIcon, historyTab, historyType } from './caseData'
import { Chips, TabHead } from './CaseParts'

/* ---------- Billing ---------- */

const sum = (items, field) => items.reduce((total, item) => total + Number(item[field] || 0), 0)
function lastMonths(count) {
  const [year, month] = pakistanToday().split('-').map(Number)
  return Array.from({ length: count }, (_, index) => new Date(Date.UTC(year, month - count + index, 1)).toISOString().slice(0, 7))
}

export function CaseBilling({ item, billing }) {
  const [currency, setCurrency] = useState('')
  const [reminding, setReminding] = useState(null)
  const all = billing.data || []
  const currencies = currenciesOf(all)
  const shown = currencies.includes(currency) ? currency : currencies[0]
  const invoices = all.filter((invoice) => invoice.currency === shown)
  const issued = invoices.filter(isIssued)
  const open = invoices.filter(isPayable).sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)))
  const payments = issued.flatMap((invoice) => invoice.payments).sort((a, b) => String(b.payment_date).localeCompare(String(a.payment_date)))
  const [billed, paid, owed] = [sum(issued, 'total_amount'), sum(issued, 'paid_amount'), sum(open, 'balance_amount')]
  const percent = billed ? Math.min(100, Math.round((paid / billed) * 100)) : 0
  const months = lastMonths(4).map((month) => ({ month, billed: sum(issued.filter((invoice) => String(invoice.invoice_date).startsWith(month)), 'total_amount'), collected: sum(payments.filter((payment) => String(payment.payment_date).startsWith(month)), 'amount') }))
  const next = open[0]
  const query = new URLSearchParams({ clientId: item.client || '', caseReference: item.case_no || item.case_number || item.name })
  const create = <Link className="lw-btn is-primary" to={`/billing/new?${query}`}><Sym name="add" size={20} />Create Invoice</Link>
  const stats = [
    ['Billed', 'receipt_long', billed, plural(issued.length, 'invoice')],
    ['Paid', 'check_circle', paid, billed ? `${percent}% collected` : 'Nothing billed yet'],
    ['Outstanding', 'account_balance_wallet', owed, next ? `${next.is_overdue ? 'Overdue since' : 'Due'} ${shortDate(next.due_date)}` : 'Nothing due'],
  ]

  return <>
    <TabHead detail={billing.data ? joinDots(plural(invoices.length, 'invoice'), payments[0] && `last payment ${shortDate(payments[0].payment_date)}`) : 'Invoices and payments for this case'} title="Billing">
      {currencies.length > 1 && <PillSelect label="Currency" onChange={setCurrency} options={currencies.map((code) => [code, `Currency: ${code}`])} value={shown} />}{create}
    </TabHead>
    {all.length > 0 && <>
      <div className="lw-stats cs-three">{stats.map(([label, icon, value, detail]) => <article className="lw-card lw-stat cl-stat" key={label}><div className="lw-stat-label"><i><Sym name={icon} size={20} /></i>{label}</div><div className="lw-stat-value"><strong>{money(value, shown)}</strong></div><small className={label === 'Outstanding' && next?.is_overdue ? 'is-alert' : undefined}>{detail}</small></article>)}</div>
      <div className="cs-money">
        {shown === 'PKR' && <section className="lw-card cs-chart"><header className="lw-card-head"><div><h2>Billed vs Paid</h2><p>Last 4 months · PKR</p></div><ul className="cs-legend"><li className="is-billed"><i />Billed</li><li className="is-collected"><i />Paid</li></ul></header><BillingChart rows={months} /></section>}
        <section className="lw-card cs-collection">
          <h2>Collection</h2><p>{money(paid, shown)} of {money(billed, shown)} received</p>
          <div aria-label={`${percent}% paid`} className="cs-bar" role="img"><i style={{ width: `${percent}%` }} /></div>
          <p className="cs-split"><b>{percent}% paid</b><span>{money(owed, shown)} outstanding</span></p>
          <dl>
            <div><dt>Next due</dt><dd>{next ? joinDots(next.invoice_number, money(next.balance_amount, shown), shortDate(next.due_date)) : 'Nothing due'}</dd></div>
            <div><dt>Last payment</dt><dd>{payments[0] ? joinDots(money(payments[0].amount, shown), shortDate(payments[0].payment_date), payments[0].method) : 'No payment yet'}</dd></div>
          </dl>
          {next && <button className="lw-btn is-tonal cs-full" onClick={(event) => setReminding({ id: next.id, trigger: event.currentTarget })} type="button"><Sym name="notifications" size={20} />Send payment reminder</button>}
        </section>
      </div>
    </>}
    <Panel empty={!all.length && <EmptyState action={create} icon="receipt_long" title="No invoices yet">Create an invoice to track what is billed, paid and still due for this case.</EmptyState>} load={billing} title="Invoices">
      <ul className="cs-list">{invoices.map((invoice) => (
        <li key={invoice.id}>
          <span className="lw-file-icon"><Sym name="receipt_long" size={20} /></span>
          <span className="cs-main"><b>{invoice.invoice_number || `Invoice ${invoice.id}`}</b><small className={invoice.is_overdue ? 'is-alert' : undefined}>{joinDots(`Issued ${shortDate(invoice.invoice_date)}`, invoice.due_date && `Due ${shortDate(invoice.due_date)}`, invoice.is_archived && 'Archived')}</small></span>
          <span className="cs-amount"><b>{money(invoice.total_amount, shown)}</b>{isPayable(invoice) && Number(invoice.paid_amount) > 0 && <small>{money(invoice.balance_amount, shown)} left</small>}</span>
          <span className="cs-tags"><StatusChip status={invoice.is_overdue ? 'Overdue' : invoice.status || 'Draft'} /></span>
          <span className="cs-row-actions"><Link className="lw-btn is-text" to={`/billing/detail?invoiceId=${invoice.id}`}><Sym name="open_in_new" size={20} />Open</Link></span>
        </li>
      ))}</ul>
    </Panel>
    {reminding && <PaymentReminderModal invoiceId={reminding.id} onClose={() => setReminding(null)} onSuccess={billing.reload} />}
  </>
}

/* ---------- History ---------- */

export function CaseHistory({ item, history, onOpen }) {
  const [type, setType] = useState('All')
  const [text, setText] = useState('')
  const [older, setOlder] = useState({ items: [], page: 1, more: null })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const first = history.data?.items || []
  // New entries push older ones down a page, so one can arrive twice.
  const entries = [...first, ...older.items.filter((entry) => !first.some((known) => known.id === entry.id))]
  const search = text.trim().toLowerCase()
  const shown = entries.filter((entry) => (type === 'All' || historyType(entry.action) === type) && `${entry.description} ${entry.actor_name || ''}`.toLowerCase().includes(search))
  const days = [...new Set(shown.map((entry) => dayLabel(entry.created_at)))]
  const hasMore = older.more ?? history.data?.more
  const loadMore = async () => {
    setBusy(true)
    setError(false)
    try {
      const next = await fetchHistory(item.id, older.page + 1)
      setOlder({ items: [...older.items, ...next.items.filter((entry) => !older.items.some((known) => known.id === entry.id))], page: older.page + 1, more: next.more })
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }
  const all = () => { setType('All'); setText('') }
  return <>
    <TabHead detail={type === 'All' ? 'All changes to this case, newest first' : `Filtered by ${type}`} title="History">
      <label className="cl-search cs-wide-search"><Sym name="search" size={20} /><input aria-label="Search activity" onChange={(event) => setText(event.target.value)} placeholder="Search activity" type="search" value={text} /></label>
    </TabHead>
    <Chips label="Show activity" onPick={setType} options={['All', ...HISTORY_TYPES]} value={type} />
    <Panel
      className="cs-history" load={history} title="Activity"
      empty={!shown.length && <EmptyState action={(type !== 'All' || search) && <button className="lw-btn is-tonal" onClick={all} type="button">Show all activity</button>} icon="history" title={entries.length ? 'No activity here' : 'No activity yet'}>{search ? 'Try another word.' : `${type === 'All' ? 'Changes' : type} for this case will appear here.`}</EmptyState>}
    >
      {days.map((day) => <section key={day}><h3 className="cl-group">{day}</h3><Timeline items={shown.filter((entry) => dayLabel(entry.created_at) === day).map((entry) => {
        const tab = historyTab(entry.action)
        return { key: entry.id, icon: historyIcon(entry.action), title: entry.description, meta: <>{joinDots(formatPakistanTime(entry.created_at), entry.actor_name || 'System')}{tab !== 'Overview' && <> · <button className="lw-link" onClick={() => onOpen(tab)} type="button">Open {tab.toLowerCase()}</button></>}</> }
      })} /></section>)}
    </Panel>
    {error && <p className="is-alert" role="alert">Older activity could not be loaded. Try again.</p>}
    {hasMore && <button className="lw-btn is-tonal cs-more" disabled={busy} onClick={loadMore} type="button">{busy ? 'Loading…' : 'Show older activity'}</button>}
  </>
}
