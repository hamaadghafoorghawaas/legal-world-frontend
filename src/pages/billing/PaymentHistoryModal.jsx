import { AlertTriangle, Loader2, Printer, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Badge } from '../../components/UI'
import useModalFocus from '../../hooks/useModalFocus'
import {
  correctInvoicePayment,
  fetchInvoicePaymentReceipt,
  fetchInvoicePayments,
} from '../../services/billingService'

const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function formatDate(value) {
  const [year, month, day] = String(value || '').split('-').map(Number)
  if (!year || !month || !day) return '—'
  return `${String(day).padStart(2, '0')}-${monthNames[month - 1]}-${year}`
}

function formatMoney(value, currency = 'PKR') {
  const amount = Number(value || 0)
  return `${currency || 'PKR'} ${new Intl.NumberFormat('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0)}`
}

function ReceiptCard({ receipt }) {
  return <article className="payment-receipt-card">
    <header className="payment-receipt-header">
      <div><strong>{receipt.firm_name || '—'}</strong><span>{receipt.lawyer_name || '—'}</span></div>
      <div><h3>PAYMENT RECEIPT</h3><strong>{receipt.receipt_number}</strong><span>{receipt.status || 'Payment Received'}</span></div>
    </header>
    <section className="payment-receipt-parties">
      <div><span>Received From</span><strong>{receipt.received_from || '—'}</strong></div>
      <div><span>Invoice</span><strong>{receipt.invoice_number || '—'}</strong></div>
      <div><span>Linked Case</span><strong>{receipt.linked_case || 'Not linked'}</strong></div>
    </section>
    <dl className="payment-receipt-details">
      <div><dt>Payment Date</dt><dd>{formatDate(receipt.payment_date)}</dd></div>
      <div><dt>Payment Method</dt><dd>{receipt.payment_method || '—'}</dd></div>
      <div><dt>Transaction Reference</dt><dd>{receipt.transaction_reference || '—'}</dd></div>
      <div className="is-amount"><dt>Amount Received</dt><dd>{formatMoney(receipt.amount_received, receipt.currency)}</dd></div>
      <div><dt>Balance After This Payment</dt><dd>{formatMoney(receipt.balance_after_payment, receipt.currency)}</dd></div>
    </dl>
    <footer><strong>Thank you for your payment.</strong><p>This receipt acknowledges payment against the invoice noted above.</p></footer>
  </article>
}

