import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import DateInput from '../../components/DateInput'
import Sym from '../../components/Sym'
import { exportInvoiceReportCsv } from '../../services/billingService'
import { Path } from '../briefcase/BriefcaseParts'
import { Snack } from '../case-management/CaseParts'
import { pakistanToday } from '../../utils/pakistanTime'
import { amountOnly, currenciesOf, fetchAllClients, isIssued, joinDots, ledgerEntries, loadBilling, money, plural, shortDate, useLoad } from '../clients/clientData'
import { EmptyState, Panel } from '../clients/ClientParts'
import { Field, Stat, StatSkeleton } from './BillingParts'
import { generateClientLedgerPdf } from './clientLedgerPdf'

const sum = (rows, key) => rows.reduce((total, row) => total + Number(row[key]), 0)

const Head = ({ children }) => <header className="cl-head"><div><Path steps={[['Billing & Invoices', '/billing']]}>Client ledger</Path><h1>Client ledger</h1><p>Every invoice and payment for one client, with a running balance.</p></div>{children}</header>

function Statement({ client, picker, params, setParam }) {
  const [busy, setBusy] = useState(false)
  const [snack, setSnack] = useState(null)
  const load = useLoad(() => loadBilling({ client: client.id }))
  const from = params.get('from') || ''
  const to = params.get('to') || ''
  const reference = params.get('case') || ''
  const badRange = Boolean(from && to && from > to)

  const all = (load.data || []).filter(isIssued)
  const cases = [...new Set(all.map((invoice) => invoice.case_reference).filter(Boolean))].sort()
  const invoices = all.filter((invoice) => !reference || invoice.case_reference === reference)
  const currencies = currenciesOf(all)
  const currency = currencies.includes(params.get('currency')) ? params.get('currency') : currencies[0]
  const entries = ledgerEntries(invoices, currency)
  const rows = badRange ? [] : entries.filter((row) => (!from || row.date >= from) && (!to || row.date <= to))
  const opening = from ? entries.filter((row) => row.date < from).at(-1)?.balance || 0 : 0
  const closing = rows.at(-1)?.balance ?? opening
  const billed = rows.filter((row) => row.debit)
  const paid = rows.filter((row) => row.credit)
  const overdue = invoices.filter((invoice) => invoice.currency === currency && invoice.is_overdue)
  const name = client.name
  const period = joinDots(rows.length || from || to ? `${from ? shortDate(from) : rows[0] ? shortDate(rows[0].date) : 'Start'} to ${to ? shortDate(to) : 'today'}` : '', reference, currency, 'oldest first')

  const table = [
    ...(from ? [[shortDate(from), 'Opening balance', '', '', '', amountOnly(opening)]] : []),
    ...rows.map((row) => [shortDate(row.date), row.text, row.reference || '—', row.debit ? amountOnly(row.debit) : '', row.credit ? amountOnly(row.credit) : '', amountOnly(row.balance)]),
    ['', 'Closing balance', '', amountOnly(sum(rows, 'debit')), amountOnly(sum(rows, 'credit')), amountOnly(closing)],
  ]
  const download = async (type) => {
    setBusy(true)
    try {
      if (type === 'csv') exportInvoiceReportCsv(`${name}-ledger.csv`, [[`Client ledger: ${name}`], [period], [], ['Date', 'Description', 'Reference', 'Debit', 'Credit', 'Balance'], ...table])
      else await generateClientLedgerPdf({ clientName: name, filterSummary: period, summaryCards: [['Billed', sum(rows, 'debit')], ['Received', sum(rows, 'credit')], ['Balance', closing]].map(([label, value]) => ({ label, value: money(value, currency) })), rows: rows.length ? table : [], footnote: 'Draft and void invoices are left out. Archived invoices stay in the ledger.' })
    } catch (error) { setSnack({ error: true, text: error.message || 'The file could not be made. Try again.' }) }
    setBusy(false)
  }

  return <>
    <Head><div className="cl-actions bl-downloads">
      <button className="lw-btn is-outline" disabled={!rows.length || busy} onClick={() => download('csv')} type="button"><Sym name="table_chart" size={20} />Download Excel (CSV)</button>
      <button className="lw-btn is-primary" disabled={!rows.length || busy} onClick={() => download('pdf')} type="button"><Sym name="download" size={20} />Download PDF</button>
    </div></Head>
    <div className="lw-stats">{!load.data ? [1, 2, 3, 4].map((key) => <StatSkeleton key={key} />) : <>
      <Stat detail={plural(billed.length, 'invoice')} label="Billed" value={money(sum(rows, 'debit'), currency)} />
      <Stat detail={plural(paid.length, 'payment')} label="Received" value={money(sum(rows, 'credit'), currency)} />
      <Stat detail={to ? `On ${shortDate(to)}` : 'Today'} label="Balance" value={money(closing, currency)} />
      <Stat alert={overdue.length > 0} detail={overdue.length ? `${plural(overdue.length, 'invoice')} past due today` : 'Nothing overdue'} label="Overdue" value={money(sum(overdue, 'balance_amount'), currency)} />
    </>}</div>
    <section className="lw-card bl-filters">
      {picker}
      <Field label="Case"><select onChange={(event) => setParam('case', event.target.value)} value={reference}><option value="">All cases</option>{cases.map((item) => <option key={item}>{item}</option>)}</select></Field>
      <Field label="From"><DateInput onChange={(event) => setParam('from', event.target.value)} value={from} /></Field>
      <Field error={badRange ? 'Must be after the first date' : ''} label="To"><DateInput onChange={(event) => setParam('to', event.target.value)} value={to} /></Field>
      {currencies.length > 1 && <Field label="Currency"><select onChange={(event) => setParam('currency', event.target.value)} value={currency}>{currencies.map((item) => <option key={item}>{item}</option>)}</select></Field>}
    </section>
    <Panel detail={load.data && period} empty={!rows.length && <EmptyState icon="receipt_long" title={all.length ? 'Nothing in these dates' : 'No invoices yet'}>{all.length ? 'Change the case or the dates to see more.' : 'Issued invoices and payments of this client appear here.'}</EmptyState>} load={load} title={`${name} · statement`}>
      <div className="cl-scroll"><table className="cl-table is-ledger">
        <thead><tr><th>Date</th><th>Description</th><th>Reference</th><th>Debit</th><th>Credit</th><th>Balance</th></tr></thead>
        <tbody>
          <tr><td>{shortDate(from || rows[0]?.date)}</td><td data-label="Description">Opening balance</td><td /><td /><td /><td data-label="Balance">{amountOnly(opening)}</td></tr>
          {rows.map((row) => <tr key={row.key}><td>{shortDate(row.date)}</td><td data-label="Description">{row.text}</td><td data-label="Reference">{row.reference || '—'}</td><td data-label="Debit">{row.debit ? amountOnly(row.debit) : '—'}</td><td className={row.credit ? 'is-good' : undefined} data-label="Credit">{row.credit ? amountOnly(row.credit) : '—'}</td><td data-label="Balance">{amountOnly(row.balance)}</td></tr>)}
        </tbody>
        <tfoot><tr><td>{shortDate(to || pakistanToday())}</td><td colSpan={2}>Closing balance</td><td data-label="Debit">{amountOnly(sum(rows, 'debit'))}</td><td data-label="Credit">{amountOnly(sum(rows, 'credit'))}</td><td data-label="Balance">{money(closing, currency)}</td></tr></tfoot>
      </table></div>
    </Panel>
    <Snack onClose={() => setSnack(null)} snack={snack} />
  </>
}

