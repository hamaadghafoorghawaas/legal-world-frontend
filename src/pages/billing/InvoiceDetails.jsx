import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import Sym from '../../components/Sym'
import { BILLING_UPDATED_EVENT, downloadInvoice, fetchInvoicePayments, fetchInvoicePreview, printInvoice, restoreInvoice } from '../../services/billingService'
import { Path } from '../briefcase/BriefcaseParts'
import { Snack } from '../case-management/CaseParts'
import { joinDots, money, plural, shortDate, useLoad } from '../clients/clientData'
import { EmptyState, MoreMenu, Panel } from '../clients/ClientParts'
import { can, daysLate, isOverdue, nameOf } from './billingData'
import { ArchiveInvoice, DeleteDraft, InvoiceChip, InvoicePaper, VoidInvoice } from './BillingParts'
import InvoiceActivity from './InvoiceActivity'
import { readTerms } from './invoiceTerms'
import { CorrectPayment, Receipt } from './PaymentDialogs'
import PaymentReminderModal from './PaymentReminder'
import RecordPaymentModal from './RecordPaymentModal'

const paperOf = (invoice) => ({
  number: nameOf(invoice), client: invoice.client_name, matter: invoice.case_reference, date: invoice.invoice_date, due: invoice.due_date, currency: invoice.currency,
  items: (invoice.items || []).map((item) => ({ id: item.id, description: item.description, quantity: Number(item.quantity), rate: item.unit_price, amount: item.line_total })),
  subtotal: invoice.subtotal, discount: Number(invoice.discount_amount), taxRate: invoice.tax_rate, tax: Number(invoice.tax_amount), total: invoice.total_amount, paid: Number(invoice.paid_amount), balance: invoice.balance_amount,
  bank: invoice.bank_account, instructions: readTerms(invoice.terms).instructions || invoice.invoice_settings?.payment_note, notes: invoice.notes,
})

