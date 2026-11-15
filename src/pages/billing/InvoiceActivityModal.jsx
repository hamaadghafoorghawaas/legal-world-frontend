import { AlertTriangle, BellRing, Download, Mail, Printer, RotateCw, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import useModalFocus from '../../hooks/useModalFocus'
import { BILLING_UPDATED_EVENT, exportInvoiceReportCsv, getInvoiceActivity } from '../../services/billingService'

function formatTimestamp(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return `${value} · time unavailable`
  return new Intl.DateTimeFormat('en-PK', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

export default function InvoiceActivityModal({ invoice, onClose, onViewInvoice, returnFocusElement = null }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const dialogRef = useModalFocus({ onClose, returnFocusElement })

  const load = useCallback(() => {
    setLoading(true)
    setError('')
    getInvoiceActivity(invoice.id)
      .then(setData)
      .catch((errorValue) => setError(errorValue.message || 'Unable to load invoice activity.'))
      .finally(() => setLoading(false))
  }, [invoice.id])

  useEffect(() => {
    let active = true
    getInvoiceActivity(invoice.id)
      .then((response) => { if (active) setData(response) })
      .catch((errorValue) => { if (active) setError(errorValue.message || 'Unable to load invoice activity.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [invoice.id])
  useEffect(() => {
    const refresh = (event) => {
      if (!event.detail?.invoiceId || String(event.detail.invoiceId) === String(invoice.id)) load()
    }
    window.addEventListener(BILLING_UPDATED_EVENT, refresh)
    return () => window.removeEventListener(BILLING_UPDATED_EVENT, refresh)
  }, [invoice.id, load])

  const currentInvoice = data?.invoice || invoice
  const events = useMemo(() => data?.events || [], [data])
  const policy = data?.reminder_policy
  const scheduled = data?.scheduled_reminders || []
  const exportRows = useMemo(() => [
    ['Timestamp', 'Event', 'Details', 'Actor', 'Source'],
    ...events.map((event) => [formatTimestamp(event.timestamp), event.title, event.description || '', event.actor || 'System', event.source || 'Server record']),
  ], [events])

  const exportActivity = () => {
    exportInvoiceReportCsv(`${currentInvoice.invoice_number || `invoice-${invoice.id}`}-activity.csv`, exportRows)
  }

  return <div className="action-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()} role="presentation">
    <section aria-label={`Invoice activity for ${currentInvoice.invoice_number || invoice.id}`} aria-modal="true" className="action-modal invoice-activity-modal local-action-flow" ref={dialogRef} role="dialog" tabIndex={-1}>
      <header className="prototype-modal-header"><h2>Invoice Activity — {currentInvoice.invoice_number || invoice.id}</h2><button aria-label="Close invoice activity" className="icon-button" onClick={onClose} type="button"><X size={19} /></button></header>

      <div className="billing-dialog-tabs invoice-activity-tabs" role="tablist"><button aria-selected="false" onClick={() => onViewInvoice(currentInvoice)} role="tab" type="button">Invoice Details</button><button aria-selected="true" className="is-active" role="tab" type="button">Activity Timeline</button></div>

      <div className="invoice-activity-summary"><div><span>Invoice</span><strong>{currentInvoice.invoice_number || invoice.id}</strong></div><div><span>Client</span><strong>{currentInvoice.client_name || invoice.client_name || '—'}</strong></div><div><span>Status</span><strong>{currentInvoice.status || 'Draft'}</strong></div></div>

      {loading ? <div className="billing-modal-skeleton timeline-skeleton" role="status"><span /><span /><span /><span /></div> : error ? <div className="billing-modal-error" role="alert"><AlertTriangle size={24} /><div><strong>Activity unavailable</strong><p>{error}</p></div><button className="secondary-button" onClick={load} type="button"><RotateCw size={15} />Retry</button></div> : <>
        <p className="invoice-activity-audit-note">Activity entries combine confirmed server records with locally prepared reminder rules. Unavailable historical timestamps are not inferred.</p>
        {events.length ? <ol className="invoice-activity-list">{events.map((event) => <li className={`invoice-activity-event event-${event.type}`} key={event.id}><span className="invoice-activity-dot" aria-hidden="true" /><div><strong>{event.title}</strong><p>{event.description || 'No additional details.'}</p><small>{formatTimestamp(event.timestamp)} · {event.actor || 'System'}</small></div></li>)}</ol> : <div className="billing-modal-empty"><BellRing size={28} /><strong>No activity yet</strong><p>Invoice events will appear here when they are recorded.</p></div>}

        <section className="invoice-activity-note"><strong><BellRing size={16} />Reminder History & Rules</strong><p>Automatic rules: {policy?.enabled ? 'Enabled' : 'Disabled'} · Delivery: {data?.email_delivery?.connected ? data.email_delivery.status : 'Not connected'}</p>{scheduled.length ? scheduled.map((reminder) => <p className="invoice-scheduled-reminder" key={reminder.id}>{reminder.scheduled_date} {reminder.scheduled_time} · {reminder.state}</p>) : <p>No scheduled reminders for this invoice.</p>}</section>
        <section className="invoice-activity-note"><strong><Mail size={16} />Email Delivery</strong><p>{data?.email_delivery?.connected ? data.email_delivery.status : 'Email delivery status is unavailable. Sent, delivered, and opened events require a connected email provider and are not assumed.'}</p></section>
        <p className="invoice-activity-footnote">New interactions are logged when confirmed. Existing records show only confirmed dates or payments; unavailable timestamps are clearly marked.</p>
      </>}

      <footer className="action-modal-actions invoice-activity-actions"><button className="secondary-button" disabled={loading || Boolean(error)} onClick={exportActivity} type="button"><Download size={16} />Export Audit CSV</button><button className="secondary-button" disabled={loading || Boolean(error)} onClick={() => window.print()} type="button"><Printer size={16} />Print / Save PDF</button><button className="primary-button" onClick={() => onViewInvoice(currentInvoice)} type="button">View Invoice</button></footer>
    </section>
  </div>
}
