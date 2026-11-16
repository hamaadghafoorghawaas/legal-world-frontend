import { AlertTriangle, BellRing, Download, Loader2, Mail, RotateCw, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import useModalFocus from '../../hooks/useModalFocus'
import {
  BILLING_UPDATED_EVENT,
  exportInvoiceReportCsv,
  fetchInvoiceActivityPdfData,
  getInvoiceActivity,
  getInvoiceReminderActivity,
} from '../../services/billingService'
import { generateInvoiceActivityPdf } from './invoiceActivityPdf'

const REMINDER_TYPE_LABELS = {
  before: 'Before due',
  due: 'Due date',
  overdue: 'Overdue',
}

const REMINDER_KIND_LABELS = {
  before: 'Before due',
  due: 'Due date',
  overdue: 'Overdue',
  manual_now: 'Sent now',
  manual_scheduled: 'Scheduled',
}

function formatTimestamp(value) {
  if (!value) return 'Timestamp unavailable'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return `${value} · time unavailable`
  return new Intl.DateTimeFormat('en-PK', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

function formatPlannedDate(value) {
  const [year, month, day] = String(value || '').split('-').map(Number)
  if (!year || !month || !day) return value || 'Date unavailable'
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, day))).replaceAll(' ', '-')
}

function titleCase(value) {
  const text = String(value || '')
  return text ? `${text.charAt(0).toUpperCase()}${text.slice(1)}` : ''
}

function reminderRulesSummary(rules) {
  if (!rules?.enabled) return 'Automatic rules: Disabled'
  const parts = ['Automatic rules: Enabled']
  if (Number(rules.days_before) > 0) {
    parts.push(`${rules.days_before} day${Number(rules.days_before) === 1 ? '' : 's'} before`)
  }
  if (rules.include_on_due_date) parts.push('on due date')
  if (Number(rules.days_after) > 0) {
    parts.push(`${rules.days_after} day${Number(rules.days_after) === 1 ? '' : 's'} after`)
  }
  return parts.join(' · ')
}

function reminderHistoryLabel(reminder) {
  const source = reminder.source === 'auto' ? 'Automatic' : 'Manual'
  return `${source} · ${REMINDER_KIND_LABELS[reminder.kind] || titleCase(reminder.kind)}`
}

function invoiceActivityCsvRows(activity = {}) {
  const invoice = activity.invoice || {}
  const events = [...(activity.events || activity.results || [])]
    .sort((left, right) => String(left.timestamp || left.created_at).localeCompare(String(right.timestamp || right.created_at)))
  const reminders = activity.reminder_history || activity.email_delivery?.history || []
  const rules = activity.automatic_reminder_rule || activity.reminder_policy || {}
  const emails = reminders.filter((reminder) => ['sent', 'failed'].includes(String(reminder.status).toLowerCase()))
  const rows = [
    ['Invoice Activity Export'],
    ['Invoice', invoice.invoice_number || invoice.id || '—'],
    ['Client', invoice.client_name || '—'],
    ['Status', invoice.status || 'Draft'],
    [],
    ['SECTION 1: ACTIVITY TIMELINE'],
    ['Timestamp', 'Event', 'Details', 'Actor', 'Source'],
  ]

  if (events.length) {
    rows.push(...events.map((event) => [
      formatTimestamp(event.timestamp || event.created_at),
      event.title || titleCase(event.type || event.event_type) || 'Invoice Activity',
      timelineDescription(event),
      event.actor || 'System',
      event.source || 'Server record',
    ]))
  } else {
    rows.push(['No activity has been recorded for this invoice.'])
  }

  rows.push(
    [],
    ['SECTION 2: REMINDER HISTORY & RULES'],
    ['Rules', reminderRulesSummary(rules)],
    ['Timestamp', 'Type', 'Status', 'Recipient', 'Details'],
  )
  if (reminders.length) {
    rows.push(...reminders.map((reminder) => [
      formatTimestamp(reminder.sent_at || reminder.attempted_at || reminder.created_at),
      reminderHistoryLabel(reminder),
      titleCase(reminder.status),
      reminder.recipient || 'Recipient unavailable',
      reminder.error_message || reminder.reason || '',
    ]))
  } else {
    rows.push(['No reminders are planned or recorded for this invoice.'])
  }

  rows.push(
    [],
    ['SECTION 3: EMAIL DELIVERY'],
    ['Note', activity.email_delivery?.connected
      ? `Delivery status: ${activity.email_delivery.status || 'Available'}`
      : 'Sent means accepted by the mail server. Delivered and bounced status requires a connected email provider.'],
    ['Timestamp', 'Recipient', 'Status', 'Delivery Status', 'Details'],
  )
  if (emails.length) {
    rows.push(...emails.map((email) => [
      formatTimestamp(email.sent_at || email.attempted_at || email.created_at),
      email.recipient || 'Recipient unavailable',
      titleCase(email.status),
      titleCase(email.delivery_status) || 'Unavailable',
      email.error_message || email.reason || '',
    ]))
  } else {
    rows.push(['No email delivery records are available for this invoice.'])
  }

  return rows
}

