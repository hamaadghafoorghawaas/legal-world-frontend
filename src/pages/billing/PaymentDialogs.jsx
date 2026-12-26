import { useState } from 'react'
import Dialog from '../../components/Dialog'
import Sym from '../../components/Sym'
import { correctInvoicePayment, fetchInvoicePaymentReceipt } from '../../services/billingService'
import { money, shortDate, useLoad } from '../clients/clientData'
import { EmptyState } from '../clients/ClientParts'
import { nameOf } from './billingData'
import { Field } from './BillingParts'

export function Receipt({ invoiceId, paymentId, onClose }) {
  const receipt = useLoad(() => fetchInvoicePaymentReceipt(invoiceId, paymentId))
  const data = receipt.data
  const facts = data && [
    ['Received from', data.received_from], ['Invoice', data.invoice_number], ['Case', data.linked_case || 'Not linked'], ['Payment date', shortDate(data.payment_date)],
    ['Method', data.payment_method], ['Reference', data.transaction_reference], ['Balance after this payment', money(data.balance_after_payment, data.currency)],
  ]
  return (
    <Dialog cancelLabel="Close" footer={data && <button className="lw-btn is-primary" type="submit"><Sym name="picture_as_pdf" size={20} />Print / Save PDF</button>} onClose={onClose} onSubmit={() => window.print()} title="Payment receipt">
      {receipt.error ? <EmptyState action={<button className="lw-btn is-tonal" onClick={receipt.reload} type="button"><Sym name="refresh" size={20} />Try again</button>} icon="cloud_off" title="Couldn’t load the receipt">Check your internet connection and try again.</EmptyState>
        : !data ? <div aria-label="Loading receipt" className="lw-skeleton-rows" role="status">{[1, 2, 3].map((row) => <div key={row}><span><b /><b /></span></div>)}</div>
          : <article className="bl-paper bl-receipt">
            <header><div><b>{data.firm_name || 'Legal World'}</b><small>{data.lawyer_name}</small></div><div className="bl-title"><h3>RECEIPT</h3><small>{data.receipt_number}</small></div></header>
            <dl className="bf-facts">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || '—'}</dd></div>)}<div className="bl-received"><dt>Amount received</dt><dd>{money(data.amount_received, data.currency)}</dd></div></dl>
            <p>Thank you for your payment.</p>
          </article>}
    </Dialog>
  )
}

export function CorrectPayment({ invoice, payment, onClose, onDone }) {
  const [amount, setAmount] = useState(String(Number(payment.amount)))
  const [reason, setReason] = useState('')
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState({})
  const wrong = !(Number(amount) > 0) ? 'Enter an amount above zero' : Number(amount) === Number(payment.amount) ? 'Enter a different amount' : ''
  const submit = async () => {
    setTried(true)
    if (wrong || !reason.trim() || busy) return
    setBusy(true)
    setFailure({})
    try {
      await correctInvoicePayment(invoice.id, payment.id, { amount: Number(amount), reason: reason.trim() })
      onClose()
      onDone('Payment corrected. The invoice balance is updated.')
    } catch (problem) {
      setFailure({ ...problem.fieldErrors, all: problem.message || 'The payment could not be corrected. Try again.' })
      setBusy(false)
    }
  }
  return (
    <Dialog busy={busy} footer={<button className="lw-btn is-primary" disabled={busy} type="submit">{busy ? 'Saving…' : 'Correct payment'}</button>} onClose={onClose} onSubmit={submit} title="Correct payment">
      <p className="bl-lead">{nameOf(invoice)} · {payment.receipt_number} · now {money(payment.amount, invoice.currency)}</p>
      <Field error={failure.amount || (tried && wrong) || ''} label={`Correct amount (${invoice.currency})`} required><em>{invoice.currency}</em><input min="0.01" onChange={(event) => setAmount(event.target.value)} step="0.01" type="number" value={amount} /></Field>
      <Field error={failure.reason || (tried && !reason.trim() ? 'Say why the amount changes' : '')} label="Reason" required><textarea maxLength="500" onChange={(event) => setReason(event.target.value)} placeholder="e.g. Typed one zero too many" rows="3" value={reason} /></Field>
      <p className="cs-hint"><Sym name="history" size={18} />This changes the invoice balance. The old amount, the reason and your name stay in the history.</p>
      {failure.all && !failure.amount && !failure.reason && <p className="is-alert" role="alert">{failure.all}</p>}
    </Dialog>
  )
}
