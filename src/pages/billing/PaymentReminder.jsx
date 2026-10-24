import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BellRing,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Loader2,
  Send,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'
import { fetchClients } from '../../services/clientService'
import { fetchInvoice, fetchInvoices, sendInvoiceReminder } from '../../services/billingService'

const sections = [
  ['reminder-details', 'Reminder', BellRing, 'In progress'],
  ['reminder-preview', 'Preview', Send, 'Not started'],
]

function SectionCard({ id, index, title, status, icon: Icon, isOpen, onToggle, children }) {
  return (
    <section className={`case-card client-accordion add-case-ref-accordion ${isOpen ? 'is-open' : ''}`} id={id}>
      <button aria-expanded={isOpen} className="client-accordion-head" onClick={onToggle} type="button">
        <span className="case-card-title"><span><Icon size={18} /></span><div><h2>{index}. {title}</h2><p>{status}</p></div></span>
        <span className="add-case-section-actions"><small className={status === 'In progress' ? 'is-active' : ''}>{status}</small><ChevronDown size={18} /></span>
      </button>
      {isOpen && <div className="client-accordion-body">{children}</div>}
    </section>
  )
}

function PaymentReminder() {
  const formRef = useRef(null)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const invoiceParam = searchParams.get('invoiceId')
  const isInvoiceLocked = Boolean(invoiceParam)

  const [clients, setClients] = useState([])
  const [invoices, setInvoices] = useState([])
  const [loadedInvoice, setLoadedInvoice] = useState(null)
  const [openSection, setOpenSection] = useState('reminder-details')
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [loadingClients, setLoadingClients] = useState(false)
  const [loadingInvoice, setLoadingInvoice] = useState(false)
  const [error, setError] = useState('')
  const [formData, setFormData] = useState({
    clientId: '',
    invoiceId: invoiceParam || '',
    channel: 'Email',
    tone: 'Polite',
    message: 'Dear Client, this is a gentle reminder that the invoice balance is due. Kindly arrange payment at your earliest convenience.',
    referenceNumber: '',
  })

  const selectedInvoice = useMemo(() => {
    const listedInvoice = invoices.find((invoice) => String(invoice.id) === String(formData.invoiceId))
    if (listedInvoice) return listedInvoice
    return String(loadedInvoice?.id) === String(formData.invoiceId) ? loadedInvoice : null
  }, [formData.invoiceId, invoices, loadedInvoice])

  const messagePreview = useMemo(() => {
    const invoiceLabel = selectedInvoice
      ? `${selectedInvoice.invoice_number || `#${selectedInvoice.id}`}`
      : 'Invoice'
    return `${formData.message || ''}`.replace('{invoice_number}', invoiceLabel)
  }, [selectedInvoice, formData.message])

  const invoiceOptions = useMemo(() => {
    if (!selectedInvoice || invoices.some((invoice) => String(invoice.id) === String(selectedInvoice.id))) {
      return invoices
    }
    return [selectedInvoice, ...invoices]
  }, [invoices, selectedInvoice])

  useEffect(() => {
    let mounted = true

    const loadClients = async () => {
      setLoadingClients(true)
      try {
        const response = await fetchClients({ page_size: 1000 })
        if (!mounted) return
        setClients(response.items || [])
      } catch (errorValue) {
        if (!mounted) return
        setError(errorValue.message || 'Unable to load clients.')
      } finally {
        if (mounted) setLoadingClients(false)
      }
    }

    loadClients()
    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    if (!formData.clientId) return

    const loadInvoices = async () => {
      setLoadingInvoice(true)
      try {
        const params = { client: formData.clientId, page_size: 200, status: 'unpaid' }
        const response = await fetchInvoices(params)
        setInvoices(response.items || [])
      } catch (errorValue) {
        setError(errorValue.message || 'Unable to load invoices.')
        setInvoices([])
      } finally {
        setLoadingInvoice(false)
      }
    }
    loadInvoices()
  }, [formData.clientId])

  useEffect(() => {
    let mounted = true
    if (!invoiceParam) return

    const loadInvoice = async () => {
      setLoadingInvoice(true)
      try {
        const data = await fetchInvoice(invoiceParam)
        if (!mounted) return
        setLoadedInvoice(data)
        setFormData((current) => ({
          ...current,
          invoiceId: String(data.id),
          clientId: String(data.client || ''),
        }))
      } catch (errorValue) {
        if (!mounted) return
        setError(errorValue.message || 'Unable to load invoice for reminder.')
      } finally {
        if (mounted) setLoadingInvoice(false)
      }
    }

    loadInvoice()
    return () => {
      mounted = false
    }
  }, [invoiceParam])

  const setField = (field, value) => {
    setFormData((current) => ({ ...current, [field]: value }))
  }

  const hasUnsavedChanges = useMemo(() => {
    const meaningful = { ...formData, message: formData.message.trim() }
    return Object.values(meaningful).some((value) => value)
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
      await sendInvoiceReminder(formData.invoiceId, {
        channel: formData.channel,
        tone: formData.tone,
        message: messagePreview,
        reference_number: formData.referenceNumber,
      })
      setFlow('success')
    } catch (errorValue) {
      setFlow('idle')
      setError(errorValue.message || 'Unable to send reminder.')
    }
  }

  const saveAndLeave = async () => {
    await processAction()
    if (flow === 'success') {
      navigate(leaveTarget ?? '/billing')
    } else {
      setFlow('leave')
    }
  }

  return (
    <section className="add-case-page add-case-page--clean add-case-entry-page add-case-reference-page invoice-form-page" aria-label="Payment reminder workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, '/billing')} to="/billing"><ArrowLeft size={14} />Back to Billing</Link>
          <h1>Payment Reminder</h1>
          <p>Prepare and send a reminder for unpaid or overdue invoices.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="PaymentReminder" />
        </div>
      </header>

      <nav className="add-case-progress invoice-small-progress" aria-label="Payment reminder progress">
        {sections.map(([id, title, , status], index) => (
          <button className={openSection === id ? 'is-active' : ''} key={id} onClick={() => jumpToSection(id)} type="button">
            <span>{status === 'Completed' ? <CheckCircle2 size={14} /> : index + 1}</span>
            <strong>{title}</strong>
            <small>{status}</small>
          </button>
        ))}
      </nav>

      <section className="case-create-shell">
        {(loadingClients || loadingInvoice) && (
          <div className="action-modal-backdrop" role="presentation">
            <section className="action-modal" aria-label="Loading reminder form">
              <div className="action-modal-heading"><span className="action-modal-icon is-loading"><Loader2 size={21} /></span><div><strong>Loading reminder workspace</strong><p>Preparing client and invoice options.</p></div><div className="action-loading-bar"><span /></div></div>
            </section>
          </div>
        )}

        <form aria-label="Payment reminder form" className="case-create-form client-short-form" id="payment-reminder-form" ref={formRef} onSubmit={handleSubmit}>
          {sections.map(([id, title, Icon, status], index) => (
            <SectionCard
              icon={Icon}
              id={id}
              index={index + 1}
              isOpen={openSection === id}
              key={id}
              onToggle={() => toggleSection(id)}
              status={status}
              title={title}
            >
              {id === 'reminder-details' && (
                <div className="form-grid case-form-grid">
                  <label><span>Client *</span>
                    <select disabled={isInvoiceLocked} required value={formData.clientId} onChange={(event) => setField('clientId', event.target.value)}>
                      <option value="" disabled>Select client</option>
                      {clients.map((client) => <option key={client.id} value={String(client.id)}>{client.name}</option>)}
                    </select>
                  </label>
                  <label><span>Invoice *</span>
                    <select disabled={isInvoiceLocked} required value={formData.invoiceId} onChange={(event) => setField('invoiceId', event.target.value)} title={isInvoiceLocked ? 'This invoice was selected from Billing and cannot be changed here.' : undefined}>
                      <option value="" disabled>Select invoice</option>
                      {invoiceOptions.map((invoice) => <option key={invoice.id} value={String(invoice.id)}>{invoice.invoice_number || `#${invoice.id}`}</option>)}
                    </select>
                  </label>
                  <label><span>Send By</span>
                    <select onChange={(event) => setField('channel', event.target.value)} value={formData.channel}>
                      <option>Email</option>
                      <option>WhatsApp</option>
                      <option>SMS</option>
                    </select>
                  </label>
                  <label><span>Tone</span>
                    <select onChange={(event) => setField('tone', event.target.value)} value={formData.tone}>
                      <option>Polite</option>
                      <option>Firm</option>
                      <option>Final notice</option>
                    </select>
                  </label>
                  <label><span>Reference</span><input onChange={(event) => setField('referenceNumber', event.target.value)} placeholder="Optional reminder reference" value={formData.referenceNumber} /></label>
                  <label className="case-wide"><span>Message</span><textarea onChange={(event) => setField('message', event.target.value)} value={formData.message} /></label>
                </div>
              )}
              {id === 'reminder-preview' && (
                <div className="invoice-preview-box">
                  <span>Subject</span>
                  <strong>Payment reminder for invoice {selectedInvoice ? (selectedInvoice.invoice_number || `#${selectedInvoice.id}`) : '--'}</strong>
                  <p>{messagePreview || 'Invoice number, amount due, and due date will be included.'}</p>
                </div>
              )}
            </SectionCard>
          ))}
        </form>
      </section>

      <footer className="client-sticky-footer add-case-reference-footer">
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/billing')} to="/billing"><ArrowLeft size={15} />Back</Link>
        <span>
          <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/billing')} to="/billing">Cancel</Link>
          <button className="primary-button local-action-flow" form="payment-reminder-form" type="submit">Send Reminder <ArrowRight size={16} /></button>
        </span>
      </footer>

      {error && <div role="status" className="action-toast"><AlertTriangle size={16} />{error}</div>}
      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Payment reminder action status" aria-modal="true" role="dialog">
            {flow === 'confirm' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><CircleHelp size={21} /></span>
                  <div><strong>Send Reminder?</strong><p>Please confirm the reminder before sending it.</p></div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button>
                  <button className="primary-button local-action-flow" onClick={processAction} type="button">Send Reminder</button>
                </div>
              </>
            )}
            {flow === 'saving' && <div className="action-modal-heading"><span className="action-modal-icon is-loading"><Loader2 size={21} /></span><div><strong>Sending Reminder...</strong><p>Please wait while the reminder is being sent.</p></div><div className="action-loading-bar"><span /></div></div>}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading"><span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span><div><strong>Reminder Sent Successfully</strong><p>The payment reminder has been sent.</p></div></div>
                <div className="action-modal-actions">
                  <Link className="secondary-button local-action-flow" to="/billing">Open Invoice</Link>
                  <button className="secondary-button local-action-flow" onClick={() => {
                    if (!isInvoiceLocked) {
                      setLoadedInvoice(null)
                      setFormData((current) => ({ ...current, invoiceId: '' }))
                    }
                    setFlow('idle')
                  }} type="button">Send Another Reminder</button>
                  <Link className="primary-button local-action-flow" to="/billing">Go to Billing</Link>
                </div>
              </>
            )}
            {flow === 'leave' && (
              <>
                <div className="action-modal-heading"><span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span><div><strong>Unsaved Payment Reminder</strong><p>You have unsaved payment reminder details.</p></div></div>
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

export default PaymentReminder