function timelineDescription(event) {
  const eventType = event.type || event.event_type
  if (eventType !== 'reminder_sent') return event.description || 'No additional details.'

  const rawSource = event.source || event.metadata?.source_label || event.metadata?.source
  const normalizedSource = String(rawSource || '').toLowerCase()
  const source = normalizedSource === 'auto' || normalizedSource === 'automatic'
    ? 'Automatic'
    : normalizedSource === 'manual'
      ? 'Manual'
      : ''
  if (!source) return event.description || 'No additional details.'
  return `${event.metadata?.channel || 'Email'} reminder sent · ${source}`
}

function StatusBadge({ label, status }) {
  return <span className={`invoice-reminder-status is-${status}`}>{label || titleCase(status)}</span>
}

function CardSkeleton({ label }) {
  return <div aria-label={label} className="invoice-activity-card-skeleton" role="status"><span /><span /><span /></div>
}

function CardError({ error, onRetry }) {
  return <div className="invoice-activity-card-error" role="alert">
    <AlertTriangle size={18} />
    <div><strong>Unable to load reminder activity</strong><p>{error}</p></div>
    <button className="secondary-button" onClick={onRetry} type="button"><RotateCw size={14} />Retry</button>
  </div>
}

function ReminderHistoryCard({ data, error, loading, loadMoreError, loadingMore, onLoadMore, onRetry }) {
  const rules = data?.rules
  const planned = rules?.enabled ? data?.planned_sequence || [] : []
  const history = data?.history?.results || []
  const historyCount = Number(data?.history?.count || 0)

  return <section className="invoice-activity-note invoice-activity-data-card">
    <strong><BellRing size={16} />Reminder History & Rules</strong>
    {loading ? <CardSkeleton label="Loading reminder history and rules" /> : error ? <CardError error={error} onRetry={onRetry} /> : <div className="invoice-activity-card-body">
      <p className="invoice-reminder-rules-summary">{reminderRulesSummary(rules)}</p>

      {planned.length > 0 && <div className="invoice-activity-card-section">
        <h3>Upcoming</h3>
        <ul className="invoice-reminder-rows invoice-reminder-planned-list">
          {planned.map((item) => <li key={`${item.type}-${item.date}`}>
            <time dateTime={item.date}>{formatPlannedDate(item.date)}</time>
            <span>{REMINDER_TYPE_LABELS[item.type] || titleCase(item.type)}</span>
            <StatusBadge status={item.status} />
          </li>)}
        </ul>
      </div>}

      {history.length > 0 && <div className="invoice-activity-card-section">
        <h3>History</h3>
        <ul className="invoice-reminder-rows invoice-reminder-history-list">
          {history.map((reminder) => <li key={reminder.id}>
            <time dateTime={reminder.attempted_at}>{formatTimestamp(reminder.attempted_at)}</time>
            <div><strong>{reminderHistoryLabel(reminder)}</strong>{reminder.reason && <small>{reminder.reason}</small>}</div>
            <StatusBadge status={reminder.status} />
          </li>)}
        </ul>
        {loadMoreError && <div className="invoice-reminder-more-error" role="alert"><span>{loadMoreError}</span><button className="secondary-button" onClick={onLoadMore} type="button"><RotateCw size={13} />Retry</button></div>}
        {history.length < historyCount && !loadMoreError && <button className="secondary-button invoice-reminder-show-more" disabled={loadingMore} onClick={onLoadMore} type="button">{loadingMore ? 'Loading…' : 'Show more'}</button>}
      </div>}

      {planned.length === 0 && history.length === 0 && <p className="invoice-activity-card-empty">No reminders planned or sent for this invoice.</p>}
    </div>}
  </section>
}