function ClientLedger() {
  const [params, setParams] = useSearchParams()
  const clients = useLoad(fetchAllClients)
  const id = params.get('client') || ''
  const setParam = (key, value) => setParams((current) => { const next = new URLSearchParams(current); if (value) next.set(key, value); else next.delete(key); return next }, { replace: true })
  const options = clients.data || []
  // An archived client is not in the list; the ledger still opens from a link.
  const client = id ? options.find((item) => String(item.id) === id) || (clients.data && { id, name: 'Archived client' }) : null
  const picker = <Field icon="person_search" label="Client"><select onChange={(event) => setParams(event.target.value ? { client: event.target.value } : {}, { replace: true })} value={id}><option value="">{clients.loading ? 'Loading clients…' : 'Choose a client'}</option>{options.map((item) => <option key={item.id} value={String(item.id)}>{item.name}</option>)}{client && !options.includes(client) && <option value={id}>{client.name}</option>}</select></Field>
  return (
    <section aria-label="Client ledger" className="lw-dash cl-page bf-page bl-page bl-ledger">
      {client ? <Statement client={client} key={id} params={params} picker={picker} setParam={setParam} />
        : <><Head /><section className="lw-card bl-filters">{picker}</section><section className="lw-card">{clients.error ? <EmptyState action={<button className="lw-btn is-tonal" onClick={clients.reload} type="button"><Sym name="refresh" size={20} />Try again</button>} icon="cloud_off" title="Couldn’t load your clients">Check your internet connection and try again.</EmptyState> : <EmptyState icon="account_balance_wallet" title="Choose a client">Their invoices and payments appear here, oldest first.</EmptyState>}</section></>}
    </section>
  )
}

export default ClientLedger
