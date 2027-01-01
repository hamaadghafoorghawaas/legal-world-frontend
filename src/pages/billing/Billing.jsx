import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import Dialog from '../../components/Dialog'
import DateInput from '../../components/DateInput'
import Sym from '../../components/Sym'
import { isFirmWorkspace } from '../../data/workspaceAccess'
import { BILLING_UPDATED_EVENT, downloadInvoice, fetchInvoices, fetchInvoiceSummary, fetchLiveInvoiceReport, restoreInvoice } from '../../services/billingService'
import { pakistanToday } from '../../utils/pakistanTime'
import { Pager } from '../briefcase/BriefcaseParts'
import { Snack } from '../case-management/CaseParts'
import useCaseNumbers from '../case-management/useCaseNumbers'
import { amountOnly, fetchAllClients, joinDots, money, plural, shortDate, useLoad } from '../clients/clientData'
import { Breadcrumb, EmptyState, MoreMenu, PillSelect, Segmented, Tabs } from '../clients/ClientParts'
import useNarrow from '../clients/useNarrow'
import { can, daysLate, fetchTabCounts, isOverdue, monthOptions, nameOf, TABS } from './billingData'
import { ArchiveInvoice, DeleteDraft, Field, InvoiceChip, Stat, StatSkeleton, VoidInvoice } from './BillingParts'
import { Receipt } from './PaymentDialogs'
import PaymentReminderModal from './PaymentReminder'
import RecordPaymentModal from './RecordPaymentModal'

const COLUMNS = [['invoice_number', 'Invoice'], ['', 'Client'], ['', 'Case'], ['invoice_date', 'Date'], ['due_date', 'Due'], ['total_amount', 'Total'], ['', 'Paid'], ['balance_amount', 'Balance'], ['', 'Status']]
const RANGE = { invoice_date_from: '', invoice_date_to: '', minimum_amount: '', maximum_amount: '' }
const START = { search: '', status: '', client: '', month: '', ...RANGE, page: 1, page_size: 25, ordering: '-updated_at' }

/** The summary, and how many payments came in this month (left out when that request fails). */
async function loadSummary() {
  const today = pakistanToday()
  const [summary, month] = await Promise.all([fetchInvoiceSummary(), fetchLiveInvoiceReport({ date_from: `${today.slice(0, 8)}01`, date_to: today }).catch(() => null)])
  return { ...summary, payments: month?.overview?.payment_count }
}

function MoreFilters({ query, onApply, onClose }) {
  const [draft, setDraft] = useState(() => Object.fromEntries(Object.keys(RANGE).map((key) => [key, query[key]])))
  const wrongDates = draft.invoice_date_from && draft.invoice_date_to && draft.invoice_date_from > draft.invoice_date_to
  const wrongAmounts = draft.minimum_amount && draft.maximum_amount && Number(draft.minimum_amount) > Number(draft.maximum_amount)
  const input = (key, type) => type === 'date' ? <DateInput onChange={(event) => setDraft({ ...draft, [key]: event.target.value })} value={draft[key]} /> : <input min={type === 'number' ? 0 : undefined} onChange={(event) => setDraft({ ...draft, [key]: event.target.value })} placeholder={type === 'number' ? 'Any' : undefined} type={type} value={draft[key]} />
  return (
    <Dialog cancelLabel="Clear" footer={<button className="lw-btn is-primary" disabled={Boolean(wrongDates || wrongAmounts)} type="submit">Show results</button>} onCancel={() => onApply(RANGE)} onClose={onClose} onSubmit={() => onApply(draft)} title="More filters">
      <div className="cl-pair"><Field label="Invoice date from">{input('invoice_date_from', 'date')}</Field><Field error={wrongDates ? 'Must be after the first date' : ''} label="Invoice date to">{input('invoice_date_to', 'date')}</Field></div>
      <div className="cl-pair"><Field label="Total from">{input('minimum_amount', 'number')}</Field><Field error={wrongAmounts ? 'Must be more than the first amount' : ''} label="Total to">{input('maximum_amount', 'number')}</Field></div>
    </Dialog>
  )
}