function EmailDeliveryCard({ data, error, loading, onRetry }) {
  const emails = data?.emails?.results || []

  return <section className="invoice-activity-note invoice-activity-data-card">
    <strong><Mail size={16} />Email Delivery</strong>
    {loading ? <CardSkeleton label="Loading email delivery activity" /> : error ? <CardError error={error} onRetry={onRetry} /> : <div className="invoice-activity-card-body">
      {emails.length > 0 ? <ul className="invoice-reminder-rows invoice-email-delivery-list">
        {emails.map((email) => <li key={email.id}>
          <time dateTime={email.attempted_at}>{formatTimestamp(email.attempted_at)}</time>
          <div><strong>{email.recipient || 'Recipient unavailable'}</strong>{email.status === 'failed' && email.reason && <small>{email.reason}</small>}</div>
          <div className="invoice-email-statuses">
            <StatusBadge label={email.status === 'sent' ? 'Sent to mail server' : 'Failed'} status={email.status} />
            {email.delivery_status && <StatusBadge status={email.delivery_status} />}
          </div>
        </li>)}
      </ul> : <p className="invoice-activity-card-empty">No emails sent for this invoice yet.</p>}
      {data?.emails?.tracking_enabled === false && <p className="invoice-email-tracking-note">Sent means accepted by the mail server. Delivered and bounced status needs a connected email provider.</p>}
    </div>}
  </section>
}

