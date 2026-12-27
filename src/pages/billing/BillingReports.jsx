import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import DateInput from '../../components/DateInput'
import Sym from '../../components/Sym'
import { BILLING_UPDATED_EVENT, exportInvoiceReportCsv, fetchInvoiceSummary, fetchLiveInvoiceReport } from '../../services/billingService'
import { pakistanToday } from '../../utils/pakistanTime'
import { Path } from '../briefcase/BriefcaseParts'
import { fetchCases, typeLabel } from '../case-management/caseData'
import { Snack } from '../case-management/CaseParts'
import { amountOnly, currenciesOf, isPayable, money, plural, shortDate, useLoad } from '../clients/clientData'
import { EmptyState, MoreMenu, Panel, Tabs } from '../clients/ClientParts'
import { BillingChart } from '../dashboard/DashboardCharts'
import { compactNumber } from '../dashboard/dashboardData'
import { daysBetween } from './billingData'
import { Field, InvoiceChip, Stat, StatSkeleton } from './BillingParts'
import { generateBillingReportPdf } from './billingReportPdf'
import PaymentReminderModal from './PaymentReminder'

const TABS = [['overview', 'Overview'], ['revenue', 'Revenue'], ['outstanding', 'Outstanding & Aging'], ['client', 'Client-wise'], ['case', 'Case-wise']]
const AGES = ['0–30 days', '31–60 days', '61–90 days', '90+ days']
const TOP = 5
const sum = (rows, key) => rows.reduce((total, row) => total + Number(row[key] || 0), 0)
const share = (part, whole) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : '—')

/** Invoices grouped by client or case, the most billed first. */
function groupBy(invoices, keyOf) {
  const groups = new Map()
  invoices.forEach((invoice) => {
    const name = keyOf(invoice)
    const group = groups.get(name) || { name, count: 0, billed: 0, paid: 0, owed: 0, ages: [0, 0, 0, 0, 0] }
    group.count += 1
    group.billed += Number(invoice.total_amount)
    group.paid += Number(invoice.paid_amount)
    group.owed += invoice.owed
    group.ages[invoice.age + 1] += invoice.owed
    groups.set(name, group)
  })
  return [...groups.values()].sort((a, b) => b.billed - a.billed || a.name.localeCompare(b.name))
}

/** Horizontal bars: { name, value, tone }. Each one has its name and value next to it. */
function Bars({ rows, currency }) {
  const max = Math.max(...rows.map((row) => row.value), 1)
  return <ul className="bl-hbars">{rows.map((row) => (
    <li key={row.name} title={`${row.name}: ${money(row.value, currency)}`}><span>{row.name}</span><b>{currency} {compactNumber(row.value)}</b><div><i className={row.tone} style={{ width: row.value ? `max(4px, ${(row.value / max) * 100}%)` : 0 }} /></div></li>
  ))}</ul>
}

/** Upright bars, one for each age, with the amount on top. */
function AgeColumns({ rows, currency }) {
  const max = Math.max(...rows.map((row) => row.value), 1)
  return <>
    <ul className="bl-columns">{rows.map((row) => (
      <li key={row.name} title={`${row.name}: ${money(row.value, currency)}`}><div><b>{currency} {compactNumber(row.value)}</b><i className={row.tone} style={{ height: row.value ? `max(4px, ${(row.value / max) * 82}%)` : 0 }} /></div><span>{row.name}</span></li>
    ))}</ul>
    <p className="lw-totals bl-legend">{rows.map((row) => <span key={row.name}><i className={row.tone} />{row.name}</span>)}</p>
  </>
}