function InvoiceList({ archived }) {
  const [params, setParams] = useSearchParams()
  const [view, setView] = useState('list')
  const [text, setText] = useState('')
  const [query, setQuery] = useState(START)
  const [state, setState] = useState({ loading: true, error: false, items: [], count: 0, pages: 1 })
  const [refresh, setRefresh] = useState(0)
  const [dialog, setDialog] = useState(() => (params.has('payment') ? { type: 'pay' } : params.get('reminderInvoiceId') ? { type: 'remind', id: params.get('reminderInvoiceId') } : null))
  const [snack, setSnack] = useState(null)
  const narrow = useNarrow()
  const cards = narrow || view === 'grid'
  const firstSearch = useRef(true)
  const summary = useLoad(loadSummary)
  const counts = useLoad(fetchTabCounts, !archived)
  const clients = useLoad(fetchAllClients)
  const caseNumber = useCaseNumbers()
  const { reload: reloadSummary } = summary
  const { reload: reloadCounts } = counts
  const filter = (change) => setQuery((current) => ({ ...current, page: 1, ...change }))

  // A link from a notification opens its dialog once, not again on reload.
  useEffect(() => { if (params.has('payment') || params.has('reminderInvoiceId')) setParams({}, { replace: true }) }, [params, setParams])
  useEffect(() => {
    if (firstSearch.current) { firstSearch.current = false; return undefined }
    const timer = setTimeout(() => filter({ search: text.trim() }), 300)
    return () => clearTimeout(timer)
  }, [text])
  useEffect(() => {
    let active = true
    setState((current) => ({ ...current, loading: true, error: false }))
    fetchInvoices({ ...query, archived: archived ? 'true' : '' })
      .then((result) => {
        if (!active) return
        const pages = result.total_pages || 1
        if (!result.items.length && query.page > pages) setQuery((current) => ({ ...current, page: pages }))
        else setState({ loading: false, error: false, items: result.items, count: result.count || 0, pages })
      })
      .catch(() => { if (active) setState({ loading: false, error: true, items: [], count: 0, pages: 1 }) })
    return () => { active = false }
  }, [archived, query, refresh])
  useEffect(() => {
    const update = () => { setRefresh((current) => current + 1); reloadSummary(); reloadCounts() }
    window.addEventListener(BILLING_UPDATED_EVENT, update)
    return () => window.removeEventListener(BILLING_UPDATED_EVENT, update)
  }, [reloadCounts, reloadSummary])

  const say = (message, extra) => setSnack({ text: message, action: extra?.payment && { label: 'View receipt', run: () => setDialog({ type: 'receipt', id: extra.invoice.id, payment: extra.payment.id }) } })
  const attempt = async (work, done, problem) => {
    try { await work(); if (done) setSnack({ text: done }) } catch (error) { setSnack({ error: true, text: error.message || problem }) }
  }
  const openDialog = (type, invoice) => (trigger) => { trigger?.focus(); setDialog({ type, invoice, id: invoice.id }) }
  const menu = (invoice, index) => (
    <MoreMenu
      label={`Actions for ${nameOf(invoice)}`} up={index > 2 && index >= state.items.length - 5}
      items={[
        { label: 'View invoice', icon: 'visibility', to: `/billing/detail?invoiceId=${invoice.id}` },
        { label: invoice.status === 'Draft' ? 'Edit and issue' : invoice.status === 'Paid' ? 'Edit instructions' : 'Edit', icon: 'edit', to: `/billing/new?invoiceId=${invoice.id}`, hidden: !can.edit(invoice) },
        { label: 'Download PDF', icon: 'download', onClick: () => attempt(() => downloadInvoice(invoice.id, `${nameOf(invoice)}.pdf`), '', 'The PDF could not be made. Try again.') },
        { label: 'Record payment', icon: 'payments', onClick: openDialog('pay', invoice), hidden: !can.pay(invoice) },
        { label: 'Send reminder', icon: 'notifications_active', onClick: openDialog('remind', invoice), hidden: !can.pay(invoice) },
        { label: 'Duplicate', icon: 'content_copy', to: `/billing/new?duplicate=${invoice.id}` },
        { label: 'Restore', icon: 'unarchive', onClick: () => attempt(() => restoreInvoice(invoice.id), `${nameOf(invoice)} restored.`, 'The invoice could not be restored. Try again.'), hidden: !archived },
        { label: 'Void', icon: 'block', onClick: openDialog('void', invoice), hidden: !can.void(invoice) },
        { label: 'Archive', icon: 'archive', onClick: openDialog('archive', invoice), hidden: archived || invoice.status === 'Draft' },
        { label: 'Delete draft', icon: 'delete', danger: true, onClick: openDialog('delete', invoice), hidden: archived || invoice.status !== 'Draft' },
      ]}
    />
  )

  const data = summary.data
  const fresh = data && !data.archived_invoices && !data.deleted_drafts && counts.data?.[0] === 0
  const month = new Date(`${pakistanToday()}T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' })
  const stats = data && [
    ['Outstanding (PKR)', 'account_balance_wallet', money(data.total_unpaid_amount), fresh ? 'Nothing yet' : data.outstanding_invoices ? `Across ${plural(data.outstanding_invoices, 'unpaid invoice')}` : 'Nothing to collect'],
    ['Collected (this month)', 'payments', money(data.monthly_revenue), fresh ? 'Nothing yet' : data.payments == null ? `In ${month}` : `${plural(data.payments, 'payment')} in ${month}`],
    ['Overdue', 'schedule', data.overdue_invoices, fresh ? 'Nothing yet' : data.overdue_invoices ? `${money(data.overdue_amount)} past due date` : 'Nothing overdue', data.overdue_invoices > 0],
    ['Archived unpaid balance', 'archive', money(data.archived_unpaid_amount), fresh ? 'Nothing yet' : plural(data.archived_unpaid_invoices || 0, 'archived invoice')],
  ]
  const ranged = Object.keys(RANGE).filter((key) => query[key]).length
  const filtered = Boolean(query.search || query.status || query.client || query.month || ranged)
  const clear = () => { setText(''); filter({ search: '', status: '', client: '', month: '', ...RANGE }) }
  const sortBy = (field) => filter({ ordering: query.ordering === field ? `-${field}` : field })
  const create = <Link className="lw-btn is-primary" to="/billing/new"><Sym name="add" size={20} />Create Invoice</Link>
  const close = () => setDialog(null)
  const due = (invoice) => (invoice.status === 'Paid' ? `Due ${shortDate(invoice.due_date)}` : isOverdue(invoice) ? `Overdue · ${plural(daysLate(invoice), 'day')}` : `Due ${shortDate(invoice.due_date)}`)

  return (
    <section aria-label={archived ? 'Archived invoices' : 'Billing and invoices'} className="lw-dash cl-page bf-page bl-page">
      <header className="cl-head">
        {archived
          ? <div><Breadcrumb parent="Billing & Invoices" to="/billing">Archived</Breadcrumb><h1>Archived invoices</h1><p>Invoices you archived. Restore one to bill or collect against it again.</p></div>
          : <div><Breadcrumb parent="Dashboard" to="/dashboard">Billing & Invoices</Breadcrumb><h1>Billing & Invoices</h1><p>Create invoices, record payments and see who owes what.</p></div>}
        <div className="cl-actions">{archived ? <Link className="lw-btn is-outline" to="/billing"><Sym name="arrow_back" size={20} />Back to invoices</Link> : <>
          <Link aria-label="Invoice settings" className="lw-icon-btn" state={{ returnLabel: 'Back to Billing', returnTo: '/billing' }} title="Invoice settings" to="/settings?tab=invoice"><Sym name="settings" /></Link>
          {isFirmWorkspace() && <Link className="lw-btn is-outline" to="/approvals"><Sym name="approval" size={20} />Approvals</Link>}
          <button className="lw-btn is-outline" onClick={() => setDialog({ type: 'pay' })} type="button"><Sym name="payments" size={20} />Record Payment</button>{create}
        </>}</div>
      </header>

      {archived ? <p className="bl-note"><Sym name="archive" size={20} /><span>{data ? joinDots(plural(data.archived_invoices || 0, 'archived invoice'), `${money(data.archived_unpaid_amount)} unpaid`, data.deleted_drafts > 0 && plural(data.deleted_drafts, 'deleted draft')) : 'Archived invoices'}. Archived invoices don’t count in totals or reminders.</span></p>
        : <div className="lw-stats">{summary.loading ? [1, 2, 3, 4].map((key) => <StatSkeleton key={key} />)
          : (stats || [['Outstanding (PKR)', 'account_balance_wallet'], ['Collected (this month)', 'payments'], ['Overdue', 'schedule'], ['Archived unpaid balance', 'archive']].map((item) => [...item, '—', 'Couldn’t load'])).map(([label, icon, value, detail, alert]) => <Stat alert={alert} detail={detail} icon={icon} key={label} label={label} value={value} />)}</div>}

      <section className="lw-card cl-list">
        {!archived && <Tabs label="Invoice status" onChange={(status) => filter({ status })} tabs={TABS.map(([status, label], index) => [status, label, counts.data?.[index]])} value={query.status} />}
        <div className="cl-toolbar">
          <label className="cl-search"><Sym name="search" size={20} /><input aria-label="Search invoices" onChange={(event) => setText(event.target.value)} placeholder="Search invoice no., client…" type="search" value={text} /></label>
          <PillSelect label="Client" onChange={(client) => filter({ client })} options={[['', 'Client'], ...(clients.data || []).map((client) => [String(client.id), client.name])]} value={query.client} />
          <PillSelect label="Month" onChange={(value) => filter({ month: value })} options={[['', 'Month'], ...monthOptions()]} value={query.month} />
          <button aria-label={ranged ? `More filters, ${ranged} set` : 'More filters'} className={`lw-icon-btn ${ranged ? 'is-set' : 'is-tonal'}`} onClick={() => setDialog({ type: 'filters' })} title="More filters" type="button"><Sym name="tune" size={20} /></button>
          <div className="bf-right">
            {!archived && <>
              <button className="lw-btn is-tonal" onClick={() => setDialog({ type: 'remind' })} type="button"><Sym name="notifications_active" size={20} />Reminder</button>
              <Link className="lw-btn is-tonal" to="/billing/reports"><Sym name="bar_chart" size={20} />Reports</Link>
              <Link className="lw-btn is-text" to="/billing/archived"><Sym name="archive" size={20} />View Archived</Link>
            </>}
            {!narrow && <Segmented label="View" name="invoice-view" onChange={setView} options={[['list', 'List', 'view_list'], ['grid', 'Grid', 'grid_view']]} value={view} />}
          </div>
        </div>

        {state.error ? (
          <EmptyState action={<button className="lw-btn is-tonal" onClick={() => { setRefresh(refresh + 1); summary.reload(); if (!archived) counts.reload() }} type="button"><Sym name="refresh" size={20} />Try again</button>} icon="cloud_off" title="We couldn’t load your invoices">Check your internet connection and try again. Nothing was lost.</EmptyState>
        ) : state.loading && !state.items.length ? (
          <div aria-label="Loading invoices" className="lw-skeleton-rows" role="status">{Array.from({ length: 7 }, (_, index) => <div key={index}>{[1, 2, 3, 4].map((cell) => <span key={cell}><b /></span>)}</div>)}</div>
        ) : !state.items.length ? (filtered
          ? <EmptyState action={<button className="lw-btn is-tonal" onClick={clear} type="button">Clear filters</button>} icon="search" title="No invoices match">Try another word, or clear the filters.</EmptyState>
          : archived ? <EmptyState icon="archive" title="No archived invoices">Invoices you archive appear here.</EmptyState>
            : <EmptyState action={create} icon="receipt_long" title="No invoices yet">Create your first invoice and we’ll track payments and reminders for you.</EmptyState>
        ) : cards ? (
          <ul aria-busy={state.loading} className="cl-cards bl-cards">{state.items.map((invoice, index) => (
            <li key={invoice.id}>
              <div className="cl-card-top"><Link to={`/billing/detail?invoiceId=${invoice.id}`}>{nameOf(invoice)}</Link>{menu(invoice, index)}</div>
              <b>{invoice.client_name || '—'}</b><small>{caseNumber(invoice.case_reference) || 'No case linked'}</small>
              <dl><div><dt>Total</dt><dd>{money(invoice.total_amount, invoice.currency)}</dd></div><div><dt>Balance</dt><dd>{money(invoice.balance_amount, invoice.currency)}</dd></div></dl>
              <footer><small className={isOverdue(invoice) ? 'is-alert' : undefined}><Sym name="calendar_month" size={16} />{due(invoice)}</small><InvoiceChip invoice={invoice} /></footer>
            </li>
          ))}</ul>
        ) : (
          <table aria-busy={state.loading} className="cl-table bl-table">
            <thead><tr>
              {COLUMNS.map(([field, label]) => {
                const direction = field && query.ordering === field ? 'ascending' : field && query.ordering === `-${field}` ? 'descending' : 'none'
                return <th aria-sort={field ? direction : undefined} key={label}>{field ? <button onClick={() => sortBy(field)} type="button">{label}{direction !== 'none' && <Sym name={direction === 'ascending' ? 'arrow_upward' : 'arrow_downward'} size={16} />}</button> : label}</th>
              })}
              <th><span className="cl-hidden">Actions</span></th>
            </tr></thead>
            <tbody>{state.items.map((invoice, index) => (
              <tr key={invoice.id}>
                <td><Link to={`/billing/detail?invoiceId=${invoice.id}`}>{nameOf(invoice)}</Link></td>
                <td title={invoice.client_name}>{invoice.client_name || '—'}</td>
                <td className="is-muted" title={invoice.case_reference || undefined}>{caseNumber(invoice.case_reference) || '—'}</td>
                <td>{shortDate(invoice.invoice_date)}</td>
                <td className={isOverdue(invoice) ? 'is-alert' : undefined}>{shortDate(invoice.due_date)}</td>
                <td>{amountOnly(invoice.total_amount)}</td>
                <td>{amountOnly(invoice.paid_amount)}</td>
                <td>{amountOnly(invoice.balance_amount)}</td>
                <td><InvoiceChip invoice={invoice} /></td>
                <td>{menu(invoice, index)}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
        {state.count > 0 && <Pager at={query.page} count={state.count} onPage={(page) => setQuery({ ...query, page })} onSize={(size) => filter({ page_size: size })} pages={state.pages} size={query.page_size} />}
      </section>

      {!archived && state.items.length > 0 && <div className="lw-fab">{create}</div>}
      {dialog?.type === 'filters' && <MoreFilters onApply={(change) => { filter(change); close() }} onClose={close} query={query} />}
      {dialog?.type === 'pay' && <RecordPaymentModal invoiceId={dialog.id} onClose={close} onSuccess={say} />}
      {dialog?.type === 'remind' && <PaymentReminderModal invoiceId={dialog.id} onClose={close} onSuccess={say} />}
      {dialog?.type === 'receipt' && <Receipt invoiceId={dialog.id} onClose={close} paymentId={dialog.payment} />}
      {dialog?.type === 'archive' && <ArchiveInvoice invoice={dialog.invoice} onClose={close} onDone={say} />}
      {dialog?.type === 'void' && <VoidInvoice invoice={dialog.invoice} onClose={close} onDone={say} />}
      {dialog?.type === 'delete' && <DeleteDraft invoice={dialog.invoice} onClose={close} onDone={say} />}
      <Snack onClose={() => setSnack(null)} snack={snack} />
    </section>
  )
}

/** Notifications link to /billing?invoiceId=…, which is now the invoice's own page. */
function Billing({ archived = false }) {
  const [params] = useSearchParams()
  const id = params.get('invoiceId')
  return id ? <Navigate replace to={`/billing/detail?invoiceId=${id}`} /> : <InvoiceList archived={archived} key={String(archived)} />
}

export default Billing
