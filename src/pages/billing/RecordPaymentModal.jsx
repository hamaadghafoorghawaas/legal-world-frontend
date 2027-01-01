import { useRef, useState } from 'react'
import Dialog from '../../components/Dialog'
import DateInput from '../../components/DateInput'
import Sym from '../../components/Sym'
import { fetchInvoicePreview, recordInvoicePayment } from '../../services/billingService'
import { pakistanToday } from '../../utils/pakistanTime'
import { Chips } from '../case-management/CaseParts'
import { joinDots, money, shortDate, useLoad } from '../clients/clientData'
import { EmptyState } from '../clients/ClientParts'
import { can, daysLate, dueText, fetchOpenInvoices, nameOf, statusOf } from './billingData'
import { Field } from './BillingParts'

const METHODS = [['Bank Transfer', 'Bank transfer'], ['Cash', 'Cash'], ['Cheque', 'Cheque'], ['Online Payment', 'Online payment']]

const newKey = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`

/** Two steps: the payment, then a review. onSuccess(message, { invoice, payment }) runs after it is saved. */
export default function RecordPaymentModal({ invoiceId = '', onClose, onSuccess }) {
  const [chosen, setChosen] = useState(String(invoiceId || ''))
  const [typed, setTyped] = useState(null)
  const [date, setDate] = useState(pakistanToday())
  const [method, setMethod] = useState('Bank Transfer')
  const [reference, setReference] = useState('')
  const [reviewing, setReviewing] = useState(false)
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const sending = useRef(false)
  // One key for each version of the payment: confirming the same one again, after a lost connection, never records it twice.
  const attempt = useRef({ details: '', key: '' })
  // The list has no currency, so the chosen invoice is read on its own.
  const list = useLoad(fetchOpenInvoices)
  const [loaded, setLoaded] = useState({})
  const wanted = useRef('')
  const read = (id) => {
    wanted.current = id
    if (!id) return Promise.resolve(null)
    return fetchInvoicePreview(id).then((invoice) => { if (wanted.current === id) setLoaded({ id, invoice }) })
  }
  const first = useLoad(() => read(chosen), Boolean(invoiceId))

  const pick = (id) => {
    setChosen(id)
    setTyped(null)
    setError('')
    read(id).catch(() => setError('This invoice could not be loaded. Choose it again to retry.'))
  }

  const invoice = loaded.id === chosen ? loaded.invoice : null
  const balance = Number(invoice?.balance_amount || 0)
  const currency = invoice?.currency || 'PKR'
  const amount = typed ?? (invoice ? String(balance) : '')
  const value = Math.round(Number(amount) * 100) / 100
  const problems = {
    invoice: !chosen ? 'Choose an invoice' : '',
    amount: !(value > 0) ? 'Enter an amount above zero' : value > balance ? `The balance is ${money(balance, currency)}` : '',
    date: !date ? 'Enter the payment date' : date > pakistanToday() ? 'The payment date cannot be in the future' : '',
  }
  const shown = (field) => (tried || (field === 'amount' && typed) ? problems[field] : '')
  const left = Math.max(0, Math.round((balance - value) * 100) / 100)
  const nextStatus = left ? (invoice && statusOf(invoice) === 'Overdue' ? 'Overdue' : 'Partially Paid') : 'Paid'
  const late = invoice && daysLate(invoice) > 0
  const options = [...(list.data || [])]
  if (invoice && !options.some((item) => item.id === invoice.id)) options.unshift(invoice)

  const submit = async () => {
    if (!reviewing) {
      setTried(true)
      if (invoice && can.pay(invoice) && !Object.values(problems).some(Boolean)) { setError(''); setReviewing(true) }
      return
    }
    if (sending.current) return
    sending.current = true
    setBusy(true)
    setError('')
    try {
      const body = { amount: value, payment_date: date, payment_method: method, reference_number: reference.trim(), remarks: '', bank_account_id: null }
      const details = JSON.stringify([invoice.id, body])
      if (attempt.current.details !== details) attempt.current = { details, key: newKey() }
      const updated = await recordInvoicePayment(invoice.id, { ...body, idempotency_key: attempt.current.key })
      const payment = (updated.payments || []).find((item) => item.id === updated.recorded_payment_id)
      onClose()
      onSuccess?.(`Payment of ${money(value, currency)} recorded. ${nameOf(invoice)} is now ${updated.status}.`, { invoice: updated, payment })
    } catch (problem) {
      setError(problem.message || 'The payment could not be saved. Try again.')
      setBusy(false)
    } finally {
      sending.current = false
    }
  }

  if (reviewing) {
    const facts = [['Invoice', nameOf(invoice)], ['Client', invoice.client_name || '—'], ['Payment date', shortDate(date)], ['Method', METHODS.find(([key]) => key === method)[1]], ['Reference', reference.trim() || '—']]
    return (
      <Dialog busy={busy} cancelLabel="Back" footer={<button className="lw-btn is-primary" disabled={busy} type="submit"><Sym className={busy ? 'lw-spin' : ''} name={busy ? 'progress_activity' : 'check'} size={20} />{busy ? 'Saving…' : 'Confirm payment'}</button>} key="review" onCancel={() => { setReviewing(false); setError('') }} onClose={onClose} onSubmit={submit} title="Review payment">
        <p className="bl-lead">Step 2 of 2 · Nothing is saved until you confirm.</p>
        <dl className="bf-facts">{facts.map(([label, text]) => <div key={label}><dt>{label}</dt><dd>{text}</dd></div>)}<div className="bl-received"><dt>Amount received</dt><dd>{money(value, currency)}</dd></div></dl>
        <p className="bl-after"><Sym name="check_circle" size={20} /><span>After this payment: <b>Balance {money(left, currency)}</b>{nextStatus !== statusOf(invoice) && ` · ${statusOf(invoice)} → ${nextStatus}`}</span></p>
        <p className="cs-hint"><Sym name="mail" size={18} />{'The client gets a payment confirmation by email if they have an address on file.'}</p>
        {error && <p className="is-alert" role="alert">{error}</p>}
      </Dialog>
    )
  }

  const failed = list.error || first.error
  const nothing = list.data && !options.length && !invoiceId
  return (
    <Dialog cancelLabel="Close" footer={!failed && !nothing && <button className="lw-btn is-primary" disabled={!invoice || !can.pay(invoice)} type="submit"><Sym name="arrow_forward" size={20} />Review payment</button>} key="edit" onClose={onClose} onSubmit={submit} title="Record Payment">
      {failed ? <EmptyState action={<button className="lw-btn is-tonal" onClick={() => { list.reload(); if (invoiceId) first.reload() }} type="button"><Sym name="refresh" size={20} />Try again</button>} icon="cloud_off" title="Couldn’t load your invoices">Check your internet connection and try again.</EmptyState>
        : nothing ? <EmptyState icon="task_alt" title="Nothing to collect">Every issued invoice is paid.</EmptyState>
          : <>
            <Field error={shown('invoice')} hint="Only invoices with a balance are listed" label="Invoice" required><select onChange={(event) => pick(event.target.value)} value={chosen}><option value="">{list.loading ? 'Loading invoices…' : 'Choose an invoice'}</option>{options.map((item) => <option key={item.id} value={String(item.id)}>{joinDots(nameOf(item), item.client_name)}</option>)}</select></Field>
            {chosen && <dl className="bl-box">{invoice ? <>
              <div className="is-main"><dt>Outstanding balance</dt><dd>{money(balance, currency)}</dd></div>
              <div><dt>Invoice total · paid so far</dt><dd>{joinDots(money(invoice.total_amount, currency), money(invoice.paid_amount, currency))}</dd></div>
              <div className={late ? 'is-late' : undefined}><dt>{!can.pay(invoice) ? 'This invoice cannot take a payment' : late ? `Overdue since ${shortDate(invoice.due_date)}` : dueText(invoice)}</dt></div>
            </> : <div><dt>{error ? 'Not loaded' : 'Loading the balance…'}</dt></div>}</dl>}
            <div className="cl-pair">
              <Field error={shown('amount')} hint={value === balance ? 'Full balance. Enter less for a part payment.' : `Leaves ${money(left, currency)} to pay`} label={`Amount (${currency})`} required><em>{currency}</em><input disabled={!invoice} inputMode="decimal" min="0.01" onChange={(event) => setTyped(event.target.value)} step="0.01" type="number" value={amount} /></Field>
              <Field error={shown('date')} hint="The day the money arrived" label="Payment Date" required><DateInput max={pakistanToday()} onChange={(event) => setDate(event.target.value)} value={date} /></Field>
            </div>
            <div className="lx-field"><span>Payment Method *</span><Chips label="Payment method" onPick={setMethod} options={METHODS} value={method} /></div>
            <Field hint="Bank reference, cheque number or receipt number" label="Reference (optional)"><input maxLength="120" onChange={(event) => setReference(event.target.value)} value={reference} /></Field>
            {error && <p className="is-alert" role="alert">{error}</p>}
          </>}
    </Dialog>
  )
}
