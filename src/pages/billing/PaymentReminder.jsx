import { AlertTriangle, CheckCircle2, Loader2, Send, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { fetchClients } from '../../services/clientService'
import { fetchInvoice, fetchInvoices, sendInvoiceReminder } from '../../services/billingService'

const moneyFormat = (value, currency = 'PKR') => `${currency} ${new Intl.NumberFormat('en-PK').format(Number(value || 0))}`
const displayDate = (value) => {
  if (!value) return '--'
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en-PK', { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
}

function PaymentReminder({ invoiceId = '', onClose }) {
  const formRef = useRef(null)
  const isInvoiceLocked = Boolean(invoiceId)
  const [clients, setClients] = useState([])
  const [invoices, setInvoices] = useState([])
  const [loadedInvoice, setLoadedInvoice] = useState(null)
  const [clientId, setClientId] = useState('')
  const [selectedInvoiceId, setSelectedInvoiceId] = useState(invoiceId ? String(invoiceId) : '')
  const [loadingClients, setLoadingClients] = useState(true)
  const [loadingInvoices, setLoadingInvoices] = useState(Boolean(invoiceId))
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  const selectedClient = useMemo(
    () => clients.find((client) => String(client.id) === String(clientId)) || null,
    [clients, clientId],
  )
  const selectedInvoice = useMemo(() => {
    const listedInvoice = invoices.find((invoice) => String(invoice.id) === String(selectedInvoiceId))
    if (listedInvoice) return listedInvoice
    return String(loadedInvoice?.id) === String(selectedInvoiceId) ? loadedInvoice : null
  }, [invoices, loadedInvoice, selectedInvoiceId])
  const invoiceOptions = useMemo(() => {
    if (!loadedInvoice || invoices.some((invoice) => String(invoice.id) === String(loadedInvoice.id))) return invoices
    return [loadedInvoice, ...invoices]
  }, [invoices, loadedInvoice])

  useEffect(() => {
    let active = true
    fetchClients({ page_size: 1000 })
      .then((response) => {
        if (active) setClients(response.items || [])
      })
      .catch((errorValue) => {
        if (active) setError(errorValue.message || 'Unable to load clients.')
      })
      .finally(() => {
        if (active) setLoadingClients(false)
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    if (!invoiceId) return () => { active = false }
    fetchInvoice(invoiceId)
      .then((invoice) => {
        if (!active) return
        setLoadedInvoice(invoice)
        setSelectedInvoiceId(String(invoice.id))
        setClientId(String(invoice.client || ''))
      })
      .catch((errorValue) => {
        if (active) setError(errorValue.message || 'Unable to load the invoice.')
      })
      .finally(() => {
        if (active) setLoadingInvoices(false)
      })
    return () => { active = false }
  }, [invoiceId])

  useEffect(() => {
    let active = true
    if (!clientId || isInvoiceLocked) return () => { active = false }
    fetchInvoices({ client: clientId, page_size: 200 })
      .then((response) => {
        if (!active) return
        setInvoices((response.items || []).filter((invoice) => Number(invoice.balance_amount || 0) > 0 && invoice.status !== 'Draft'))
      })
      .catch((errorValue) => {
        if (!active) return
        setInvoices([])
        setError(errorValue.message || 'Unable to load invoices.')
      })
      .finally(() => {
        if (active) setLoadingInvoices(false)
      })
    return () => { active = false }
  }, [clientId, isInvoiceLocked])

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !sending) onClose?.()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose, sending])

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!formRef.current?.reportValidity()) return
    setSending(true)
    setError('')
    try {
      await sendInvoiceReminder(selectedInvoiceId, { channel: 'Email' })
      setSent(true)
    } catch (errorValue) {
      setError(errorValue.message || 'Unable to send reminder.')
    } finally {
      setSending(false)
    }
  }

  const handleClientChange = (event) => {
    setClientId(event.target.value)
    setSelectedInvoiceId('')
    setLoadingInvoices(true)
    setError('')
  }

  const closeOnBackdrop = (event) => {
    if (event.target === event.currentTarget && !sending) onClose?.()
  }

  return (
    <div className="action-modal-backdrop" onMouseDown={closeOnBackdrop} role="presentation">
      <section aria-label="Send payment reminder" aria-modal="true" className="action-modal payment-reminder-modal" role="dialog">
        {sent ? (
          <div className="payment-reminder-success">
            <span className="action-modal-icon is-success"><CheckCircle2 size={24} /></span>
            <div><h2>Reminder Sent Successfully</h2><p>The payment reminder was emailed to the client.</p></div>
            <button className="primary-button" onClick={onClose} type="button">Done</button>
          </div>
        ) : (
          <form aria-label="Payment reminder form" className="payment-reminder-form local-action-flow" ref={formRef} onSubmit={handleSubmit}>
            <header className="payment-reminder-heading">
              <span><Send size={28} /></span>
              <div><h1>Send Payment Reminder</h1><p>Review the invoice details and send the standard reminder email.</p></div>
              <button aria-label="Close payment reminder" className="icon-button payment-reminder-close" disabled={sending} onClick={onClose} type="button"><X size={19} /></button>
            </header>

            <div className="payment-reminder-fields">
              <label><span>Client *</span>
                <select disabled={isInvoiceLocked || loadingClients || sending} required value={clientId} onChange={handleClientChange}>
                  <option value="" disabled>Select client</option>
                  {clients.map((client) => <option key={client.id} value={String(client.id)}>{client.name}</option>)}
                </select>
              </label>
              <label><span>Invoice *</span>
                <select disabled={isInvoiceLocked || loadingInvoices || sending} required value={selectedInvoiceId} onChange={(event) => setSelectedInvoiceId(event.target.value)}>
                  <option value="" disabled>{loadingInvoices ? 'Loading invoices...' : 'Select invoice'}</option>
                  {invoiceOptions.map((invoice) => <option key={invoice.id} value={String(invoice.id)}>{invoice.invoice_number || `#${invoice.id}`}</option>)}
                </select>
              </label>
              <label><span>Send By</span><input readOnly value="Email" /></label>
              <label><span>Recipient *</span><input readOnly required value={selectedClient?.email || ''} placeholder="Client email address" /></label>
            </div>

            <section aria-label="Invoice summary" className="payment-reminder-summary"><h2>Invoice Summary</h2><div>
              <span>Invoice Total<strong>{moneyFormat(selectedInvoice?.total_amount, selectedInvoice?.currency)}</strong></span>
              <span>Paid<strong>{moneyFormat(selectedInvoice?.paid_amount, selectedInvoice?.currency)}</strong></span>
              <span>Outstanding<strong>{moneyFormat(selectedInvoice?.balance_amount, selectedInvoice?.currency)}</strong></span>
              <span>Due Date<strong>{displayDate(selectedInvoice?.due_date)}</strong></span>
            </div></section>

            {error && <p className="payment-reminder-error" role="alert"><AlertTriangle size={17} />{error}</p>}
            <footer className="payment-reminder-actions">
              <button className="secondary-button" disabled={sending} onClick={onClose} type="button">Cancel</button>
              <button className="primary-button" disabled={sending || loadingClients || loadingInvoices} type="submit">
                {sending ? <Loader2 className="spin" size={16} /> : <Send size={16} />}{sending ? 'Sending...' : 'Send Reminder'}
              </button>
            </footer>
          </form>
        )}
      </section>
    </div>
  )
}

export default PaymentReminder
