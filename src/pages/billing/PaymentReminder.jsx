import {
  AlertTriangle,
  CheckCircle2,
  CircleHelp,
  Info,
  Loader2,
  Send,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { fetchClients } from '../../services/clientService'
import { fetchInvoice, fetchInvoices, sendInvoiceReminder } from '../../services/billingService'

const moneyFormat = (value, currency = 'PKR') => `${currency} ${new Intl.NumberFormat('en-PK').format(Number(value || 0))}`
const displayDate = (value) => {
  if (!value) return '--'
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en-PK', { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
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
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [loadingClients, setLoadingClients] = useState(false)
  const [loadingInvoice, setLoadingInvoice] = useState(false)
  const [error, setError] = useState('')
  const [formData, setFormData] = useState({
    clientId: '',
    invoiceId: invoiceParam || '',
    channel: 'Email',
    recipient: '',
    message: 'Dear Client, this is a gentle reminder that the invoice balance is due. Kindly arrange payment at your earliest convenience.',
  })

  const selectedClient = useMemo(
    () => clients.find((client) => String(client.id) === String(formData.clientId)) || null,
    [clients, formData.clientId],
  )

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

  useEffect(() => {
    if (!selectedClient) return
    const recipient = formData.channel === 'Email'
      ? selectedClient.email || ''
      : selectedClient.whatsapp || selectedClient.phone || ''
    setFormData((current) => current.recipient === recipient ? current : { ...current, recipient })
  }, [selectedClient, formData.channel])

  const setField = (field, value) => {
    setFormData((current) => ({ ...current, [field]: value }))
  }

  const hasUnsavedChanges = useMemo(() => {
    const meaningful = { ...formData, message: formData.message.trim() }
    return Object.values(meaningful).some((value) => value)
  }, [formData])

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
        message: messagePreview,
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
    <section className="payment-reminder-page" aria-label="Payment reminder workspace">
      <section className="payment-reminder-shell">
        {(loadingClients || loadingInvoice) && (
          <div className="action-modal-backdrop" role="presentation">
            <section className="action-modal" aria-label="Loading reminder form">
              <div className="action-modal-heading"><span className="action-modal-icon is-loading"><Loader2 size={21} /></span><div><strong>Loading reminder workspace</strong><p>Preparing client and invoice options.</p></div><div className="action-loading-bar"><span /></div></div>
            </section>
          </div>
        )}

        <form aria-label="Payment reminder form" className="payment-reminder-form" id="payment-reminder-form" ref={formRef} onSubmit={handleSubmit}>
          <header className="payment-reminder-heading"><span><Send size={28} /></span><div><h1>Send Payment Reminder</h1><p>Review the details and send a reminder to your client.</p></div></header>
          <div className="payment-reminder-fields">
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
                  <label><span>Recipient *</span><input readOnly required value={formData.recipient} placeholder={formData.channel === 'Email' ? 'Client email address' : 'Client phone number'} /></label>
          </div>
          <section className="payment-reminder-summary" aria-label="Invoice summary"><h2>Invoice Summary</h2><div>
            <span>Invoice Total<strong>{moneyFormat(selectedInvoice?.total_amount, selectedInvoice?.currency)}</strong></span>
            <span>Paid<strong>{moneyFormat(selectedInvoice?.paid_amount, selectedInvoice?.currency)}</strong></span>
            <span>Outstanding<strong>{moneyFormat(selectedInvoice?.balance_amount, selectedInvoice?.currency)}</strong></span>
            <span>Due Date<strong>{displayDate(selectedInvoice?.due_date)}</strong></span>
          </div></section>
          <label className="payment-reminder-message"><span>Message (editable) *</span><textarea required onChange={(event) => setField('message', event.target.value)} value={formData.message} /></label>
          <p className="payment-reminder-note"><Info size={18} />Please verify recipient and message before sending.</p>
          <footer className="payment-reminder-actions"><Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/billing')} to="/billing">Cancel</Link><button className="primary-button local-action-flow" type="submit"><Send size={16} />Send Reminder</button></footer>
        </form>
      </section>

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
