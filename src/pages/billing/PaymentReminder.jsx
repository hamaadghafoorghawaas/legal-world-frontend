import { AlertTriangle, BellRing, CalendarClock, CheckCircle2, Loader2, Mail, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import useModalFocus from '../../hooks/useModalFocus'
import { fetchClients } from '../../services/clientService'
import {
  fetchInvoice,
  fetchInvoiceReminderMessage,
  fetchInvoices,
  getInvoiceReminderPolicy,
  previewInvoiceReminderPolicy,
  saveInvoiceReminderPolicy,
  scheduleInvoiceReminder,
  sendInvoiceReminder,
} from '../../services/billingService'

const moneyFormat = (value, currency = 'PKR') => `${currency || 'PKR'} ${new Intl.NumberFormat('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value || 0))}`

function displayDate(value) {
  if (!value) return '--'
  const date = new Date(`${value}T12:00:00`)
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en-PK', { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
}

const sequenceMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function displaySequenceDate(value) {
  const [year, month, day] = String(value || '').split('-')
  const monthLabel = sequenceMonths[Number(month) - 1]
  return year && monthLabel && day ? `${day}-${monthLabel}-${year}` : value || '--'
}

const reminderTypeLabels = {
  before: 'before',
  due: 'due date',
  overdue: 'overdue',
}

function isEligible(invoice) {
  return invoice
    && Number(invoice.balance_amount || 0) > 0
    && !['Draft', 'Paid', 'Cancelled', 'Archived'].includes(invoice.status)
    && !invoice.is_archived
}

function normalizeMessage(value) {
  return String(value || '').replace(/\r\n?/g, '\n').trim()
}

function pktDateTimeValue(dateValue, timeValue) {
  if (!dateValue || !timeValue) return Number.NaN
  return Date.parse(`${dateValue}T${timeValue}:00+05:00`)
}

function pktToday() {
  const parts = new Intl.DateTimeFormat('en-US', {
    day: '2-digit',
    month: '2-digit',
    timeZone: 'Asia/Karachi',
    year: 'numeric',
  }).formatToParts(new Date())
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${values.year}-${values.month}-${values.day}`
}

export function PaymentReminderModal({ invoiceId = '', onClose, onSuccess, returnFocusElement = null }) {
  const formRef = useRef(null)
  const previewRequestRef = useRef(0)
  const isInvoiceLocked = Boolean(invoiceId)
  const [clients, setClients] = useState([])
  const [invoices, setInvoices] = useState([])
  const [selectedInvoiceId, setSelectedInvoiceId] = useState(invoiceId ? String(invoiceId) : '')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [mode, setMode] = useState('manual')
  const [when, setWhen] = useState('now')
  const [scheduleDate, setScheduleDate] = useState('')
  const [scheduleTime, setScheduleTime] = useState('09:00')
  const [message, setMessage] = useState('')
  const [defaultMessage, setDefaultMessage] = useState('')
  const [messageLoading, setMessageLoading] = useState(false)
  const [messageLoadError, setMessageLoadError] = useState('')
  const [messageReloadKey, setMessageReloadKey] = useState(0)
  const [fieldErrors, setFieldErrors] = useState({})
  const [policyEnabled, setPolicyEnabled] = useState(false)
  const [daysBefore, setDaysBefore] = useState('3')
  const [daysAfter, setDaysAfter] = useState('3')
  const [onDueDate, setOnDueDate] = useState(true)
  const [plannedSequence, setPlannedSequence] = useState([])
  const [policyLoading, setPolicyLoading] = useState(false)
  const [policyLoadError, setPolicyLoadError] = useState('')
  const [policyReloadKey, setPolicyReloadKey] = useState(0)
  const [policyLoadedInvoiceId, setPolicyLoadedInvoiceId] = useState('')
  const [policyDirty, setPolicyDirty] = useState(false)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewError, setPreviewError] = useState('')
  const [previewRetryKey, setPreviewRetryKey] = useState(0)
  const dialogRef = useModalFocus({ onClose, canClose: !submitting, returnFocusElement })

  const selectedInvoice = useMemo(
    () => invoices.find((invoice) => String(invoice.id) === String(selectedInvoiceId)) || null,
    [invoices, selectedInvoiceId],
  )
  const selectedClient = useMemo(
    () => clients.find((client) => String(client.id) === String(selectedInvoice?.client)) || null,
    [clients, selectedInvoice],
  )
  const recipientError = selectedInvoice && !String(selectedClient?.email || selectedInvoice.client_email || '').trim()
    ? 'This client does not have an email address.'
    : ''

  useEffect(() => {
    let active = true
    Promise.all([
      fetchClients({ page_size: 1000 }).catch(() => ({ items: [] })),
      invoiceId
        ? fetchInvoice(invoiceId).then((invoice) => ({ items: [invoice] }))
        : fetchInvoices({ page_size: 200 }),
    ])
      .then(([clientResponse, invoiceResponse]) => {
        if (!active) return
        const eligible = (invoiceResponse.items || []).filter(isEligible)
        setClients(clientResponse.items || [])
        setInvoices(eligible)
        const nextId = invoiceId && eligible.some((invoice) => String(invoice.id) === String(invoiceId))
          ? String(invoiceId)
          : String(eligible[0]?.id || '')
        setSelectedInvoiceId(nextId)
      })
      .catch((errorValue) => {
        if (active) setError(errorValue.message || 'Unable to load eligible invoices.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [invoiceId])

  useEffect(() => {
    if (loading || !selectedInvoiceId || !invoices.some((invoice) => String(invoice.id) === String(selectedInvoiceId))) return undefined
    let active = true
    Promise.resolve()
      .then(() => {
        if (!active) return null
        setMessageLoading(true)
        setMessageLoadError('')
        setDefaultMessage('')
        setMessage('')
        setFieldErrors((current) => ({ ...current, message: '' }))
        return fetchInvoiceReminderMessage(selectedInvoiceId)
      })
      .then((response) => {
        if (!active || response === null) return
        const nextMessage = typeof response?.email_message === 'string' ? response.email_message : ''
        if (!nextMessage.trim()) throw new Error('The server returned an empty reminder message.')
        setDefaultMessage(nextMessage)
        setMessage(nextMessage)
      })
      .catch((errorValue) => {
        if (active) setMessageLoadError(errorValue.message || 'Unable to load the default email message.')
      })
      .finally(() => {
        if (active) setMessageLoading(false)
      })
    return () => { active = false }
  }, [invoices, loading, messageReloadKey, selectedInvoiceId])

  useEffect(() => {
    if (mode !== 'automatic' || loading || !selectedInvoiceId) return undefined
    let active = true
    previewRequestRef.current += 1
    Promise.resolve()
      .then(() => {
        if (!active) return null
        setPolicyLoading(true)
        setPolicyLoadError('')
        setPolicyLoadedInvoiceId('')
        setPolicyDirty(false)
        setPreviewLoading(false)
        setPreviewError('')
        return getInvoiceReminderPolicy(selectedInvoiceId)
      })
      .then((policy) => {
        if (!active || policy === null) return
        setPolicyEnabled(Boolean(policy.enabled))
        setDaysBefore(String(policy.days_before))
        setDaysAfter(String(policy.days_after))
        setOnDueDate(Boolean(policy.include_on_due_date))
        setPlannedSequence(Array.isArray(policy.planned_sequence) ? policy.planned_sequence : [])
        setPolicyLoadedInvoiceId(String(selectedInvoiceId))
        setFieldErrors((current) => ({
          ...current,
          enabled: '',
          days_before: '',
          days_after: '',
          include_on_due_date: '',
        }))
      })
      .catch((errorValue) => {
        if (active) setPolicyLoadError(errorValue.message || 'Unable to load automatic reminder rules.')
      })
      .finally(() => {
        if (active) setPolicyLoading(false)
      })
    return () => { active = false }
  }, [loading, mode, policyReloadKey, selectedInvoiceId])

  useEffect(() => {
    if (
      mode !== 'automatic'
      || policyLoading
      || policyLoadError
      || policyLoadedInvoiceId !== String(selectedInvoiceId)
      || !policyDirty
    ) return undefined

    const before = Number(daysBefore)
    const after = Number(daysAfter)
    const valuesAreValid = String(daysBefore).trim() !== '' && String(daysAfter).trim() !== ''
      && Number.isInteger(before) && before >= 0 && before <= 30
      && Number.isInteger(after) && after >= 0 && after <= 30
    const requestId = previewRequestRef.current + 1
    previewRequestRef.current = requestId
    const timer = window.setTimeout(() => {
      if (!valuesAreValid) {
        setPreviewLoading(false)
        setPreviewError('')
        setPlannedSequence([])
        return
      }
      setPreviewLoading(true)
      setPreviewError('')
      previewInvoiceReminderPolicy(selectedInvoiceId, {
        days_before: before,
        days_after: after,
        include_on_due_date: onDueDate,
      })
        .then((response) => {
          if (previewRequestRef.current !== requestId) return
          setPlannedSequence(Array.isArray(response.planned_sequence) ? response.planned_sequence : [])
        })
        .catch((errorValue) => {
          if (previewRequestRef.current !== requestId) return
          setPreviewError(errorValue.message || 'Unable to preview the reminder sequence.')
        })
        .finally(() => {
          if (previewRequestRef.current === requestId) setPreviewLoading(false)
        })
    }, valuesAreValid ? 400 : 0)

    return () => {
      window.clearTimeout(timer)
    }
  }, [daysAfter, daysBefore, mode, onDueDate, policyDirty, policyLoadError, policyLoadedInvoiceId, policyLoading, previewRetryKey, selectedInvoiceId])

  const selectInvoice = (value) => {
    setSelectedInvoiceId(value)
    setMessageLoading(true)
    setMessageLoadError('')
    setDefaultMessage('')
    setMessage('')
    previewRequestRef.current += 1
    setPolicyLoadedInvoiceId('')
    setPolicyLoadError('')
    setPolicyDirty(false)
    setPreviewError('')
    setPlannedSequence([])
    setError('')
    setFieldErrors({})
  }

  const validate = () => {
    const nextFieldErrors = {}
    let nextError = ''
    if (!selectedInvoiceId) nextError = 'Select an eligible invoice.'
    else if (mode === 'manual' && recipientError) nextError = recipientError
    if (mode === 'manual' && !normalizeMessage(message)) nextFieldErrors.message = 'Enter an email message.'
    else if (mode === 'manual' && normalizeMessage(message).length > 2000) nextFieldErrors.message = 'Email message cannot exceed 2000 characters.'
    if (mode === 'manual' && when === 'later') {
      if (!scheduleDate || !scheduleTime) nextFieldErrors.schedule = 'Select a schedule date and time.'
      else if (!Number.isFinite(pktDateTimeValue(scheduleDate, scheduleTime)) || pktDateTimeValue(scheduleDate, scheduleTime) <= Date.now()) nextFieldErrors.schedule = 'Select a future date and time in PKT.'
    }
    if (mode === 'automatic') {
      const before = Number(daysBefore)
      const after = Number(daysAfter)
      if (String(daysBefore).trim() === '' || !Number.isInteger(before) || before < 0 || before > 30) nextFieldErrors.days_before = 'Enter a whole number from 0 to 30.'
      if (String(daysAfter).trim() === '' || !Number.isInteger(after) || after < 0 || after > 30) nextFieldErrors.days_after = 'Enter a whole number from 0 to 30.'
      if (policyEnabled && before === 0 && after === 0 && !onDueDate) nextFieldErrors.automatic = 'Enable at least one reminder: before, due date, or overdue.'
    }
    if (!nextError && Object.values(nextFieldErrors).some(Boolean)) nextError = 'Please correct the highlighted fields.'
    setFieldErrors(nextFieldErrors)
    setError(nextError)
    return !nextError && !Object.values(nextFieldErrors).some(Boolean)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!validate()) return
    setSubmitting(true)
    setError('')
    try {
      let successMessage = '1 reminder sent successfully.'
      if (mode === 'automatic') {
        previewRequestRef.current += 1
        setPreviewLoading(false)
        const savedPolicy = await saveInvoiceReminderPolicy(selectedInvoiceId, {
          enabled: policyEnabled,
          days_before: Number(daysBefore),
          days_after: Number(daysAfter),
          include_on_due_date: onDueDate,
        })
        setPolicyEnabled(Boolean(savedPolicy.enabled))
        setDaysBefore(String(savedPolicy.days_before))
        setDaysAfter(String(savedPolicy.days_after))
        setOnDueDate(Boolean(savedPolicy.include_on_due_date))
        setPlannedSequence(Array.isArray(savedPolicy.planned_sequence) ? savedPolicy.planned_sequence : [])
        setPolicyDirty(false)
        successMessage = 'Automatic reminder rules saved.'
      } else if (when === 'later') {
        const normalizedMessage = normalizeMessage(message)
        await scheduleInvoiceReminder(selectedInvoiceId, {
          channel: 'Email',
          scheduled_date: scheduleDate,
          scheduled_time: scheduleTime,
          email_message: normalizedMessage === normalizeMessage(defaultMessage) ? null : normalizedMessage,
        })
        successMessage = 'Reminder scheduled successfully.'
      } else {
        const normalizedMessage = normalizeMessage(message)
        await sendInvoiceReminder(selectedInvoiceId, {
          channel: 'Email',
          email_message: normalizedMessage === normalizeMessage(defaultMessage) ? null : normalizedMessage,
        })
      }
      setSent(true)
      onSuccess?.(successMessage)
    } catch (errorValue) {
      const serverFields = errorValue.fieldErrors || {}
      setFieldErrors((current) => ({
        ...current,
        message: serverFields.email_message || '',
        schedule: serverFields.scheduled_at || serverFields.scheduled_date || serverFields.scheduled_time || '',
        enabled: serverFields.enabled || '',
        days_before: serverFields.days_before || '',
        days_after: serverFields.days_after || '',
        include_on_due_date: serverFields.include_on_due_date || '',
        automatic: serverFields.non_field_errors || '',
      }))
      setError(errorValue.message || 'Unable to save the reminder. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const noEligibleInvoices = !loading && !invoices.length
  const normalizedMessage = normalizeMessage(message)
  const normalizedDefaultMessage = normalizeMessage(defaultMessage)
  const messageChanged = normalizedMessage !== normalizedDefaultMessage
  const messageLength = normalizedMessage.length
  const scheduleTimestamp = pktDateTimeValue(scheduleDate, scheduleTime)
  const scheduleInvalid = when === 'later' && (!scheduleDate || !scheduleTime || !Number.isFinite(scheduleTimestamp))
  const daysBeforeInvalid = String(daysBefore).trim() === '' || !Number.isInteger(Number(daysBefore)) || Number(daysBefore) < 0 || Number(daysBefore) > 30
  const daysAfterInvalid = String(daysAfter).trim() === '' || !Number.isInteger(Number(daysAfter)) || Number(daysAfter) < 0 || Number(daysAfter) > 30
  const policyRangeInvalid = daysBeforeInvalid || daysAfterInvalid
  const policyActiveInvalid = policyEnabled && Number(daysBefore) === 0 && Number(daysAfter) === 0 && !onDueDate
  const policyInvalid = policyRangeInvalid || policyActiveInvalid
  const submitDisabled = loading || submitting || noEligibleInvoices || !selectedInvoiceId
    || (mode === 'manual' && Boolean(recipientError))
    || (mode === 'manual' && (messageLoading || Boolean(messageLoadError) || !normalizedMessage || messageLength > 2000 || scheduleInvalid))
    || (mode === 'automatic' && (policyLoading || Boolean(policyLoadError) || policyLoadedInvoiceId !== String(selectedInvoiceId) || policyInvalid))

  return (
    <div className="action-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !submitting && onClose?.()} role="presentation">
      <section aria-label="Smart payment reminder" aria-modal="true" className="action-modal payment-reminder-modal" ref={dialogRef} role="dialog" tabIndex={-1}>
        {sent ? (
          <div className="payment-reminder-success">
            <span className="action-modal-icon is-success"><CheckCircle2 size={24} /></span>
            <div><h2>Reminder Updated Successfully</h2><p>The invoice activity timeline has been refreshed with this action.</p></div>
            <button className="primary-button" onClick={onClose} type="button">Done</button>
          </div>
        ) : (
          <form aria-label="Payment reminder form" className="payment-reminder-form local-action-flow" onSubmit={handleSubmit} ref={formRef}>
            <header className="payment-reminder-heading">
              <span><BellRing size={28} /></span>
              <div><h1>Smart Payment Reminder</h1><p>Review the reminder and choose when it should be sent.</p></div>
              <button aria-label="Close payment reminder" className="icon-button payment-reminder-close" disabled={submitting} onClick={onClose} type="button"><X size={19} /></button>
            </header>

            <div className="payment-reminder-body">
            {loading ? (
              <div aria-label="Loading reminder details" className="billing-modal-skeleton" role="status"><span /><span /><span /><span /></div>
            ) : noEligibleInvoices ? (
              <div className="billing-modal-empty" role="status"><CheckCircle2 size={28} /><strong>No unpaid invoices require reminders.</strong><p>Draft, paid, cancelled, and archived invoices are excluded.</p></div>
            ) : (
              <>
                <div className="payment-reminder-fields payment-reminder-fields--single">
                  <label><span>{isInvoiceLocked ? 'Invoice' : 'Client / Invoice'} *</span>
                    {isInvoiceLocked ? <input readOnly value={`${selectedInvoice?.invoice_number || selectedInvoice?.id || ''} · ${selectedInvoice?.client_name || selectedClient?.name || ''}`} /> : (
                      <select onChange={(event) => selectInvoice(event.target.value)} required value={selectedInvoiceId}>
                        {invoices.map((invoice) => <option key={invoice.id} value={String(invoice.id)}>{invoice.invoice_number || `#${invoice.id}`} · {invoice.client_name || invoice.client}</option>)}
                      </select>
                    )}
                  </label>
                  <label><span>Recipient *</span><input aria-invalid={mode === 'manual' && Boolean(recipientError)} readOnly value={selectedClient?.email || selectedInvoice?.client_email || ''} placeholder="Client email address" />{mode === 'manual' && recipientError && <small className="billing-field-error">{recipientError}</small>}</label>
                </div>

                <section aria-label="Invoice summary" className="payment-reminder-summary"><h2>Invoice Summary</h2><div>
                  <span>Total<strong>{moneyFormat(selectedInvoice?.total_amount, selectedInvoice?.currency)}</strong></span>
                  <span>Paid<strong>{moneyFormat(selectedInvoice?.paid_amount, selectedInvoice?.currency)}</strong></span>
                  <span>Outstanding<strong>{moneyFormat(selectedInvoice?.balance_amount, selectedInvoice?.currency)}</strong></span>
                  <span>Due<strong>{displayDate(selectedInvoice?.due_date)}</strong></span>
                </div><p className="payment-reminder-summary-meta">{selectedInvoice?.invoice_number} · {selectedInvoice?.client_name || selectedClient?.name} · {selectedInvoice?.status}</p></section>

                <div className="billing-dialog-tabs" role="tablist">
                  <button aria-selected={mode === 'manual'} className={mode === 'manual' ? 'is-active' : ''} onClick={() => setMode('manual')} role="tab" type="button">Manual / Scheduled</button>
                  <button aria-selected={mode === 'automatic'} className={mode === 'automatic' ? 'is-active' : ''} onClick={() => setMode('automatic')} role="tab" type="button">Automatic Reminders</button>
                </div>

                {mode === 'manual' ? (
                  <div role="tabpanel">
                    <div className="reminder-choice">
                      <label><input checked={when === 'now'} name="reminder-when" onChange={() => setWhen('now')} type="radio" /> Send Now</label>
                      <label><input checked={when === 'later'} name="reminder-when" onChange={() => setWhen('later')} type="radio" /> Schedule Reminder</label>
                    </div>
                    {when === 'later' && <div className="reminder-schedule-grid">
                      <label><span>Schedule Date *</span><input aria-invalid={Boolean(fieldErrors.schedule)} min={pktToday()} onChange={(event) => { setScheduleDate(event.target.value); setFieldErrors((current) => ({ ...current, schedule: '' })); setError('') }} required type="date" value={scheduleDate} /></label>
                      <label><span>Time (PKT) *</span><input aria-invalid={Boolean(fieldErrors.schedule)} onChange={(event) => { setScheduleTime(event.target.value); setFieldErrors((current) => ({ ...current, schedule: '' })); setError('') }} required type="time" value={scheduleTime} /></label>
                      {fieldErrors.schedule && <small className="billing-field-error reminder-schedule-error">{fieldErrors.schedule}</small>}
                    </div>}
                    <div className="payment-reminder-message">
                      <div className="payment-reminder-message-heading">
                        <label htmlFor="payment-reminder-email-message">Email Message *</label>
                        <button className="payment-reminder-reset" disabled={!messageChanged || messageLoading || Boolean(messageLoadError) || submitting} onClick={() => { setMessage(defaultMessage); setFieldErrors((current) => ({ ...current, message: '' })); setError('') }} type="button">Reset to default</button>
                      </div>
                      <textarea
                        aria-describedby="payment-reminder-message-help payment-reminder-message-count"
                        aria-invalid={Boolean(fieldErrors.message)}
                        disabled={messageLoading || Boolean(messageLoadError) || submitting}
                        id="payment-reminder-email-message"
                        onChange={(event) => { setMessage(event.target.value); setFieldErrors((current) => ({ ...current, message: '' })); setError('') }}
                        placeholder={messageLoading ? 'Loading the default message...' : ''}
                        required
                        rows={6}
                        value={message}
                      />
                      {messageLoading && <small className="payment-reminder-message-loading" role="status"><Loader2 className="spin" size={14} />Loading the default email message...</small>}
                      {messageLoadError && <div className="billing-modal-error payment-reminder-message-error" role="alert"><AlertTriangle size={18} /><div><strong>Message unavailable</strong><p>{messageLoadError}</p></div><button className="secondary-button" onClick={() => setMessageReloadKey((value) => value + 1)} type="button">Retry</button></div>}
                      {fieldErrors.message && <small className="billing-field-error">{fieldErrors.message}</small>}
                      <div className="payment-reminder-message-meta">
                        <small id="payment-reminder-message-help">The email header, invoice summary table and footer are added automatically.</small>
                        <small className={messageLength >= 1800 ? 'is-near-limit' : ''} id="payment-reminder-message-count">{messageLength} / 2000</small>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="automatic-reminder-panel" role="tabpanel">
                    {policyLoading ? (
                      <div aria-label="Loading automatic reminder rules" className="billing-modal-skeleton automatic-reminder-loading" role="status"><span /><span /></div>
                    ) : policyLoadError ? (
                      <div className="billing-modal-error" role="alert"><AlertTriangle size={18} /><div><strong>Rules unavailable</strong><p>{policyLoadError}</p></div><button className="secondary-button" onClick={() => setPolicyReloadKey((value) => value + 1)} type="button">Retry</button></div>
                    ) : (
                      <>
                        <label className="reminder-choice"><input checked={policyEnabled} disabled={submitting} onChange={(event) => { setPolicyEnabled(event.target.checked); setFieldErrors((current) => ({ ...current, enabled: '', automatic: '' })); setError('') }} type="checkbox" /> Enable Automatic Reminders</label>
                        {fieldErrors.enabled && <small className="billing-field-error">{fieldErrors.enabled}</small>}
                        <div className="reminder-schedule-grid automatic-reminder-inputs">
                          <label><span>Days Before Due Date</span><input aria-invalid={Boolean(fieldErrors.days_before) || daysBeforeInvalid} disabled={!policyEnabled || submitting} max="30" min="0" onChange={(event) => { setDaysBefore(event.target.value); setPolicyDirty(true); setFieldErrors((current) => ({ ...current, days_before: '', automatic: '' })); setError('') }} step="1" type="number" value={daysBefore} /><small>0 turns that reminder off</small>{(fieldErrors.days_before || daysBeforeInvalid) && <small className="billing-field-error">{fieldErrors.days_before || 'Enter a whole number from 0 to 30.'}</small>}</label>
                          <label><span>Days After Due Date</span><input aria-invalid={Boolean(fieldErrors.days_after) || daysAfterInvalid} disabled={!policyEnabled || submitting} max="30" min="0" onChange={(event) => { setDaysAfter(event.target.value); setPolicyDirty(true); setFieldErrors((current) => ({ ...current, days_after: '', automatic: '' })); setError('') }} step="1" type="number" value={daysAfter} /><small>0 turns that reminder off</small>{(fieldErrors.days_after || daysAfterInvalid) && <small className="billing-field-error">{fieldErrors.days_after || 'Enter a whole number from 0 to 30.'}</small>}</label>
                        </div>
                        <label className="reminder-due-checkbox"><input checked={onDueDate} disabled={!policyEnabled || submitting} onChange={(event) => { setOnDueDate(event.target.checked); setPolicyDirty(true); setFieldErrors((current) => ({ ...current, include_on_due_date: '', automatic: '' })); setError('') }} type="checkbox" /> Include reminder on Due Date</label>
                        {fieldErrors.include_on_due_date && <small className="billing-field-error">{fieldErrors.include_on_due_date}</small>}
                        {(policyActiveInvalid || fieldErrors.automatic) && <p className="automatic-reminder-validation" role="alert">{fieldErrors.automatic || 'Enable at least one reminder: before, due date, or overdue.'}</p>}
                        <div className="reminder-policy-preview">
                          <div className="reminder-policy-preview-heading"><strong>Planned Sequence</strong>{previewLoading && <small role="status"><Loader2 className="spin" size={14} />Updating...</small>}</div>
                          {!policyEnabled ? (
                            <p>Automatic reminders are off</p>
                          ) : previewError ? (
                            <div className="automatic-reminder-preview-error" role="alert"><span>{previewError}</span><button className="secondary-button" onClick={() => { setPolicyDirty(true); setPreviewRetryKey((value) => value + 1) }} type="button">Retry</button></div>
                          ) : plannedSequence.length ? (
                            <ul className="automatic-reminder-sequence">
                              {plannedSequence.map((item) => <li key={`${item.type}-${item.date}`}><span><strong>{reminderTypeLabels[item.type] || item.type}</strong><time dateTime={item.date}>{displaySequenceDate(item.date)}</time></span><small className={`reminder-sequence-status is-${item.status}`}>{String(item.status || '').charAt(0).toUpperCase() + String(item.status || '').slice(1)}</small></li>)}
                            </ul>
                          ) : (
                            <p>No reminders planned</p>
                          )}
                        </div>
                        <p className="payment-reminder-note automatic-reminder-recipient-note"><Mail size={16} />Automatic reminders are sent to the invoice client's email at the time of sending.</p>
                        <p className="payment-reminder-note"><CalendarClock size={16} />Reminders stop when the invoice is fully paid.</p>
                      </>
                    )}
                  </div>
                )}
              </>
            )}

            {error && <div className="action-toast" role="alert"><AlertTriangle size={16} />{error}</div>}
            </div>
            <footer className="payment-reminder-actions">
              <button className="secondary-button" disabled={submitting} onClick={onClose} type="button">Close</button>
              {!noEligibleInvoices && <button className="primary-button" disabled={submitDisabled} type="submit">
                {submitting ? <Loader2 className="spin" size={16} /> : mode === 'automatic' ? <BellRing size={16} /> : when === 'later' ? <CalendarClock size={16} /> : <Mail size={16} />}
                {submitting ? mode === 'automatic' ? 'Saving...' : when === 'later' ? 'Scheduling...' : 'Sending...' : mode === 'automatic' ? 'Save Reminder Rules' : when === 'later' ? 'Save Schedule' : 'Send Reminder'}
              </button>}
            </footer>
          </form>
        )}
      </section>
    </div>
  )
}

export default PaymentReminderModal
