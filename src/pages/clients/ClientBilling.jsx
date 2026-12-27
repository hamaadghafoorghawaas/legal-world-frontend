import { useState } from 'react'
import { Link } from 'react-router-dom'
import Sym from '../../components/Sym'
import { pakistanToday } from '../../utils/pakistanTime'
import { amountOnly, billingFigures, currenciesOf, isPayable, joinDots, ledgerEntries, money, plural, shortDate, yearOf } from './clientData'
import { EmptyState, MoreMenu, Panel, PillSelect, StatusChip } from './ClientParts'

function ClientBilling({ billing, client, onPay, onStatement }) {
  const invoices = billing.data || []
  const currencies = currenciesOf(invoices)
  const thisYear = yearOf(pakistanToday())
  const [currency, setCurrency] = useState('')
  const [year, setYear] = useState(thisYear)
  const shown = currencies.includes(currency) ? currency : currencies[0]
  const figures = billingFigures(invoices, shown, thisYear)
  const payable = invoices.filter((item) => item.currency === shown && isPayable(item))
  const overdue = payable.filter((item) => item.is_overdue)
  const owed = (items) => items.reduce((sum, item) => sum + Number(item.balance_amount), 0)

  const entries = ledgerEntries(invoices, shown)
  const years = [...new Set([thisYear, ...entries.map((entry) => yearOf(entry.date))])].sort().reverse()
  const rows = entries.filter((entry) => yearOf(entry.date) === year)
  const opening = entries.filter((entry) => yearOf(entry.date) < year).at(-1)?.balance || 0
  const closing = rows.at(-1)?.balance ?? opening
  const create = <Link className="lw-btn is-primary" to={`/billing/new?clientId=${client.id}`}><Sym name="add" size={20} />Create Invoice</Link>
  const first = overdue.at(-1) || payable.at(-1)
  const stats = [
    [`Billed (${thisYear})`, figures.billed, plural(figures.invoiceCount, 'invoice')],
    [`Paid (${thisYear})`, figures.paid, plural(figures.paymentCount, 'payment')],
    ['Outstanding', owed(payable), plural(payable.length, 'open invoice')],
    ['Overdue', owed(overdue), overdue.length ? plural(overdue.length, 'invoice') : 'Nothing overdue'],
  ]

  return <>
    {billing.data && <>
      {currencies.length > 1 && <PillSelect label="Currency" onChange={setCurrency} options={currencies.map((code) => [code, `Currency: ${code}`])} value={shown} />}
      <div className="lw-stats">{stats.map(([label, value, detail]) => <article className="lw-card lw-stat cl-stat" key={label}><div className="lw-stat-label">{label}</div><div className="lw-stat-value"><strong>{money(value, shown)}</strong></div><small className={label === 'Overdue' && overdue.length ? 'is-alert' : undefined}>{detail}</small></article>)}</div>
    </>}

    <Panel
      action={invoices.length > 0 && <div className="cl-actions">{first && <button className="lw-btn is-outline" onClick={(event) => onPay(first, event.currentTarget)} type="button"><Sym name="payments" size={20} />Record Payment</button>}{create}</div>}
      empty={!invoices.length && <EmptyState action={create} icon="receipt_long" title="No invoices yet">Create an invoice for this client to start the ledger.</EmptyState>}
      load={billing} title="Invoices"
    >
      <div className="cl-scroll"><table className="cl-table is-money">
        <thead><tr><th>Invoice</th><th className="cl-wide">Client</th><th>Case</th><th>Date</th><th>Due</th><th>Total</th><th>Paid</th><th>Balance</th><th>Status</th><th><span className="cl-hidden">Actions</span></th></tr></thead>
        <tbody>{invoices.filter((item) => item.currency === shown).map((item) => (
          <tr key={item.id}>
            <td><Link to={`/billing/detail?invoiceId=${item.id}`}>{item.invoice_number || `Invoice ${item.id}`}</Link>{item.is_archived && <small>Archived</small>}</td>
            <td className="cl-wide">{client.name}</td>
            <td data-label="Case">{item.case_reference || '—'}</td>
            <td data-label="Date">{shortDate(item.invoice_date)}</td>
            <td className={item.is_overdue ? 'is-alert' : undefined} data-label="Due">{shortDate(item.due_date)}</td>
            <td data-label="Total">{amountOnly(item.total_amount)}</td>
            <td data-label="Paid">{amountOnly(item.paid_amount)}</td>
            <td data-label="Balance">{amountOnly(item.balance_amount)}</td>
            <td data-label="Status"><StatusChip status={item.is_overdue ? 'Overdue' : item.status} /></td>
            <td><MoreMenu items={[{ label: 'Open invoice', icon: 'receipt_long', to: `/billing/detail?invoiceId=${item.id}` }, { label: 'Record payment', icon: 'payments', hidden: !isPayable(item), onClick: (trigger) => onPay(item, trigger) }]} label={`Actions for ${item.invoice_number || `invoice ${item.id}`}`} /></td>
          </tr>
        ))}</tbody>
      </table></div>
    </Panel>

    {entries.length > 0 && <Panel
      action={<div className="cl-actions"><PillSelect label="Ledger year" onChange={setYear} options={years.map((item) => [item, item])} value={year} /><button className="lw-btn is-tonal" onClick={(event) => onStatement(event.currentTarget)} type="button"><Sym name="download" size={20} />Download statement</button></div>}
      detail={joinDots('Invoices and payments in date order', shown)} title="Client ledger"
    >
      <div className="cl-scroll"><table className="cl-table is-ledger">
        <thead><tr><th>Date</th><th>Description</th><th>Reference</th><th>Debit</th><th>Credit</th><th>Balance</th></tr></thead>
        <tbody>
          <tr><td>{shortDate(`${year}-01-01`)}</td><td data-label="Description">Opening balance</td><td /><td /><td /><td data-label="Balance">{amountOnly(opening)}</td></tr>
          {rows.map((row) => <tr key={row.key}><td>{shortDate(row.date)}</td><td data-label="Description">{row.text}</td><td data-label="Reference">{row.reference || '—'}</td><td data-label="Debit">{row.debit ? amountOnly(row.debit) : '—'}</td><td className={row.credit ? 'is-good' : undefined} data-label="Credit">{row.credit ? amountOnly(row.credit) : '—'}</td><td data-label="Balance">{amountOnly(row.balance)}</td></tr>)}
        </tbody>
        <tfoot><tr><td colSpan={5}>Closing balance</td><td>{money(closing, shown)}</td></tr></tfoot>
      </table></div>
    </Panel>}
  </>
}

export default ClientBilling