export default function PaymentHistoryModal({ invoice, onClose, onSuccess, onViewInvoice, returnFocusElement = null }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [view, setView] = useState('history')
  const [receipt, setReceipt] = useState(null)
  const [receiptLoading, setReceiptLoading] = useState(false)
  const [correctionPayment, setCorrectionPayment] = useState(null)
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const correctionLock = useRef(false)
  const dialogRef = useModalFocus({ onClose, canClose: !submitting, returnFocusElement })

  const loadHistory = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setData(await fetchInvoicePayments(invoice.id))
    } catch (errorValue) {
      setError(errorValue.message || 'Unable to load payment history.')
    } finally {
      setLoading(false)
    }
  }, [invoice.id])

  useEffect(() => {
    let active = true
    fetchInvoicePayments(invoice.id)
      .then((response) => {
        if (active) setData(response)
      })
      .catch((errorValue) => {
        if (active) setError(errorValue.message || 'Unable to load payment history.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [invoice.id])

  const showReceipt = async (payment) => {
    setView('receipt')
    setReceipt(null)
    setReceiptLoading(true)
    setError('')
    try {
      setReceipt(await fetchInvoicePaymentReceipt(invoice.id, payment.id))
    } catch (errorValue) {
      setError(errorValue.message || 'Unable to load the payment receipt.')
    } finally {
      setReceiptLoading(false)
    }
  }

  const showCorrection = (payment) => {
    setCorrectionPayment(payment)
    setAmount(String(payment.amount))
    setReason('')
    setFieldErrors({})
    setError('')
    setView('correct')
  }

  const submitCorrection = async (event) => {
    event.preventDefault()
    if (correctionLock.current || correctionDisabled) return
    const nextErrors = {}
    if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) nextErrors.amount = 'Payment amount must be greater than zero.'
    if (Number(amount) === Number(correctionPayment?.amount)) nextErrors.amount = 'Enter a different amount.'
    if (!reason.trim()) nextErrors.reason = 'A correction reason is required.'
    if (Object.keys(nextErrors).length) {
      setFieldErrors(nextErrors)
      return
    }
    correctionLock.current = true
    setSubmitting(true)
    setError('')
    setFieldErrors({})
    try {
      await correctInvoicePayment(invoice.id, correctionPayment.id, {
        amount: Number(amount),
        reason: reason.trim(),
      })
      await loadHistory()
      setView('history')
      setCorrectionPayment(null)
      onSuccess?.('Payment corrected. Invoice balance, status, and activity timeline updated.')
    } catch (errorValue) {
      setFieldErrors(errorValue.fieldErrors || {})
      setError(errorValue.message || 'Unable to correct this payment.')
    } finally {
      correctionLock.current = false
      setSubmitting(false)
    }
  }

  const invoiceSummary = data?.invoice || invoice
  const correctedAmount = Number(amount)
  const amountIsPositive = Number.isFinite(correctedAmount) && correctedAmount > 0
  const amountIsUnchanged = amount !== '' && correctedAmount === Number(correctionPayment?.amount)
  const correctionAmountError = fieldErrors.amount
    || (amount !== '' && !amountIsPositive ? 'Payment amount must be greater than zero.' : '')
    || (amountIsUnchanged ? 'Enter a different amount.' : '')
  const correctionDisabled = submitting || !amountIsPositive || amountIsUnchanged || !reason.trim()
  const closeCorrection = () => {
    setView('history')
    setCorrectionPayment(null)
    setError('')
    setFieldErrors({})
  }

  return <div className={`action-modal-backdrop${view === 'receipt' ? ' payment-receipt-print-root' : ''}`} onMouseDown={(event) => {
    if (event.target !== event.currentTarget || submitting) return
    if (view === 'correct') closeCorrection()
    else onClose()
  }} role="presentation">
    <section aria-label={`Payment history for ${invoiceSummary.invoice_number || invoice.id}`} aria-modal="true" className={`action-modal payment-history-modal local-action-flow is-${view}`} ref={dialogRef} role="dialog" tabIndex={-1}>
      <header className="prototype-modal-header">
        <h2>{view === 'receipt' ? `Payment Receipt — ${receipt?.receipt_number || ''}` : view === 'correct' ? `Correct Payment — ${correctionPayment?.receipt_number || ''}` : `Payment History — ${invoiceSummary.invoice_number || invoice.id}`}</h2>
        <button aria-label={view === 'correct' ? 'Close payment correction' : 'Close payment history'} className="icon-button" disabled={submitting} onClick={view === 'correct' ? closeCorrection : onClose} type="button"><X size={18} /></button>
      </header>

      {view === 'receipt' ? <>
        {receiptLoading ? <div className="billing-modal-skeleton" role="status"><span /><span /><span /></div> : error ? <div className="billing-modal-error" role="alert"><AlertTriangle size={22} /><div><strong>Receipt unavailable</strong><p>{error}</p></div></div> : receipt && <ReceiptCard receipt={receipt} />}
        <footer className="prototype-modal-actions payment-history-actions"><button className="secondary-button" onClick={onClose} type="button">Close</button><button className="secondary-button" onClick={() => { setView('history'); setError('') }} type="button">← Payment History</button><button className="primary-button" disabled={!receipt} onClick={() => window.print()} type="button"><Printer size={16} />Print / Save PDF</button></footer>
      </> : view === 'correct' ? <form className="payment-correction-form" onSubmit={submitCorrection}>
        <div className="payment-correction-info"><strong>{invoiceSummary.invoice_number || invoice.id} · {invoiceSummary.client_name || '—'}</strong><span>Receipt: {correctionPayment?.receipt_number} · Original record retained in correction history.</span></div>
        <div className="payment-correction-amounts">
          <label><span>Current Payment</span><input readOnly value={formatMoney(correctionPayment?.amount, invoiceSummary.currency)} /></label>
          <label><span>Corrected Amount (PKR) *</span><input aria-invalid={Boolean(correctionAmountError)} min="0.01" onChange={(event) => { setAmount(event.target.value); setFieldErrors((current) => ({ ...current, amount: '' })) }} required step="0.01" type="number" value={amount} />{correctionAmountError && <small className="billing-field-error">{correctionAmountError}</small>}</label>
        </div>
        <label><span>Reason for Correction *</span><textarea aria-invalid={Boolean(fieldErrors.reason)} onChange={(event) => { setReason(event.target.value); setFieldErrors((current) => ({ ...current, reason: '' })) }} placeholder="Explain why this payment needs correction" required rows="4" value={reason} />{fieldErrors.reason && <small className="billing-field-error">{fieldErrors.reason}</small>}</label>
        <div className="payment-correction-warning">This changes the payment amount and the invoice balance. The previous amount, reason, user and time will be kept in the audit history.</div>
        {error && <div className="record-payment-error" role="alert"><AlertTriangle size={17} /><span>{error}</span></div>}
        <footer className="prototype-modal-actions"><button className="secondary-button" disabled={submitting} onClick={closeCorrection} type="button">Close</button><button className="primary-button" disabled={correctionDisabled} type="submit">{submitting && <Loader2 className="spin" size={16} />}{submitting ? 'Correcting...' : 'Confirm Correction'}</button></footer>
      </form> : <>
        {loading ? <div className="billing-modal-skeleton" role="status"><span /><span /><span /></div> : error ? <div className="billing-modal-error" role="alert"><AlertTriangle size={22} /><div><strong>Payment history unavailable</strong><p>{error}</p></div><button className="secondary-button" onClick={loadHistory} type="button">Retry</button></div> : <>
          <div className="payment-history-summary"><div><span>Client</span><strong>{invoiceSummary.client_name || '—'}</strong></div><div><span>Invoice Total</span><strong>{formatMoney(invoiceSummary.total_amount, invoiceSummary.currency)}</strong></div><div><span>Paid</span><strong>{formatMoney(invoiceSummary.paid_amount, invoiceSummary.currency)}</strong></div><div><span>Balance</span><strong>{formatMoney(invoiceSummary.balance_amount, invoiceSummary.currency)}</strong></div></div>
          {data?.payments?.length ? <div className="payment-history-table-wrap"><table className="payment-history-table"><thead><tr><th>Receipt</th><th>Date</th><th>Amount</th><th>Method</th><th>Reference</th><th>Action</th></tr></thead><tbody>{data.payments.map((payment) => <tr key={payment.id}><td><button className="payment-history-link" onClick={() => showReceipt(payment)} type="button">{payment.receipt_number}</button>{payment.is_corrected && <Badge tone="warning">Corrected</Badge>}</td><td>{formatDate(payment.payment_date)}</td><td>{formatMoney(payment.amount, invoiceSummary.currency)}</td><td>{payment.method || '—'}</td><td>{payment.reference || '—'}</td><td><button className="payment-row-action" onClick={() => showReceipt(payment)} type="button">View Receipt</button><button className="payment-row-action" onClick={() => showCorrection(payment)} type="button">Correct</button></td></tr>)}</tbody></table></div> : <div className="billing-modal-empty"><strong>No payments recorded</strong></div>}
        </>}
        <footer className="prototype-modal-actions payment-history-actions"><button className="secondary-button" onClick={onClose} type="button">Close</button><button className="primary-button" onClick={() => onViewInvoice(invoiceSummary)} type="button">View Invoice</button></footer>
      </>}
    </section>
  </div>
}