function InvoicePage({ id }) {
  const navigate = useNavigate()
  const [dialog, setDialog] = useState(null)
  const [snack, setSnack] = useState(null)
  const [busy, setBusy] = useState(false)
  const loaded = useLoad(() => fetchInvoicePreview(id))
  const history = useLoad(() => fetchInvoicePayments(id))
  const { reload } = loaded
  const { reload: reloadHistory } = history
  useEffect(() => {
    const update = (event) => { if (!event.detail?.invoiceId || String(event.detail.invoiceId) === String(id)) { reload(); reloadHistory() } }
    window.addEventListener(BILLING_UPDATED_EVENT, update)
    return () => window.removeEventListener(BILLING_UPDATED_EVENT, update)
  }, [id, reload, reloadHistory])

  const invoice = loaded.data
  if (!invoice) {
    return (
      <section aria-label="Invoice" className="lw-dash cl-page bf-page bl-page">
        <Path steps={[['Billing & Invoices', '/billing']]}>Invoice</Path>
        <section className="lw-card">{loaded.error
          ? <EmptyState action={<button className="lw-btn is-tonal" onClick={reload} type="button"><Sym name="refresh" size={20} />Try again</button>} icon="cloud_off" title="We couldn’t load this invoice">Check your internet connection and try again. It may also have been removed.</EmptyState>
          : <div aria-label="Loading invoice" className="lw-skeleton-rows" role="status">{[1, 2, 3, 4, 5, 6].map((row) => <div key={row}><span><b /><b /></span><span><b /><b /></span></div>)}</div>}</section>
      </section>
    )
  }

  const { currency } = invoice
  const isDraft = invoice.status === 'Draft'
  const archived = invoice.is_archived
  const payable = can.pay(invoice)
  const late = daysLate(invoice)
  const share = Number(invoice.total_amount) > 0 ? Math.min(100, Math.round((Number(invoice.paid_amount) / Number(invoice.total_amount)) * 100)) : 0
  const payments = [...(history.data?.payments || [])].reverse()
  const takenBy = new Map((invoice.payments || []).map((payment) => [payment.id, payment.paid_by_name]))
  const close = () => setDialog(null)
  const say = (text, extra) => setSnack({ text, action: extra?.payment && { label: 'View receipt', run: () => setDialog({ type: 'receipt', payment: extra.payment }) } })
  const attempt = async (work, done, problem) => {
    setBusy(true)
    try { await work(); if (done) say(done) } catch (error) { setSnack({ error: true, text: error.message || problem }) }
    setBusy(false)
  }
  const open = (type) => (trigger) => { trigger?.focus?.(); setDialog({ type }) }
  const restore = () => attempt(() => restoreInvoice(id), `${nameOf(invoice)} restored.`, 'The invoice could not be restored. Try again.')
  const due = !payable ? invoice.status : late > 0 ? `${plural(late, 'day')} overdue` : late === 0 ? 'Today' : plural(-late, 'day')

  return (
    <section aria-label={nameOf(invoice)} className="lw-dash cl-page bf-page bl-page">
      <Path steps={[['Billing & Invoices', '/billing'], ...(archived ? [['Archived', '/billing/archived']] : [])]}>{nameOf(invoice)}</Path>
      <section className="lw-card cl-hero">
        <div className="cl-hero-top">
          <div className="cl-hero-name"><div className="bl-name"><h1>{nameOf(invoice)}</h1><InvoiceChip invoice={invoice} />{archived && <span className="lw-chip"><Sym name="archive" size={16} />Archived</span>}</div><p>{joinDots(invoice.client_name, invoice.case_reference, `Due ${shortDate(invoice.due_date)}`)}</p></div>
          <div className="cl-actions">
            <button className="lw-btn is-outline" disabled={busy} onClick={() => attempt(() => downloadInvoice(id, `${nameOf(invoice)}.pdf`), '', 'The PDF could not be made. Try again.')} type="button"><Sym name="download" size={20} />Download PDF</button>
            {payable && <button className="lw-btn is-outline" onClick={() => open('remind')()} type="button"><Sym name="send" size={20} />Send</button>}
            {payable && <button className="lw-btn is-primary" onClick={() => open('pay')()} type="button"><Sym name="payments" size={20} />Record Payment</button>}
            {isDraft && !archived && <Link className="lw-btn is-primary" to={`/billing/new?invoiceId=${id}`}><Sym name="edit" size={20} />Edit and issue</Link>}
            {archived && <button className="lw-btn is-primary" disabled={busy} onClick={restore} type="button"><Sym name="unarchive" size={20} />Restore</button>}
            <MoreMenu items={[
              { label: invoice.status === 'Paid' ? 'Edit instructions' : 'Edit invoice', icon: 'edit', to: `/billing/new?invoiceId=${id}`, hidden: !can.edit(invoice) || isDraft },
              { label: 'Duplicate', icon: 'content_copy', to: `/billing/new?duplicate=${id}` },
              { label: 'Print', icon: 'picture_as_pdf', onClick: () => attempt(() => printInvoice(id), '', 'The invoice could not be printed. Try again.') },
              { label: 'Client ledger', icon: 'account_balance_wallet', to: `/billing/ledger?client=${invoice.client}` },
              { label: 'Void', icon: 'block', onClick: open('void'), hidden: !can.void(invoice) },
              { label: 'Archive', icon: 'archive', onClick: open('archive'), hidden: archived || isDraft },
              { label: 'Delete draft', icon: 'delete', danger: true, onClick: open('delete'), hidden: archived || !isDraft },
            ]} />
          </div>
        </div>
        <dl className="cl-facts">
          <div><dt>Total</dt><dd className="is-strong">{money(invoice.total_amount, currency)}</dd></div>
          <div><dt>Paid</dt><dd className="is-strong">{money(invoice.paid_amount, currency)}</dd></div>
          <div><dt>Balance</dt><dd className="is-strong">{money(invoice.balance_amount, currency)}</dd></div>
          <div><dt>{payable && late <= 0 ? 'Due in' : 'Status'}</dt><dd className={`is-strong ${payable && late > 0 ? 'is-alert' : ''}`}>{due}</dd></div>
        </dl>
      </section>

      <div className="cl-overview lw-grid bl-detail">
        <section className="bl-final"><InvoicePaper paper={{ ...paperOf(invoice), status: isOverdue(invoice) ? 'Overdue' : invoice.status }} settings={invoice.invoice_settings || {}} /></section>
        <div className="lw-side-cards">
          <section className="lw-card">
            <header className="lw-card-head"><div><h2>Payment summary</h2><p>{share}% collected</p></div></header>
            <div aria-label={`${share}% collected`} className="bl-meter" role="img"><i style={{ width: `${share}%` }} /></div>
            <dl className="bf-facts"><div><dt>Total</dt><dd>{money(invoice.total_amount, currency)}</dd></div><div><dt>Paid</dt><dd className="is-good">{money(invoice.paid_amount, currency)}</dd></div><div><dt>Balance</dt><dd><b>{money(invoice.balance_amount, currency)}</b></dd></div></dl>
            {payable && <button className="lw-btn is-tonal bl-foot" onClick={() => open('remind')()} type="button"><Sym name="notifications_active" size={20} />Send reminder</button>}
          </section>
          <Panel detail={history.data && plural(payments.length, 'payment')} empty={!payments.length && <p>{isDraft ? 'Issue the invoice to record payments.' : 'No payment recorded yet.'}</p>} load={history} title="Payment history">
            <ul className="bl-payments">{payments.map((payment) => (
              <li key={payment.id}>
                <i><Sym name={/bank/i.test(payment.method) ? 'account_balance' : 'payments'} size={20} /></i>
                <span><b>{joinDots(money(payment.amount, currency), payment.method)}</b><small>{joinDots(shortDate(payment.payment_date), payment.reference && `Ref ${payment.reference}`, takenBy.get(payment.id) && `by ${takenBy.get(payment.id)}`, payment.is_corrected && 'Corrected')}</small></span>
                <button aria-label={`Receipt for ${money(payment.amount, currency)}`} className="lw-icon-btn" onClick={() => setDialog({ type: 'receipt', payment })} title="Receipt" type="button"><Sym name="receipt_long" size={20} /></button>
                {!archived && <button aria-label={`Correct ${money(payment.amount, currency)}`} className="lw-icon-btn" onClick={() => setDialog({ type: 'correct', payment })} title="Correct amount" type="button"><Sym name="edit" size={20} /></button>}
              </li>
            ))}</ul>
          </Panel>
          <InvoiceActivity invoice={invoice} onError={(text) => setSnack({ error: true, text })} />
          {!archived && <section className="lw-card">
            <h2>Archive or delete</h2>
            <p>{isDraft ? 'This draft was never issued, so it can be deleted.' : 'Issued invoices can’t be deleted. Archive keeps the record and removes it from totals.'}</p>
            <div className="cl-actions bl-foot">{isDraft ? <button className="lw-btn is-outline" onClick={() => open('delete')()} type="button"><Sym name="delete" size={20} />Delete draft</button> : <button className="lw-btn is-outline" onClick={() => open('archive')()} type="button"><Sym name="archive" size={20} />Archive invoice</button>}</div>
          </section>}
        </div>
      </div>

      {dialog?.type === 'pay' && <RecordPaymentModal invoiceId={id} onClose={close} onSuccess={say} />}
      {dialog?.type === 'remind' && <PaymentReminderModal invoiceId={id} onClose={close} onSuccess={say} />}
      {dialog?.type === 'receipt' && <Receipt invoiceId={id} onClose={close} paymentId={dialog.payment.id} />}
      {dialog?.type === 'correct' && <CorrectPayment invoice={invoice} onClose={close} onDone={say} payment={dialog.payment} />}
      {dialog?.type === 'archive' && <ArchiveInvoice invoice={invoice} onClose={close} onDone={say} />}
      {dialog?.type === 'void' && <VoidInvoice invoice={invoice} onClose={close} onDone={say} />}
      {dialog?.type === 'delete' && <DeleteDraft invoice={invoice} onClose={close} onDone={() => navigate('/billing')} />}
      <Snack onClose={() => setSnack(null)} snack={snack} />
    </section>
  )
}

function InvoiceDetails() {
  const [params] = useSearchParams()
  const id = params.get('invoiceId')
  return id ? <InvoicePage id={id} key={id} /> : <Navigate replace to="/billing" />
}

export default InvoiceDetails
