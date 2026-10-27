import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  CalendarDays,
  ExternalLink,
  History,
  Loader2,
  Save,
  WalletCards,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'
import { fetchClients } from '../../services/clientService'
import { fetchInvoice, fetchInvoiceSettings, fetchInvoices, recordInvoicePayment } from '../../services/billingService'

const sections = [
  ['payment-details', 'Payment', WalletCards],
  ['payment-review', 'Review', CheckCircle2],
]

const hasValue = (value) => value !== null && value !== undefined && value !== false && String(value).trim().length > 0
const todayDateValue = () => new Date().toISOString().slice(0, 10)
const referenceRequiredMethods = new Set(['Bank transfer', 'Cheque', 'Mobile wallet', 'JazzCash', 'Easypaisa'])

const statusFromFields = (fields) => {
  const filledFields = fields.filter(hasValue).length
  if (filledFields === fields.length) return 'Completed'
  if (filledFields > 0) return 'In progress'
  return 'Not started'
}

function SectionCard({ id, index, title, status, icon: Icon, isOpen, onToggle, children }) {
  return (
    <section className={`case-card client-accordion add-case-ref-accordion ${isOpen ? 'is-open' : ''}`} id={id}>
      <button aria-expanded={isOpen} className="client-accordion-head" onClick={onToggle} type="button">
        <span className="case-card-title"><span><Icon size={18} /></span><div><h2>{index}. {title}</h2><p>{status}</p></div></span>
        <span className="add-case-section-actions"><small className={status === 'Completed' ? 'is-complete' : status === 'In progress' ? 'is-active' : ''}>{status}</small><ChevronDown size={18} /></span>
      </button>
      <div className="client-accordion-body" hidden={!isOpen}>{children}</div>
    </section>
  )
}

function moneyFormat(value) {
  if (!value && value !== 0) return 'PKR 0'
  return `PKR ${new Intl.NumberFormat('en-PK').format(Number(value || 0))}`
}

function displayDate(value) {
  if (!value) return '--'
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en-PK', { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
}

function validatePayment(values, invoice, bankAccounts) {
  if (!values.clientId) return 'Choose the client making this payment.'
  if (!values.invoiceId || !invoice) return 'Choose an open invoice to pay.'
  if (!values.paymentDate) return 'Enter the payment date.'
  const amount = Number(values.amountPaid)
  if (!Number.isFinite(amount) || amount <= 0) return 'Payment amount must be greater than zero.'
  if (amount > Number(invoice.balance_amount || 0)) return `Payment amount cannot exceed the outstanding balance of ${moneyFormat(invoice.balance_amount)}.`
  if (referenceRequiredMethods.has(values.paymentMethod) && !String(values.referenceNumber || '').trim()) return `Enter the transaction reference for this ${values.paymentMethod.toLowerCase()} payment.`
  if (values.paymentMethod === 'Bank transfer' && bankAccounts.length > 0 && !values.bankAccount) return 'Choose the receiving bank account for this bank transfer.'
  return ''
}