function TypeDonut({ rows, total, currency }) {
  const around = 2 * Math.PI * 60
  return (
    <div className="lw-donut bl-donut">
      <svg aria-label={rows.map((row) => `${row.name} ${share(row.value, total)}`).join(', ')} height="136" role="img" viewBox="0 0 136 136" width="136">
        {rows.map((row, index) => {
          const length = (row.value / total) * around
          const offset = (sum(rows.slice(0, index), 'value') / total) * around
          return <circle className={row.tone} cx="68" cy="68" key={row.name} r="60" strokeDasharray={`${Math.max(length - (rows.length > 1 ? 2.5 : 0), 1)} ${around}`} strokeDashoffset={-offset} transform="rotate(-90 68 68)"><title>{`${row.name}: ${money(row.value, currency)}`}</title></circle>
        })}
        <text className="is-total" x="68" y="71">{compactNumber(total)}</text><text x="68" y="90">{currency}</text>
      </svg>
      <ul>{rows.map((row) => <li className={row.tone} key={row.name}><i /><span>{row.name}</span><strong>{share(row.value, total)}</strong></li>)}</ul>
    </div>
  )
}

/** columns: [heading, cell(row), isNumber, extraClass]. */
function Table({ columns, rows, rowKey, note }) {
  const [size, setSize] = useState(50)
  return <>
    <div className="cl-scroll"><table className="cl-table bl-report">
      <thead><tr>{columns.map(([heading, , number]) => <th className={number ? 'is-number' : undefined} key={heading}>{heading}</th>)}</tr></thead>
      <tbody>{rows.slice(0, size).map((row) => <tr key={rowKey(row)}>{columns.map(([heading, cell, number, tone], index) => <td className={`${number ? 'is-number' : ''} ${tone || ''}`} data-label={index ? heading : undefined} key={heading}>{cell(row)}</td>)}</tr>)}</tbody>
    </table></div>
    {rows.length > size && <button className="lw-btn is-tonal bl-foot" onClick={() => setSize(size + 100)} type="button">Show more ({rows.length - size} left)</button>}
    {note && <p className="bl-foot">{note}</p>}
  </>
}

