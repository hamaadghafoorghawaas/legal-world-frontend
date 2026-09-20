import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Loader2,
  Save,
  WalletCards,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'
import { fetchClients } from '../../services/clientService'
import { fetchInvoice, fetchInvoices, recordInvoicePayment } from '../../services/billingService'

const sections = [
  ['payment-details', 'Payment', WalletCards],
  ['payment-review', 'Review', CheckCircle2],
]

const hasValue = (value) => value !== null && value !== undefined && value !== false && String(value).trim().length > 0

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

function RecordPayment() {
  const formRef = useRef(null)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const invoiceId = searchParams.get('invoiceId')

  const [clients, setClients] = useState([])
  const [invoices, setInvoices] = useState([])
  const [openSection, setOpenSection] = useState('payment-details')
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [loading, setLoading] = useState(false)
  const [loadingClients, setLoadingClients] = useState(false)
  const [loadingInvoice, setLoadingInvoice] = useState(false)
  const [error, setError] = useState('')
  const [formData, setFormData] = useState({
    clientId: '',
    invoiceId: invoiceId || '',
    amountPaid: '',
    paymentDate: '',
    paymentMethod: 'Bank transfer',
    referenceNumber: '',
    remarks: '',
  })

  const selectedInvoice = useMemo(() => invoices.find((invoice) => String(invoice.id) === String(formData.invoiceId)) || null, [invoices, formData.invoiceId])

  const sectionStatuses = useMemo(() => ({
    'payment-details': statusFromFields([
      formData.clientId,
      formData.invoiceId,
      formData.amountPaid,
      formData.paymentDate,
      formData.paymentMethod,
      formData.referenceNumber,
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
      const params = { page_size: 200, status: 'unpaid', ordering: '-due_date' }
      if (clientId) params.client = clientId
      const response = await fetchInvoices(params)
      setInvoices(response.items || [])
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
  }, [])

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
    if (!formRef.current?.reportValidity()) {
      formRef.current?.querySelector(':invalid')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    setFlow('confirm')
  }

  const requestLeave = (event, target) => {
    if (!hasUnsavedChanges) return
    event.preventDefault()
    setLeaveTarget(target)
    setFlow('leave')
  }

  const processAction = async () => {
    setFlow('saving')
    setError('')
    try {
      await recordInvoicePayment(formData.invoiceId, {
        amount: Number(formData.amountPaid),
        payment_date: formData.paymentDate,
        payment_method: formData.paymentMethod,
        reference_number: formData.referenceNumber,
        remarks: formData.remarks,
      })
      setFlow('success')
      setInvoices((current) => current.filter((invoice) => String(invoice.id) !== String(formData.invoiceId)))
      setFormData((current) => ({ ...current, amountPaid: '', referenceNumber: '', remarks: '' }))
    } catch (errorValue) {
      setFlow('idle')
      setError(errorValue.message || 'Unable to record payment.')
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

      <nav className="add-case-progress invoice-small-progress" aria-label="Record payment progress">
        {sections.map(([id, title], index) => {
          const status = sectionStatuses[id]
          return <button className={[openSection === id ? 'is-active' : '', status === 'Completed' ? 'is-complete' : ''].filter(Boolean).join(' ')} key={id} onClick={() => jumpToSection(id)} type="button">
            <span>{status === 'Completed' ? <CheckCircle2 size={14} /> : index + 1}</span>
            <strong>{title}</strong>
            <small>{status}</small>
          </button>
        })}
      </nav>

      <section className="case-create-shell">
        {(loadingClients || loadingInvoice || loading) && (
          <div className="action-modal-backdrop" role="presentation">
            <section className="action-modal" aria-label="Loading payment form">
              <div className="action-modal-heading"><span className="action-modal-icon is-loading"><Loader2 size={21} /></span><div><strong>Loading</strong><p>Please wait while we prepare the payment form.</p></div></div>
            </section>
          </div>
        )}

        <form aria-label="Record payment form" className="case-create-form client-short-form" id="record-payment-form" ref={formRef} onSubmit={handleSubmit}>
          {sections.map(([id, title, Icon], index) => (
            <SectionCard
              icon={Icon}
              id={id}
              index={index + 1}
              isOpen={openSection === id}
              key={id}
              onToggle={() => toggleSection(id)}
              status={sectionStatuses[id]}
              title={title}
            >
              {id === 'payment-details' && (
                <div className="form-grid case-form-grid">
                  <label><span>Client *</span>
                    <select value={formData.clientId} onChange={(event) => setField('clientId', event.target.value)} required>
                      <option value="" disabled>Select client</option>
                      {clients.map((client) => <option key={client.id} value={String(client.id)}>{client.name}</option>)}
                    </select>
                  </label>
                  <label><span>Invoice *</span>
                    <select value={formData.invoiceId} onChange={(event) => setField('invoiceId', event.target.value)} required>
                      <option value="" disabled>Select invoice</option>
                      {invoices.map((invoice) => (
                        <option key={invoice.id} value={String(invoice.id)}>{invoice.invoice_number || `#${invoice.id}`}</option>
                      ))}
                    </select>
                  </label>
                  <label><span>Amount Received *</span><input onChange={(event) => setField('amountPaid', event.target.value)} placeholder="PKR amount" required type="number" value={formData.amountPaid} /></label>
                  <label><span>Date *</span><input onChange={(event) => setField('paymentDate', event.target.value)} required type="date" value={formData.paymentDate} /></label>
                  <label><span>Payment Method</span>
                    <select onChange={(event) => setField('paymentMethod', event.target.value)} value={formData.paymentMethod}>
                      <option>Bank transfer</option>
                      <option>Cash</option>
                      <option>Cheque</option>
                      <option>JazzCash</option>
                      <option>Easypaisa</option>
                    </select>
                  </label>
                  <label><span>Reference No.</span><input onChange={(event) => setField('referenceNumber', event.target.value)} placeholder="Cheque / transaction number" value={formData.referenceNumber} /></label>
                </div>
              )}

              {id === 'payment-review' && (
                <>
                  <div className="briefcase-simple-review">
                    <div><strong>Invoice</strong><span>{selectedInvoice ? (selectedInvoice.invoice_number || `#${selectedInvoice.id}`) : 'Not selected'}</span></div>
                    <div><strong>Client</strong><span>{selectedInvoice ? (selectedInvoice.client_name || selectedInvoice.client || 'Unknown') : 'Unknown'}</span></div>
                    <div><strong>Received</strong><span>{moneyFormat(formData.amountPaid)}</span></div>
                    <div><strong>Balance</strong><span>{selectedInvoice ? moneyFormat(selectedInvoice.balance_amount || 0) : 'Pending'}</span></div>
                    <div><strong>Date</strong><span>{formData.paymentDate || 'Not selected'}</span></div>
                  </div>
                  <label className="case-wide case-final-notes"><span>Receipt Note</span><textarea onChange={(event) => setField('remarks', event.target.value)} placeholder="Optional note for receipt..." value={formData.remarks} /></label>
                </>
              )}
            </SectionCard>
          ))}
        </form>
      </section>

      <footer className="client-sticky-footer add-case-reference-footer">
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/billing')} to="/billing"><ArrowLeft size={15} />Back</Link>
        <span>
          <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/billing')} to="/billing">Cancel</Link>
          <button className="secondary-button local-action-flow" type="button" onClick={() => {}}><Save size={16} />Save Note</button>
          <button className="primary-button local-action-flow" form="record-payment-form" type="submit">Record Payment <ArrowRight size={16} /></button>
        </span>
      </footer>

      {error && <div role="status" className="action-toast"><AlertTriangle size={16} />{error}</div>}
      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Record payment action status" aria-modal="true" role="dialog">
            {flow === 'confirm' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><CircleHelp size={21} /></span>
                  <div><strong>Record Payment?</strong><p>Please confirm the payment information before recording this payment.</p></div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button>
                  <button className="primary-button local-action-flow" onClick={processAction} type="button">Record Payment</button>
                </div>
              </>
            )}
            {flow === 'saving' && <div className="action-modal-heading"><span className="action-modal-icon is-loading"><Loader2 size={21} /></span><div><strong>Recording Payment...</strong><p>Please wait while Legal World records the payment.</p></div><div className="action-loading-bar"><span /></div></div>}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading"><span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span><div><strong>Payment Recorded Successfully</strong><p>The payment has been posted against the invoice.</p></div></div>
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