function RecordPayment() {
  const formRef = useRef(null)
  const paymentLockRef = useRef(false)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const invoiceId = searchParams.get('invoiceId')

  const [clients, setClients] = useState([])
  const [invoices, setInvoices] = useState([])
  const [invoiceDetail, setInvoiceDetail] = useState(null)
  const [bankAccounts, setBankAccounts] = useState([])
  const [openSection, setOpenSection] = useState('payment-details')
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [loading, setLoading] = useState(false)
  const [loadingClients, setLoadingClients] = useState(false)
  const [loadingInvoice, setLoadingInvoice] = useState(false)
  const [error, setError] = useState('')
  const [recordedStatus, setRecordedStatus] = useState('')
  const [formData, setFormData] = useState({
    clientId: '',
    invoiceId: invoiceId || '',
    amountPaid: '',
    paymentDate: todayDateValue(),
    paymentMethod: 'Bank transfer',
    referenceNumber: '',
    remarks: '',
    bankAccount: '',
  })

  const selectedInvoice = useMemo(() => invoiceDetail || invoices.find((invoice) => String(invoice.id) === String(formData.invoiceId)) || null, [invoiceDetail, invoices, formData.invoiceId])

  const sectionStatuses = useMemo(() => ({
    'payment-details': statusFromFields([
      formData.clientId,
      formData.invoiceId,
      formData.amountPaid,
      formData.paymentDate,
      formData.paymentMethod,
    ]),
    'payment-review': statusFromFields([
      selectedInvoice?.id,
      selectedInvoice?.client_name || selectedInvoice?.client,
      formData.amountPaid,
      selectedInvoice?.balance_amount,
      formData.paymentDate,
      formData.remarks,
    ]),
  }), [formData, selectedInvoice])

  const loadClients = async () => {
    setLoadingClients(true)
    setError('')
    try {
      const response = await fetchClients({ page_size: 1000 })
      setClients(response.items || [])
    } catch (errorValue) {
      setError(errorValue.message || 'Unable to load clients.')
    } finally {
      setLoadingClients(false)
    }
  }

  const loadInvoices = async (clientId) => {
    setLoadingInvoice(true)
    try {
      const params = { page_size: 200, ordering: '-due_date' }
      if (clientId) params.client = clientId
      const response = await fetchInvoices(params)
      setInvoices((response.items || []).filter((invoice) => Number(invoice.balance_amount || 0) > 0))
      if (!clientId) {
        return
      }
      if (!response.items.some((invoice) => String(invoice.id) === String(formData.invoiceId))) {
        setFormData((current) => ({ ...current, invoiceId: '' }))
      }
    } catch (errorValue) {
      setError(errorValue.message || 'Unable to load invoices.')
      setInvoices([])
    } finally {
      setLoadingInvoice(false)
    }
  }

  useEffect(() => {
    loadClients()
    fetchInvoiceSettings().then((settings) => {
      const accounts = Array.isArray(settings.bank_accounts) ? settings.bank_accounts : []
      setBankAccounts(accounts)
    }).catch(() => {})
  }, [])

  useEffect(() => {
    let active = true
    if (!formData.invoiceId) {
      setInvoiceDetail(null)
      return undefined
    }
    fetchInvoice(formData.invoiceId).then((invoice) => { if (active) setInvoiceDetail(invoice) }).catch(() => { if (active) setInvoiceDetail(null) })
    return () => { active = false }
  }, [formData.invoiceId])

  useEffect(() => {
    let active = true
    const init = async () => {
      if (!invoiceId) return
      try {
        const invoice = await fetchInvoice(invoiceId)
        if (!active) return
        const clientId = String(invoice.client || '')
        setFormData((current) => ({
          ...current,
          clientId,
          invoiceId: String(invoice.id),
        }))
        await loadInvoices(clientId)
        if (clients.length === 0) {
          const response = await fetchClients({ page_size: 1000 })
          if (active) setClients(response.items || [])
        }
      } catch (errorValue) {
        if (!active) return
        setError(errorValue.message || 'Unable to load selected invoice.')
      }
    }
    init()
    return () => {
      active = false
    }
  }, [invoiceId])

  useEffect(() => {
    if (!formData.clientId) {
      setInvoices([])
      if (formData.invoiceId) setFormData((current) => ({ ...current, invoiceId: '' }))
      return
    }
    loadInvoices(formData.clientId)
  }, [formData.clientId])

  const setField = (field, value) => {
    if (field === 'amountPaid' && (String(value).trim().startsWith('-') || Number(value) < 0)) {
      setError('Negative payments are not allowed.')
      return
    }
    setError('')
    setFormData((current) => ({ ...current, [field]: value }))
  }

  const hasUnsavedChanges = useMemo(() => {
    const values = Object.entries(formData)
    return values.some(([key, value]) => value)
  }, [formData])

  const toggleSection = (section) => setOpenSection((current) => (current === section ? '' : section))

  const jumpToSection = (section) => {
    setOpenSection(section)
    window.requestAnimationFrame(() => document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    const validationMessage = validatePayment(formData, selectedInvoice, bankAccounts)
    if (validationMessage) {
      setError(validationMessage)
      formRef.current?.querySelector(':invalid')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    if (!formRef.current?.reportValidity()) {
      formRef.current?.querySelector(':invalid')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    processAction()
  }

  const requestLeave = (event, target) => {
    if (!hasUnsavedChanges) return
    event.preventDefault()
    setLeaveTarget(target)
    setFlow('leave')
  }

  const processAction = async () => {
    if (paymentLockRef.current) return
    const validationMessage = validatePayment(formData, selectedInvoice, bankAccounts)
    if (validationMessage) {
      setError(validationMessage)
      setFlow('idle')
      return
    }
    paymentLockRef.current = true
    setFlow('saving')
    setError('')
    try {
      const updatedInvoice = await recordInvoicePayment(formData.invoiceId, {
        amount: Number(formData.amountPaid),
        payment_date: formData.paymentDate,
        payment_method: formData.paymentMethod,
        reference_number: formData.referenceNumber,
        remarks: formData.remarks,
        bank_account_id: formData.bankAccount ? Number(formData.bankAccount) : null,
      })
      setInvoiceDetail(updatedInvoice)
      setRecordedStatus(updatedInvoice.status || 'Updated')
      setFlow('success')
      setInvoices((current) => current.filter((invoice) => String(invoice.id) !== String(formData.invoiceId)))
      setFormData((current) => ({ ...current, amountPaid: '', referenceNumber: '', remarks: '' }))
    } catch (errorValue) {
      setFlow('idle')
      setError(errorValue.message || 'Unable to record payment.')
    } finally {
      paymentLockRef.current = false
    }
  }

  const saveAndLeave = async () => {
    if (flow === 'leave') {
      setFlow('saving')
      await processAction()
      if (flow === 'success') {
        navigate(leaveTarget ?? '/billing')
      } else {
        setFlow('leave')
      }
    }
  }

  return (
    <section className="add-case-page add-case-page--clean add-case-entry-page add-case-reference-page invoice-form-page" aria-label="Record payment workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, '/billing')} to="/billing"><ArrowLeft size={14} />Back to Billing</Link>
          <h1>Record Payment</h1>
          <p>Post cash, bank, cheque, or mobile wallet payment against an invoice.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="RecordPayment" />
        </div>
      </header>

      {/* <nav className="add-case-progress invoice-small-progress" aria-label="Record payment progress">
        {sections.map(([id, title], index) => {
          const status = sectionStatuses[id]
          return <button className={[openSection === id ? 'is-active' : '', status === 'Completed' ? 'is-complete' : ''].filter(Boolean).join(' ')} key={id} onClick={() => jumpToSection(id)} type="button">
            <span>{status === 'Completed' ? <CheckCircle2 size={14} /> : index + 1}</span>
            <strong>{title}</strong>
            <small>{status}</small>
          </button>
        })}
      </nav> */}

      <section className="case-create-shell">
        {(loadingClients || loadingInvoice || loading) && (
          <div className="action-modal-backdrop" role="presentation">
            <section className="action-modal" aria-label="Loading payment form">
              <div className="action-modal-heading"><span className="action-modal-icon is-loading"><Loader2 size={21} /></span><div><strong>Loading</strong><p>Please wait while we prepare the payment form.</p></div></div>
            </section>
          </div>
        )}

        <form aria-label="Record payment form" className="case-create-form client-short-form" id="record-payment-form" ref={formRef} onSubmit={handleSubmit}>
          <div className="payment-builder">
            <div className="payment-editor">
              <SectionCard icon={WalletCards} id="payment-details" index={1} isOpen={openSection === 'payment-details'} onToggle={() => toggleSection('payment-details')} status={sectionStatuses['payment-details']} title="Payment Details">
                <div className="payment-details-grid">
                  <label><span>Client *</span><select value={formData.clientId} onChange={(event) => setField('clientId', event.target.value)} required><option value="" disabled>Select client</option>{clients.map((client) => <option key={client.id} value={String(client.id)}>{client.name}</option>)}</select></label>
                  <label><span>Invoice *</span><select value={formData.invoiceId} onChange={(event) => setField('invoiceId', event.target.value)} required><option value="" disabled>Select invoice</option>{invoices.map((invoice) => <option key={invoice.id} value={String(invoice.id)}>{invoice.invoice_number || `#${invoice.id}`} ({moneyFormat(invoice.total_amount || 0)})</option>)}</select></label>
                </div>
                <div className="payment-invoice-facts"><div><CalendarDays size={17} /><span>Invoice Date<strong>{displayDate(selectedInvoice?.invoice_date)}</strong></span></div><div><CalendarDays size={17} /><span>Due Date<strong>{displayDate(selectedInvoice?.due_date)}</strong></span></div><div><WalletCards size={17} /><span>Outstanding Balance<strong>{moneyFormat(selectedInvoice?.balance_amount || 0)}</strong></span></div></div>
                <div className="payment-details-grid">
                  <label><span>Payment Date *</span><input onChange={(event) => setField('paymentDate', event.target.value)} required type="date" value={formData.paymentDate} /></label>
                  <label><span>Amount Received *</span><input max={selectedInvoice?.balance_amount || undefined} min="0" onChange={(event) => setField('amountPaid', event.target.value)} onKeyDown={(event) => { if (['-', '+', 'e', 'E'].includes(event.key)) event.preventDefault() }} placeholder="PKR amount" required step="0.01" type="number" value={formData.amountPaid} /></label>
                  <label><span>Payment Method *</span><select onChange={(event) => setField('paymentMethod', event.target.value)} value={formData.paymentMethod}><option>Bank transfer</option><option>Cash</option><option>Cheque</option><option>Mobile wallet</option><option>JazzCash</option><option>Easypaisa</option></select></label>
                  <label><span>Transaction Reference {referenceRequiredMethods.has(formData.paymentMethod) ? '*' : '(Optional)'}</span><input onChange={(event) => setField('referenceNumber', event.target.value)} placeholder="Cheque, wallet, or transaction number" required={referenceRequiredMethods.has(formData.paymentMethod)} value={formData.referenceNumber} /></label>
                  <label className="payment-bank-select"><span>Receiving Bank Account {formData.paymentMethod === 'Bank transfer' && bankAccounts.length > 0 ? '*' : '(Optional)'}</span><select onChange={(event) => setField('bankAccount', event.target.value)} required={formData.paymentMethod === 'Bank transfer' && bankAccounts.length > 0} value={formData.bankAccount}><option value="">Select bank account</option>{bankAccounts.map((account, index) => { const reference = account.iban_number || account.account_number || ''; return <option key={account.id} value={String(account.id)}>{[account.bank_name, account.account_holder_name, account.account_number]
  .filter(Boolean)
  .join(' · ') || `Bank account ${index + 1}`}
</option> })}</select></label>
                  <label className="payment-note"><span>Payment Note (Optional)</span><textarea onChange={(event) => setField('remarks', event.target.value)} placeholder="Add a note for this payment..." value={formData.remarks} /></label>
                </div>
              </SectionCard>
            </div>
            <aside className="payment-summary" id="payment-review">
              <section className="payment-summary-card"><header><span><WalletCards size={19} /></span><div><h2>Invoice Summary</h2><p>Details of the selected invoice.</p></div><small>{selectedInvoice?.status || 'Pending'}</small></header><div className="payment-summary-body"><div className="payment-summary-ident"><div><strong>{selectedInvoice?.invoice_number || 'No invoice selected'}</strong><span>{selectedInvoice?.client_name || 'Select an invoice to continue'}</span></div>{selectedInvoice?.id && <Link className="payment-view-invoice local-action-flow" rel="noreferrer" target="_blank" to={`/billing/detail?invoiceId=${selectedInvoice.id}&readonly=1`}>View Invoice <ExternalLink size={15} /></Link>}</div><div className="payment-summary-dates"><span>Invoice Date<b>{displayDate(selectedInvoice?.invoice_date)}</b></span><span>Due Date<b>{displayDate(selectedInvoice?.due_date)}</b></span></div><div className="payment-summary-totals"><div><span>Invoice Total</span><b>{moneyFormat(selectedInvoice?.total_amount || 0)}</b></div><div><span>Total Paid (Before)</span><b>{moneyFormat(selectedInvoice?.paid_amount || 0)}</b></div><div><span>Payment Amount</span><b className="is-positive">+ {moneyFormat(formData.amountPaid)}</b></div><div><span>Total Paid (After)</span><b>{moneyFormat(Number(selectedInvoice?.paid_amount || 0) + Number(formData.amountPaid || 0))}</b></div><div className="is-balance"><span>Remaining Balance</span><b>{moneyFormat(Math.max(Number(selectedInvoice?.balance_amount || 0) - Number(formData.amountPaid || 0), 0))}</b></div></div><div className="payment-recent"><h3><History size={17} />Recent Payments</h3>{selectedInvoice?.payments?.length ? selectedInvoice.payments.slice(0, 3).map((payment) => <div key={payment.id}><span>{displayDate(payment.payment_date)}</span><span>{payment.payment_method}</span><b>{moneyFormat(payment.amount)}</b></div>) : <p>No previous payments recorded.</p>}</div></div></section>
            </aside>
          </div>
        </form>
      </section>

      <footer className="client-sticky-footer add-case-reference-footer">
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/billing')} to="/billing"><ArrowLeft size={15} />Back</Link>
        <span>
          <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/billing')} to="/billing">Cancel</Link>
          {/* <button className="secondary-button local-action-flow" type="button" onClick={() => {}}><Save size={16} />Save Note</button> */}
          <button className="primary-button local-action-flow" disabled={flow === 'saving'} form="record-payment-form" type="submit">Record Payment <ArrowRight size={16} /></button>
        </span>
      </footer>

      {error && <div role="status" className="action-toast"><AlertTriangle size={16} />{error}</div>}
      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Record payment action status" aria-modal="true" role="dialog">
            {flow === 'saving' && <div className="action-modal-heading"><span className="action-modal-icon is-loading"><Loader2 size={21} /></span><div><strong>Recording Payment...</strong><p>Please wait while Legal World records the payment.</p></div><div className="action-loading-bar"><span /></div></div>}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading"><span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span><div><strong>Payment Recorded Successfully</strong><p>The payment has been posted and the invoice status is now {recordedStatus || 'updated'}.</p></div></div>
                <div className="action-modal-actions">
                  <Link className="secondary-button local-action-flow" to="/billing">Open Receipt</Link>
                  <button className="secondary-button local-action-flow" onClick={() => {
                    setOpenSection('payment-details')
                    setFlow('idle')
                  }} type="button">Record Another Payment</button>
                  <Link className="primary-button local-action-flow" to="/billing">Go to Billing</Link>
                </div>
              </>
            )}
            {flow === 'leave' && (
              <>
                <div className="action-modal-heading"><span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span><div><strong>Unsaved Payment Information</strong><p>You have unsaved payment details.</p></div></div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button>
                  <button className="secondary-button local-action-flow" onClick={() => navigate(leaveTarget ?? '/billing')} type="button">Leave Without Saving</button>
                  <button className="primary-button local-action-flow" onClick={saveAndLeave} type="button">Save & Leave</button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </section>
  )
}

export default RecordPayment