function BillingReports() {
  const [tab, setTab] = useState('overview')
  const [filters, setFilters] = useState({ from: '', to: '', client: '', case: '', currency: '' })
  const [reminding, setReminding] = useState(false)
  const [busy, setBusy] = useState(false)
  const [snack, setSnack] = useState(null)
  // One request has every issued invoice with its payments, so the filters work without waiting.
  const load = useLoad(() => Promise.all([fetchLiveInvoiceReport(), fetchInvoiceSummary(), Promise.all([fetchCases(false), fetchCases(true)]).then((lists) => lists.flat()).catch(() => null)]))
  const { reload } = load
  useEffect(() => { window.addEventListener(BILLING_UPDATED_EVENT, reload); return () => window.removeEventListener(BILLING_UPDATED_EVENT, reload) }, [reload])

  const [report, summary, cases] = load.data || []
  const today = pakistanToday()
  const asOf = filters.to || today
  const badRange = Boolean(filters.from && filters.to && filters.from > filters.to)
  const set = (change) => setFilters((current) => ({ ...current, ...change }))

  const everything = useMemo(() => report?.invoices || [], [report])
  const currencies = currenciesOf(everything)
  const currency = currencies.includes(filters.currency) ? filters.currency : currencies[0]
  const typeOf = useMemo(() => {
    const types = new Map()
    ;(cases || []).forEach((item) => [item.case_no, item.name].filter(Boolean).forEach((key) => types.set(key, typeLabel(item.case_type) || 'Other')))
    return (invoice) => (invoice.case_reference ? types.get(invoice.case_reference) || 'Other' : 'No case')
  }, [cases])

  const clients = [...new Map(everything.map((invoice) => [String(invoice.client), invoice.client_name])).entries()].sort((a, b) => a[1].localeCompare(b[1]))
  const references = [...new Set(everything.filter((invoice) => !filters.client || String(invoice.client) === filters.client).map((invoice) => invoice.case_reference).filter(Boolean))].sort()
  const inDates = (date) => (!filters.from || date >= filters.from) && (!filters.to || date <= filters.to)
  const matching = everything.filter((invoice) => invoice.currency === currency && (!filters.client || String(invoice.client) === filters.client) && (!filters.case || invoice.case_reference === filters.case))
    .map((invoice) => {
      const late = daysBetween(invoice.due_date, asOf)
      return { ...invoice, late: Math.max(0, late), owed: isPayable(invoice) ? Number(invoice.balance_amount) : 0, age: late <= 0 ? -1 : late <= 30 ? 0 : late <= 60 ? 1 : late <= 90 ? 2 : 3 }
    })
  const invoices = matching.filter((invoice) => inDates(invoice.invoice_date))
  const payments = matching.flatMap((invoice) => invoice.payments.map((payment) => ({ ...payment, invoice }))).filter((payment) => inDates(payment.payment_date)).sort((a, b) => b.payment_date.localeCompare(a.payment_date) || b.id - a.id)
  const billed = sum(invoices, 'total_amount')
  const collected = sum(payments, 'amount')
  const open = invoices.filter((invoice) => invoice.owed > 0).sort((a, b) => a.due_date.localeCompare(b.due_date))
  const overdue = open.filter((invoice) => invoice.late > 0)
  const byClient = groupBy(invoices, (invoice) => invoice.client_name)
  const byCase = groupBy(invoices, (invoice) => invoice.case_reference || 'Not linked')

  // The six months up to the last date asked for.
  const [year, month] = asOf.split('-').map(Number)
  const months = Array.from({ length: 6 }, (_, index) => new Date(Date.UTC(year, month - 6 + index, 1)).toISOString().slice(0, 7))
  const trend = months.map((key) => ({ month: key, billed: sum(invoices.filter((invoice) => invoice.invoice_date.startsWith(key)), 'total_amount'), collected: sum(payments.filter((payment) => payment.payment_date.startsWith(key)), 'amount') }))
  // Colors come from the unfiltered order, so a type keeps its color when the filters change.
  const ranked = [...everything.reduce((map, invoice) => map.set(typeOf(invoice), (map.get(typeOf(invoice)) || 0) + Number(invoice.paid_amount)), new Map()).entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name).filter((name) => name !== 'Other')
  const types = [...ranked.slice(0, 5), 'Other'].map((name, index, names) => ({ name, tone: name === 'Other' ? 'is-other' : `is-t${index + 1}`, value: sum(payments.filter((payment) => (names.includes(typeOf(payment.invoice)) ? typeOf(payment.invoice) : 'Other') === name), 'amount') })).filter((row) => row.value > 0)

  const cash = (key) => (row) => amountOnly(row[key])
  const invoiceLink = (invoice) => <Link to={`/billing/detail?invoiceId=${invoice.id}`}>{invoice.invoice_number}</Link>
  const groupColumns = (label) => [[label, (row) => row.name], ['Invoices', (row) => row.count, true], ['Billed', cash('billed'), true], ['Collected', cash('paid'), true, 'is-good'], ['Outstanding', cash('owed'), true], ['Collection rate', (row) => share(row.paid, row.billed), true]]

  // The file has the same rows as the PDF of that tab.
  const csv = {
    overview: () => [['Invoice', 'Client', 'Case', 'Total', 'Received', 'Balance', 'Status'], ...invoices.map((item) => [item.invoice_number, item.client_name, item.case_reference || '—', amountOnly(item.total_amount), amountOnly(item.paid_amount), amountOnly(item.owed), item.status])],
    revenue: () => [['Payment Date', 'Invoice', 'Client', 'Case', 'Method', 'Received'], ...payments.map((item) => [shortDate(item.payment_date), item.invoice.invoice_number, item.invoice.client_name, item.invoice.case_reference || '—', item.payment_method || '—', amountOnly(item.amount)])],
    outstanding: () => [['Invoice', 'Client', 'Case', 'Due Date', 'Days Overdue', 'Balance'], ...open.map((item) => [item.invoice_number, item.client_name, item.case_reference || '—', shortDate(item.due_date), item.late, amountOnly(item.owed)])],
    client: () => [['Client', 'Invoices', 'Total Billed', 'Total Received', 'Outstanding'], ...byClient.map((row) => [row.name, row.count, amountOnly(row.billed), amountOnly(row.paid), amountOnly(row.owed)])],
    case: () => [['Case', 'Invoices', 'Total Billed', 'Total Received', 'Outstanding'], ...byCase.map((row) => [row.name, row.count, amountOnly(row.billed), amountOnly(row.paid), amountOnly(row.owed)])],
  }
  const download = async (type) => {
    setBusy(true)
    try {
      if (type === 'csv') {
        const rows = csv[tab]()
        if (rows.length < 2) setSnack({ text: 'There are no rows to download with these filters.' })
        else exportInvoiceReportCsv(`legalworld-${tab}-report.csv`, [[`Amounts in ${currency}`], ...rows])
      } else {
        const asked = await fetchLiveInvoiceReport({ date_from: filters.from, date_to: filters.to, client_id: filters.client, case_reference: filters.case, currency: currencies.length > 1 ? currency : '' })
        await generateBillingReportPdf(asked, { activeTab: tab, filters: { from: filters.from, to: filters.to, client: clients.find(([key]) => key === filters.client)?.[1], caseName: filters.case } })
      }
    } catch (error) { setSnack({ error: true, text: error.message || 'The report could not be downloaded. Try again.' }) }
    setBusy(false)
  }

  const none = <p className="bl-none">Nothing with these filters.</p>
  const chartMenu = <MoreMenu items={[{ label: 'Download CSV / Excel', icon: 'table_chart', onClick: () => download('csv') }, { label: 'Download PDF', icon: 'download', onClick: () => download('pdf') }]} label="Chart actions" />
  const monthly = <section className="lw-card"><header className="lw-card-head"><div><h2>Billed vs collected</h2><p>{currency} · 6 months to {shortDate(asOf)}</p></div>{chartMenu}</header>{trend.some((row) => row.billed || row.collected) ? <><BillingChart rows={trend} /><p className="lw-totals bl-legend"><span className="is-billed"><i />Billed</span><span className="is-collected"><i />Collected</span></p></> : none}</section>
  const ages = <section className="lw-card"><header className="lw-card-head"><div><h2>Outstanding by age</h2><p>Days past the due date, on {shortDate(asOf)}</p></div>{chartMenu}</header>{overdue.length ? <AgeColumns currency={currency} rows={AGES.map((name, index) => ({ name, tone: `is-age${index + 1}`, value: sum(overdue.filter((invoice) => invoice.age === index), 'owed') }))} /> : <p className="bl-none">Nothing is overdue.</p>}</section>
  const top = (title, key) => { const rows = byClient.filter((row) => row[key] > 0).sort((a, b) => b[key] - a[key]).slice(0, TOP); return <section className="lw-card"><header className="lw-card-head"><div><h2>{title}</h2><p>{currency}</p></div>{chartMenu}</header>{rows.length ? <Bars currency={currency} rows={rows.map((row) => ({ name: row.name, value: row[key] }))} /> : none}</section> }
  const donut = <section className="lw-card"><header className="lw-card-head"><div><h2>Revenue by case type</h2><p>Payments received</p></div>{chartMenu}</header>{types.length ? (cases ? <TypeDonut currency={currency} rows={types} total={sum(types, 'value')} /> : <p className="bl-none">Your cases could not be loaded.</p>) : none}</section>

  const methods = [...payments.reduce((map, payment) => map.set(payment.payment_method || 'Other', (map.get(payment.payment_method || 'Other') || 0) + Number(payment.amount)), new Map())].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
  const charts = { overview: [monthly, ages, donut, top('Top clients by billing', 'billed')], revenue: [monthly, donut], outstanding: [ages, top('Who owes the most', 'owed')] }[tab] || []
  if (tab === 'revenue' && methods.length > 1) charts.push(<section className="lw-card"><header className="lw-card-head"><div><h2>Collected by method</h2><p>{currency}</p></div>{chartMenu}</header><Bars currency={currency} rows={methods} /></section>)

  const archived = <Stat detail={plural(summary?.archived_unpaid_invoices || 0, 'archived invoice')} icon="archive" key="archived" label="Archived unpaid" value={money(summary?.archived_unpaid_amount)} />
  const stats = tab === 'outstanding' ? [
    <Stat detail={plural(open.length, 'invoice')} icon="account_balance_wallet" key="1" label="Outstanding" value={money(sum(open, 'owed'), currency)} />,
    <Stat detail={plural(open.length - overdue.length, 'invoice')} icon="schedule" key="2" label="Not yet due" value={money(sum(open, 'owed') - sum(overdue, 'owed'), currency)} />,
    <Stat alert={overdue.length > 0} detail={overdue.length ? `${plural(overdue.length, 'invoice')} · avg ${plural(Math.round(sum(overdue, 'late') / overdue.length), 'day')}` : 'Nothing overdue'} icon="schedule" key="3" label="Overdue" value={money(sum(overdue, 'owed'), currency)} />, archived,
  ] : [
    <Stat detail={plural(invoices.length, 'invoice')} icon="receipt_long" key="1" label="Total billed" value={money(billed, currency)} />,
    <Stat detail={billed ? `${share(collected, billed)} of billed` : plural(payments.length, 'payment')} icon="payments" key="2" label="Collected" value={money(collected, currency)} />,
    <Stat detail={plural(open.length, 'unpaid invoice')} icon="account_balance_wallet" key="3" label="Outstanding" value={money(sum(open, 'owed'), currency)} />, archived,
  ]

  const empty = <EmptyState icon="bar_chart" title="No records with these filters">Try wider dates or another client.</EmptyState>
  const tables = {
    overview: () => <Panel action={byClient.length > TOP && <button className="lw-btn is-text" onClick={() => setTab('client')} type="button"><Sym name="arrow_forward" size={20} />See all clients</button>} detail={`${currency} · most billed first`} empty={!byClient.length && empty} title="Top clients"><Table columns={groupColumns('Client')} rowKey={(row) => row.name} rows={byClient.slice(0, TOP)} /></Panel>,
    revenue: () => <Panel detail={`${currency} · ${plural(payments.length, 'payment')}, newest first`} empty={!payments.length && empty} title="Payments received"><Table columns={[['Date', (row) => shortDate(row.payment_date)], ['Invoice', (row) => invoiceLink(row.invoice)], ['Client', (row) => row.invoice.client_name], ['Case', (row) => row.invoice.case_reference || '—'], ['Method', (row) => row.payment_method || '—'], ['Received', cash('amount'), true, 'is-good']]} rowKey={(row) => row.id} rows={payments} /></Panel>,
    outstanding: () => <>
      <Panel action={overdue.length > 0 && <button className="lw-btn is-tonal" onClick={() => setReminding(true)} type="button"><Sym name="notifications_active" size={20} />Remind all overdue</button>} detail={`${currency} · on ${shortDate(asOf)}`} empty={!open.length && <EmptyState icon="task_alt" title="Nothing outstanding">Every invoice in these filters is paid.</EmptyState>} title="Aging by client"><Table columns={[['Client', (row) => row.name], ...['Not due', '0–30', '31–60', '61–90', '90+'].map((label, index) => [label, (row) => (row.ages[index] ? amountOnly(row.ages[index]) : '—'), true]), ['Total', cash('owed'), true]]} rowKey={(row) => row.name} rows={byClient.filter((row) => row.owed > 0).sort((a, b) => b.owed - a.owed)} /></Panel>
      {open.length > 0 && <Panel detail="Oldest due date first" title="Open invoices"><Table columns={[['Invoice', invoiceLink], ['Client', (row) => row.client_name], ['Case', (row) => row.case_reference || '—'], ['Due', (row) => shortDate(row.due_date)], ['Status', (row) => <InvoiceChip status={row.late ? 'Overdue' : row.status} />], ['Days overdue', (row) => row.late || '—', true], ['Balance', cash('owed'), true]]} rowKey={(row) => row.id} rows={open} /></Panel>}
    </>,
    client: () => <Panel detail={`${currency} · ${plural(byClient.length, 'client')}`} empty={!byClient.length && empty} title="All clients"><Table columns={groupColumns('Client')} note="Collected here is what was paid on the invoices listed." rowKey={(row) => row.name} rows={byClient} /></Panel>,
    case: () => <Panel detail={`${currency} · ${plural(byCase.length, 'case')}`} empty={!byCase.length && empty} title="All cases"><Table columns={groupColumns('Case')} note="Collected here is what was paid on the invoices listed." rowKey={(row) => row.name} rows={byCase} /></Panel>,
  }
  const changed = Object.values(filters).some(Boolean)

  return (
    <section aria-label="Billing reports" className="lw-dash cl-page bf-page bl-page bl-reports">
      <header className="cl-head">
        <div><Path steps={[['Billing & Invoices', '/billing']]}>Reports</Path><h1>Reports & Financial Analytics</h1><p>Billed, collected and outstanding at a glance. Filters apply to every chart and table.</p></div>
        <div className="cl-actions"><button className="lw-btn is-outline" disabled={!load.data || busy || badRange} onClick={() => download('csv')} type="button"><Sym name="table_chart" size={20} />Download CSV / Excel</button><button className="lw-btn is-primary" disabled={!load.data || busy || badRange} onClick={() => download('pdf')} type="button"><Sym className={busy ? 'lw-spin' : ''} name={busy ? 'progress_activity' : 'download'} size={20} />Download PDF</button></div>
      </header>

      <section className="lw-card bl-filters">
        <Field label="Date from"><DateInput onChange={(event) => set({ from: event.target.value })} value={filters.from} /></Field>
        <Field error={badRange ? 'Must be after the first date' : ''} label="Date to"><DateInput onChange={(event) => set({ to: event.target.value })} value={filters.to} /></Field>
        <Field label="Client"><select onChange={(event) => set({ client: event.target.value, case: '' })} value={filters.client}><option value="">All clients</option>{clients.map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></Field>
        <Field label="Case"><select onChange={(event) => set({ case: event.target.value })} value={filters.case}><option value="">All cases</option>{references.map((name) => <option key={name}>{name}</option>)}</select></Field>
        {currencies.length > 1 && <Field label="Currency"><select onChange={(event) => set({ currency: event.target.value })} value={currency}>{currencies.map((name) => <option key={name}>{name}</option>)}</select></Field>}
        <button className="lw-btn is-text" disabled={!changed} onClick={() => setFilters({ from: '', to: '', client: '', case: '', currency: '' })} type="button"><Sym name="refresh" size={20} />Reset</button>
      </section>

      <Tabs className="cl-detail-tabs" label="Reports" onChange={setTab} tabs={TABS} value={tab} />

      {load.error ? <section className="lw-card"><EmptyState action={<button className="lw-btn is-tonal" onClick={reload} type="button"><Sym name="refresh" size={20} />Try again</button>} icon="cloud_off" title="We couldn’t load your reports">Check your internet connection and try again. Nothing was lost.</EmptyState></section>
        : !load.data ? <><div className="lw-stats">{[1, 2, 3, 4].map((key) => <StatSkeleton key={key} />)}</div><div aria-label="Loading reports" className="bl-charts" role="status">{[1, 2, 3, 4].map((key) => <div className="lw-card lw-skeleton-card bl-chart-skeleton" key={key}><b /><b /></div>)}</div></>
          : badRange ? <section className="lw-card"><EmptyState icon="calendar_month" title="Check the dates">“Date from” must be before “Date to”.</EmptyState></section>
            : <>
              <div className="lw-stats">{stats}</div>
              {charts.length > 0 && <div className="bl-charts">{charts.map((chart, index) => <div className="bl-chart" key={`${tab}-${index}`}>{chart}</div>)}</div>}
              {tables[tab]()}
            </>}
      {reminding && <PaymentReminderModal onClose={() => setReminding(false)} onSuccess={(text) => setSnack({ text })} />}
      <Snack onClose={() => setSnack(null)} snack={snack} />
    </section>
  )
}

export default BillingReports
