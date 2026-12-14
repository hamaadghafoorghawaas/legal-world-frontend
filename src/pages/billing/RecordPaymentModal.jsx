import { AlertTriangle, CheckCircle2, Loader2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import useModalFocus from '../../hooks/useModalFocus'
import { fetchInvoices, recordInvoicePayment } from '../../services/billingService'

const todayValue = () => new Date().toISOString().slice(0, 10)
const money = (value) => `PKR ${new Intl.NumberFormat('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value || 0))}`
const eligibleForPayment = (invoice) => Number(invoice.balance_amount || 0) > 0 && !['Draft', 'Paid', 'Cancelled', 'Archived'].includes(invoice.status) && !invoice.is_archived

export default function RecordPaymentModal({ invoiceId = '', onClose, onSuccess, returnFocusElement = null }) {
  const formRef = useRef(null)
  const submissionLock = useRef(false)
  const [invoices, setInvoices] = useState([])
  const [selectedInvoiceId, setSelectedInvoiceId] = useState(invoiceId ? String(invoiceId) : '')
  const [amount, setAmount] = useState('')
  const [paymentDate, setPaymentDate] = useState(todayValue())
  const [paymentMethod, setPaymentMethod] = useState('Bank Transfer')
  const [reference, setReference] = useState('')
  const [reviewing, setReviewing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')
  const dialogRef = useModalFocus({ onClose, canClose: !submitting, returnFocusElement })

  const selectedInvoice = useMemo(
    () => invoices.find((invoice) => String(invoice.id) === String(selectedInvoiceId)) || null,
    [invoices, selectedInvoiceId],
  )
  const numericAmount = Number(amount)
  const invalidAmount = amount !== '' && (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > Number(selectedInvoice?.balance_amount || 0))
  const submitDisabled = loading || submitting || !selectedInvoice || !paymentDate || amount === '' || invalidAmount

  useEffect(() => {
    let active = true
    fetchInvoices({ page_size: 200, ordering: '-due_date' })
      .then((response) => {
        if (!active) return
        const eligible = (response.items || []).filter(eligibleForPayment)
        setInvoices(eligible)
        setSelectedInvoiceId((current) => eligible.some((invoice) => String(invoice.id) === String(current)) ? current : '')
      })
      .catch((errorValue) => {
        if (active) setError(errorValue.message || 'Unable to load outstanding invoices.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  const retryLoad = () => {
    setLoading(true)
    setError('')
    fetchInvoices({ page_size: 200, ordering: '-due_date' })
      .then((response) => {
        const eligible = (response.items || []).filter(eligibleForPayment)
        setInvoices(eligible)
        setSelectedInvoiceId((current) => eligible.some((invoice) => String(invoice.id) === String(current)) ? current : '')
      })
      .catch((errorValue) => setError(errorValue.message || 'Unable to load outstanding invoices.'))
      .finally(() => setLoading(false))
  }

  const submit = (event) => {
    event.preventDefault()
    if (submissionLock.current || submitDisabled) return
    if (!formRef.current?.reportValidity()) return
    setReviewing(true)
  }

  const confirmPayment = async () => {
    if (submissionLock.current || submitDisabled) return
    submissionLock.current = true
    setSubmitting(true)
    setError('')
    try {
      const updatedInvoice = await recordInvoicePayment(selectedInvoiceId, {
        amount: numericAmount,
        payment_date: paymentDate,
        payment_method: paymentMethod,
        reference_number: reference.trim(),
        remarks: '',
        bank_account_id: null,
      })
      setSuccess(true)
      onSuccess?.(`Payment recorded. Invoice balance and status updated to ${updatedInvoice.status || 'updated'}.`)
    } catch (errorValue) {
      setError(errorValue.message || 'Unable to record payment. Please try again.')
    } finally {
      submissionLock.current = false
      setSubmitting(false)
    }
  }

  return <div className="action-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !submitting && onClose()} role="presentation">
    <section aria-label="Record Payment" aria-modal="true" className="action-modal record-payment-modal local-action-flow" ref={dialogRef} role="dialog" tabIndex={-1}>
      <header className="prototype-modal-header"><h2>Record Payment</h2><button aria-label="Close record payment" className="icon-button" disabled={submitting} onClick={onClose} type="button"><X size={18} /></button></header>
      {success ? <div className="record-payment-success"><CheckCircle2 size={34} /><strong>Payment Recorded</strong><p>The invoice balance, status, and activity timeline have been updated.</p><button className="primary-button" onClick={onClose} type="button">Done</button></div> : loading ? <div className="billing-modal-skeleton" role="status"><span /><span /><span /></div> : error && !invoices.length ? <div className="billing-modal-error" role="alert"><AlertTriangle size={22} /><div><strong>Invoices unavailable</strong><p>{error}</p></div><button className="secondary-button" onClick={retryLoad} type="button">Retry</button></div> : !invoices.length ? <div className="billing-modal-empty"><CheckCircle2 size={28} /><strong>There are no outstanding invoices.</strong><p>Draft, paid, cancelled, and archived invoices are excluded.</p></div> : <form className="record-payment-modal-form" onSubmit={submit} ref={formRef}>
        <div className="record-payment-fields">
          <label className="is-wide"><span>Invoice</span><select onChange={(event) => { setSelectedInvoiceId(event.target.value); setAmount(''); setError(''); setReviewing(false) }} required value={selectedInvoiceId}><option value="">Choose an invoice</option>{invoices.map((invoice) => <option key={invoice.id} value={String(invoice.id)}>{invoice.invoice_number || `#${invoice.id}`} — {invoice.client_name || invoice.client}</option>)}</select></label>
          <label><span>Payment Amount (PKR)</span><input aria-invalid={invalidAmount} max={selectedInvoice?.balance_amount || undefined} min="0.01" onChange={(event) => { setAmount(event.target.value); setError(''); setReviewing(false) }} placeholder="Amount received" required step="0.01" type="number" value={amount} />{invalidAmount && <small className="billing-field-error">Enter a positive amount no greater than {money(selectedInvoice?.balance_amount)}.</small>}</label>
          <label><span>Payment Date</span><input onChange={(event) => { setPaymentDate(event.target.value); setReviewing(false) }} required type="date" value={paymentDate} /></label>
          <label><span>Payment Method</span><select onChange={(event) => { setPaymentMethod(event.target.value); setReviewing(false) }} value={paymentMethod}><option>Bank Transfer</option><option>Cash</option><option>Cheque</option><option>Online Payment</option></select></label>
          <label><span>Reference (optional)</span><input onChange={(event) => { setReference(event.target.value); setReviewing(false) }} placeholder="Transaction reference" value={reference} /></label>
        </div>
        <p className="record-payment-balance">Outstanding balance: {money(selectedInvoice?.balance_amount)}</p>
        {error && <div className="record-payment-error" role="alert"><AlertTriangle size={17} /><span>{error}</span></div>}
        {reviewing && selectedInvoice && <section className="record-payment-review" aria-live="polite"><strong>Confirm payment details</strong><dl><div><dt>Invoice</dt><dd>{selectedInvoice.invoice_number || `#${selectedInvoice.id}`}</dd></div><div><dt>Client</dt><dd>{selectedInvoice.client_name || selectedInvoice.client || '—'}</dd></div><div><dt>Amount</dt><dd>{money(numericAmount)}</dd></div><div><dt>Date</dt><dd>{new Intl.DateTimeFormat('en-PK', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${paymentDate}T00:00:00`))}</dd></div><div><dt>Method</dt><dd>{paymentMethod}</dd></div></dl><p>This payment will be recorded against the selected invoice.</p></section>}
        <footer className="prototype-modal-actions"><button className="secondary-button" disabled={submitting} onClick={onClose} type="button">Close</button>{reviewing ? <><button className="secondary-button" disabled={submitting} onClick={() => setReviewing(false)} type="button">Back to edit</button><button className="primary-button" disabled={submitDisabled} onClick={confirmPayment} type="button">{submitting && <Loader2 className="spin" size={16} />}{submitting ? 'Saving...' : 'Confirm & save payment'}</button></> : <button className="primary-button" disabled={submitDisabled} type="submit">Review payment</button>}</footer>
      </form>}
    </section>
  </div>
}