export default function InvoiceActivityModal({ invoice, onClose, onViewInvoice, returnFocusElement = null }) {
  const [data, setData] = useState(null)
  const [loadedInvoiceId, setLoadedInvoiceId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [reminderData, setReminderData] = useState(null)
  const [reminderLoadedInvoiceId, setReminderLoadedInvoiceId] = useState('')
  const [reminderLoading, setReminderLoading] = useState(true)
  const [reminderError, setReminderError] = useState(null)
  const [historyLoadingMore, setHistoryLoadingMore] = useState(false)
  const [historyLoadMoreError, setHistoryLoadMoreError] = useState('')
  const [exportingCsv, setExportingCsv] = useState(false)
  const [csvError, setCsvError] = useState('')
  const [generatingPdf, setGeneratingPdf] = useState(false)
  const [pdfError, setPdfError] = useState('')
  const dialogRef = useModalFocus({ onClose, returnFocusElement })

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    getInvoiceActivity(invoice.id)
      .then((response) => {
        setData(response)
        setLoadedInvoiceId(String(invoice.id))
      })
      .catch((errorValue) => setError({ invoiceId: String(invoice.id), message: errorValue.message || 'Unable to load invoice activity.' }))
      .finally(() => setLoading(false))
  }, [invoice.id])

  const loadReminderActivity = useCallback(() => {
    setReminderLoading(true)
    setReminderError(null)
    setHistoryLoadMoreError('')
    getInvoiceReminderActivity(invoice.id, { limit: 10, offset: 0 })
      .then((response) => {
        setReminderData(response)
        setReminderLoadedInvoiceId(String(invoice.id))
      })
      .catch((errorValue) => setReminderError({ invoiceId: String(invoice.id), message: errorValue.message || 'Unable to load reminder activity.' }))
      .finally(() => setReminderLoading(false))
  }, [invoice.id])

  const loadMoreReminderHistory = useCallback(() => {
    const offset = reminderData?.history?.results?.length || 0
    setHistoryLoadingMore(true)
    setHistoryLoadMoreError('')
    getInvoiceReminderActivity(invoice.id, { limit: 10, offset })
      .then((response) => {
        setReminderData((current) => {
          const currentResults = current?.history?.results || []
          const knownIds = new Set(currentResults.map((item) => String(item.id)))
          const nextResults = (response?.history?.results || []).filter((item) => !knownIds.has(String(item.id)))
          const currentEmails = current?.emails?.results || []
          const knownEmailIds = new Set(currentEmails.map((item) => String(item.id)))
          const nextEmails = (response?.emails?.results || []).filter((item) => !knownEmailIds.has(String(item.id)))
          return {
            ...current,
            ...response,
            history: {
              ...response.history,
              results: [...currentResults, ...nextResults],
            },
            emails: {
              ...response.emails,
              results: [...currentEmails, ...nextEmails],
            },
          }
        })
      })
      .catch((errorValue) => setHistoryLoadMoreError(errorValue.message || 'Unable to load more reminder history.'))
      .finally(() => setHistoryLoadingMore(false))
  }, [invoice.id, reminderData?.history?.results?.length])

  useEffect(() => {
    let active = true
    getInvoiceActivity(invoice.id)
      .then((response) => {
        if (active) {
          setData(response)
          setLoadedInvoiceId(String(invoice.id))
          setError(null)
        }
      })
      .catch((errorValue) => {
        if (active) setError({ invoiceId: String(invoice.id), message: errorValue.message || 'Unable to load invoice activity.' })
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [invoice.id])

  useEffect(() => {
    let active = true
    getInvoiceReminderActivity(invoice.id, { limit: 10, offset: 0 })
      .then((response) => {
        if (active) {
          setReminderData(response)
          setReminderLoadedInvoiceId(String(invoice.id))
          setReminderError(null)
          setHistoryLoadMoreError('')
        }
      })
      .catch((errorValue) => {
        if (active) setReminderError({ invoiceId: String(invoice.id), message: errorValue.message || 'Unable to load reminder activity.' })
      })
      .finally(() => { if (active) setReminderLoading(false) })
    return () => { active = false }
  }, [invoice.id])

  useEffect(() => {
    const refresh = (event) => {
      if (!event.detail?.invoiceId || String(event.detail.invoiceId) === String(invoice.id)) {
        load()
        loadReminderActivity()
      }
    }
    window.addEventListener(BILLING_UPDATED_EVENT, refresh)
    return () => window.removeEventListener(BILLING_UPDATED_EVENT, refresh)
  }, [invoice.id, load, loadReminderActivity])

  const invoiceId = String(invoice.id)
  const activityError = error?.invoiceId === invoiceId ? error.message : ''
  const currentActivityLoading = loading || (loadedInvoiceId !== invoiceId && !activityError)
  const currentReminderError = reminderError?.invoiceId === invoiceId ? reminderError.message : ''
  const currentReminderLoading = reminderLoading || (reminderLoadedInvoiceId !== invoiceId && !currentReminderError)
  const currentInvoice = loadedInvoiceId === invoiceId ? data?.invoice || invoice : invoice
  const events = useMemo(() => loadedInvoiceId === invoiceId ? data?.events || [] : [], [data, invoiceId, loadedInvoiceId])
  const exportActivity = async () => {
    setExportingCsv(true)
    setCsvError('')
    try {
      const activity = await fetchInvoiceActivityPdfData(invoice.id)
      exportInvoiceReportCsv(
        `${currentInvoice.invoice_number || `invoice-${invoice.id}`}-activity.csv`,
        invoiceActivityCsvRows(activity),
      )
    } catch (errorValue) {
      setCsvError(errorValue.message || 'Unable to export the activity CSV.')
    } finally {
      setExportingCsv(false)
    }
  }

  const downloadActivityPdf = async () => {
    setGeneratingPdf(true)
    setPdfError('')
    try {
      const activity = await fetchInvoiceActivityPdfData(invoice.id)
      await generateInvoiceActivityPdf(activity)
    } catch (errorValue) {
      setPdfError(errorValue.message || 'Unable to download the activity timeline PDF.')
    } finally {
      setGeneratingPdf(false)
    }
  }

  return <div className="action-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()} role="presentation">
    <section aria-label={`Invoice activity for ${currentInvoice.invoice_number || invoice.id}`} aria-modal="true" className="action-modal invoice-activity-modal local-action-flow" ref={dialogRef} role="dialog" tabIndex={-1}>
      <header className="prototype-modal-header"><h2>Invoice Activity — {currentInvoice.invoice_number || invoice.id}</h2><button aria-label="Close invoice activity" className="icon-button" onClick={onClose} type="button"><X size={19} /></button></header>

      <div className="billing-dialog-tabs invoice-activity-tabs" role="tablist"><button aria-selected="false" onClick={() => onViewInvoice(currentInvoice)} role="tab" type="button">Invoice Details</button><button aria-selected="true" className="is-active" role="tab" type="button">Activity Timeline</button></div>

      <div className="invoice-activity-summary"><div><span>Invoice</span><strong>{currentInvoice.invoice_number || invoice.id}</strong></div><div><span>Client</span><strong>{currentInvoice.client_name || invoice.client_name || '—'}</strong></div><div><span>Status</span><strong>{currentInvoice.status || 'Draft'}</strong></div></div>

      <p className="invoice-activity-audit-note">Activity entries come from confirmed server records.</p>

      {currentActivityLoading ? <div className="billing-modal-skeleton timeline-skeleton" role="status"><span /><span /><span /><span /></div> : activityError ? <div className="billing-modal-error" role="alert"><AlertTriangle size={24} /><div><strong>Activity unavailable</strong><p>{activityError}</p></div><button className="secondary-button" onClick={load} type="button"><RotateCw size={15} />Retry</button></div> : events.length ? <ol className="invoice-activity-list">{events.map((event) => <li className={`invoice-activity-event event-${event.type}`} key={event.id}><span className="invoice-activity-dot" aria-hidden="true" /><div><strong>{event.title}</strong><p>{timelineDescription(event)}</p><small>{formatTimestamp(event.timestamp)} · {event.actor || 'System'}</small></div></li>)}</ol> : <div className="billing-modal-empty"><BellRing size={28} /><strong>No activity yet</strong><p>Invoice events will appear here when they are recorded.</p></div>}

      <ReminderHistoryCard
        data={reminderData}
        error={currentReminderError}
        loading={currentReminderLoading}
        loadingMore={historyLoadingMore}
        loadMoreError={historyLoadMoreError}
        onLoadMore={loadMoreReminderHistory}
        onRetry={loadReminderActivity}
      />
      <EmailDeliveryCard data={reminderData} error={currentReminderError} loading={currentReminderLoading} onRetry={loadReminderActivity} />

      <p className="invoice-activity-footnote">New interactions are logged when confirmed. Existing records show only confirmed dates or payments; unavailable timestamps are clearly marked.</p>

      {(csvError || pdfError) && <div className="action-toast" role="alert"><AlertTriangle size={16} />{csvError || pdfError}</div>}
      <footer className="action-modal-actions invoice-activity-actions"><button className="secondary-button" disabled={exportingCsv} onClick={exportActivity} type="button">{exportingCsv ? <Loader2 size={16} /> : <Download size={16} />}{exportingCsv ? 'Exporting CSV…' : 'Export Audit CSV'}</button><button className="secondary-button" disabled={generatingPdf} onClick={downloadActivityPdf} type="button">{generatingPdf ? <Loader2 size={16} /> : <Download size={16} />}{generatingPdf ? 'Generating PDF…' : 'Download PDF'}</button><button className="primary-button" onClick={() => onViewInvoice(currentInvoice)} type="button">View Invoice</button></footer>
    </section>
  </div>
}
