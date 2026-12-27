import { useEffect, useMemo, useRef, useState } from 'react'
import Dialog from '../../components/Dialog'
import DateInput from '../../components/DateInput'
import Sym from '../../components/Sym'
import {
  fetchInvoicePreview, fetchInvoiceReminderMessage, getInvoiceReminderPolicy, previewInvoiceReminderPolicy, saveInvoiceReminderPolicy, scheduleInvoiceReminder, sendInvoiceReminder, sendInvoiceReminders,
} from '../../services/billingService'
import { pakistanToday } from '../../utils/pakistanTime'
import { amountOnly, fetchAllClients, joinDots, money, plural, shortDate, useLoad } from '../clients/clientData'
import { EmptyState, Segmented } from '../clients/ClientParts'
import { can, dueText, fetchOpenInvoices, isOverdue, nameOf } from './billingData'
import { Field, InvoiceChip, Switch } from './BillingParts'

const LIMIT = 2000
const tidy = (text) => String(text || '').replace(/\r\n?/g, '\n').trim()
const STEP = { before: 'Before the due date', due: 'On the due date', overdue: 'After the due date' }
const SKIPPED = { cooldown: 'already reminded in the last 24 hours', no_client_email: 'no client email', already_paid: 'already paid' }

/** Days for the automatic reminders of one invoice, with the dates they fall on. */
function Rules({ invoiceId, rules, onChange }) {
  const [plan, setPlan] = useState({ dates: rules.planned_sequence || [], error: false })
  const { days_before: before, days_after: after, include_on_due_date: due } = rules
  const valid = [before, after].every((days) => String(days).trim() !== '' && Number.isInteger(Number(days)) && days >= 0 && days <= 30)
  useEffect(() => {
    if (!valid) return undefined
    let active = true
    const timer = setTimeout(() => {
      previewInvoiceReminderPolicy(invoiceId, { days_before: Number(before), days_after: Number(after), include_on_due_date: due })
        .then((result) => { if (active) setPlan({ dates: result.planned_sequence || [], error: false }) })
        .catch(() => { if (active) setPlan({ dates: [], error: true }) })
    }, 400)
    return () => { active = false; clearTimeout(timer) }
  }, [after, before, due, invoiceId, valid])
  const days = (field, label) => {
    const value = rules[field]
    const wrong = String(value).trim() === '' || !Number.isInteger(Number(value)) || value < 0 || value > 30
    return <Field error={wrong ? 'A whole number from 0 to 30' : ''} hint={Number(value) ? 'days' : 'Not sent'} label={label}><input max="30" min="0" onChange={(event) => onChange({ [field]: event.target.value })} type="number" value={value} /></Field>
  }
  return <>
    <Switch checked={rules.enabled} detail="Emails go out at 9:00 AM and stop when the invoice is paid." onChange={(enabled) => onChange({ enabled })} title="Remind the client automatically" />
    {rules.enabled && <>
      <div className="cl-pair">{days('days_before', 'Days before due')}{days('days_after', 'Days after due')}</div>
      <label className="cl-check"><input checked={due} onChange={(event) => onChange({ include_on_due_date: event.target.checked })} type="checkbox" />Also on the due date</label>
      {plan.error ? <p className="is-alert" role="alert">The reminder dates could not be loaded.</p> : valid && plan.dates.length > 0 && <dl className="bl-box">{plan.dates.map((item) => <div key={`${item.type}-${item.date}`}><dt>{STEP[item.type] || item.type}</dt><dd>{joinDots(shortDate(item.date), item.status !== 'upcoming' && item.status)}</dd></div>)}</dl>}
    </>}
  </>
}

/** Reminder emails: send now to one or more clients, send later, or set one invoice's automatic reminders. */
export function PaymentReminderModal({ invoiceId = '', onClose, onSuccess }) {
  const [mode, setMode] = useState('now')
  const [picked, setPicked] = useState(null)
  const [edited, setEdited] = useState(null)
  const [date, setDate] = useState('')
  const [time, setTime] = useState('09:00')
  const [rules, setRules] = useState(null)
  const [message, setMessage] = useState({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const sending = useRef(false)

  const open = useLoad(() => (invoiceId ? fetchInvoicePreview(invoiceId).then((invoice) => [invoice].filter(can.pay)) : fetchOpenInvoices()))
  const clients = useLoad(fetchAllClients)
  // Without the client list the server still checks each address.
  const noEmail = useMemo(() => new Set((clients.data || []).filter((client) => !String(client.email || '').trim()).map((client) => client.id)), [clients.data])
  const invoices = useMemo(() => open.data || [], [open.data])
  const ready = invoices.filter((invoice) => !noEmail.has(invoice.client))
  const chosen = ready.filter((invoice) => (picked ? picked.has(invoice.id) : invoiceId || isOverdue(invoice)))
  const first = chosen[0]
  const firstId = first?.id

  useEffect(() => {
    if (!firstId) return undefined
    let active = true
    fetchInvoiceReminderMessage(firstId)
      .then((result) => { if (active) setMessage({ id: firstId, text: tidy(result?.email_message) }) })
      .catch(() => { if (active) setMessage({ id: firstId, error: true }) })
    return () => { active = false }
  }, [firstId])
  const ruleId = mode === 'auto' && chosen.length === 1 ? firstId : null
  useEffect(() => {
    if (!ruleId) return undefined
    let active = true
    getInvoiceReminderPolicy(ruleId)
      .then((result) => { if (active) setRules({ id: ruleId, ...result }) })
      .catch(() => { if (active) setRules({ id: ruleId, error: true }) })
    return () => { active = false }
  }, [ruleId])

  const usual = message.id === firstId ? message.text : ''
  const custom = edited !== null && tidy(edited) !== usual ? tidy(edited) : ''
  const pick = (ids) => { setPicked(new Set(ids)); setError('') }
  const toggle = (id) => { const next = new Set(chosen.map((invoice) => invoice.id)); if (!next.delete(id)) next.add(id); pick(next) }

  const check = (now) => {
    if (!chosen.length) return 'Choose at least one invoice.'
    if (mode === 'auto') {
      if (chosen.length > 1) return 'Automatic reminders are set for one invoice at a time.'
      if (rules?.id !== ruleId || rules.error) return 'The rules are not loaded yet.'
      if (![rules.days_before, rules.days_after].every((days) => String(days).trim() !== '' && Number.isInteger(Number(days)) && days >= 0 && days <= 30)) return 'Enter whole numbers from 0 to 30.'
      return rules.enabled && !Number(rules.days_before) && !Number(rules.days_after) && !rules.include_on_due_date ? 'Choose at least one day for the reminders.' : ''
    }
    if (edited !== null && !tidy(edited)) return 'Write a message, or go back to the usual one.'
    if (tidy(edited).length > LIMIT) return `Keep the message under ${LIMIT} characters.`
    if (mode === 'later' && !(Date.parse(`${date}T${time}:00+05:00`) > now)) return 'Choose a date and time in the future.'
    return ''
  }

  const submit = async () => {
    const problem = check(Number(new Date()))
    setError(problem)
    if (problem || sending.current) return
    sending.current = true
    setBusy(true)
    let text
    try {
      if (mode === 'auto') {
        await saveInvoiceReminderPolicy(firstId, { enabled: Boolean(rules.enabled), days_before: Number(rules.days_before), days_after: Number(rules.days_after), include_on_due_date: Boolean(rules.include_on_due_date) })
        text = rules.enabled ? `Automatic reminders are on for ${nameOf(first)}.` : `Automatic reminders are off for ${nameOf(first)}.`
      } else if (mode === 'later') {
        const results = await Promise.allSettled(chosen.map((invoice) => scheduleInvoiceReminder(invoice.id, { channel: 'Email', scheduled_date: date, scheduled_time: time, email_message: custom || null })))
        const failed = chosen.filter((_, index) => results[index].status === 'rejected')
        if (failed.length) {
          // Only the ones that failed stay ticked, so a retry does not send twice.
          pick(failed.map((invoice) => invoice.id))
          throw new Error(`${plural(chosen.length - failed.length, 'reminder')} scheduled. Not scheduled: ${failed.map(nameOf).join(', ')}. ${results.find((result) => result.status === 'rejected').reason.message}`)
        }
        text = `${plural(chosen.length, 'reminder')} scheduled for ${shortDate(date)}, ${time}.`
      } else if (chosen.length === 1) {
        await sendInvoiceReminder(firstId, { channel: 'Email', email_message: custom || null })
        text = `Reminder for ${nameOf(first)} is on its way to ${first.client_name}.`
      } else {
        const { accepted, skipped } = await sendInvoiceReminders(chosen.map((invoice) => invoice.id), custom)
        const why = skipped.map((item) => `${nameOf(chosen.find((invoice) => invoice.id === item.invoice_id))} (${SKIPPED[item.reason] || 'not allowed'})`).join(', ')
        if (!accepted.length) throw new Error(`No reminder was sent: ${why}.`)
        text = `${plural(accepted.length, 'reminder')} on the way.${why ? ` Skipped: ${why}.` : ''}`
      }
      onClose()
      onSuccess?.(text)
    } catch (failure) {
      setError(failure.message || 'The reminder could not be sent. Try again.')
      setBusy(false)
    } finally {
      sending.current = false
    }
  }

  const label = mode === 'auto' ? 'Save rules' : mode === 'later' ? `Schedule ${chosen.length > 1 ? `${chosen.length} reminders` : 'reminder'}` : `Send ${chosen.length > 1 ? `${chosen.length} reminders` : 'reminder'}`
  const many = !invoiceId && invoices.length > 0
  return (
    <Dialog busy={busy} className="bl-remind" footer={ready.length > 0 && <button className="lw-btn is-primary" disabled={busy || !chosen.length} type="submit"><Sym className={busy ? 'lw-spin' : ''} name={busy ? 'progress_activity' : mode === 'now' ? 'send' : mode === 'later' ? 'schedule' : 'check'} size={20} />{busy ? 'Working…' : label}</button>} onClose={onClose} onSubmit={submit} title="Send payment reminder">
      {open.error ? <EmptyState action={<button className="lw-btn is-tonal" onClick={open.reload} type="button"><Sym name="refresh" size={20} />Try again</button>} icon="cloud_off" title="Couldn’t load your invoices">Check your internet connection and try again.</EmptyState>
        : open.loading || (clients.loading && !clients.data) ? <div aria-label="Loading invoices" className="lw-skeleton-rows" role="status">{[1, 2, 3].map((row) => <div key={row}><span><b /><b /></span></div>)}</div>
          : !invoices.length ? <EmptyState icon="task_alt" title="No reminder needed">{invoiceId ? 'This invoice has nothing left to pay.' : 'Every issued invoice is paid.'}</EmptyState>
            : <>
              <div className="bl-pick">
                {many && <header><label className="cl-check"><input checked={chosen.length > 0 && chosen.length === ready.length} onChange={(event) => pick(event.target.checked ? ready.map((invoice) => invoice.id) : [])} ref={(box) => { if (box) box.indeterminate = chosen.length > 0 && chosen.length < ready.length }} type="checkbox" /><b>{chosen.length} of {ready.length} selected</b></label><small>Unpaid & overdue</small></header>}
                <ul>{invoices.map((invoice) => {
                  const blocked = noEmail.has(invoice.client)
                  return <li key={invoice.id}><label><input checked={chosen.includes(invoice)} disabled={blocked || !many} onChange={() => toggle(invoice.id)} type="checkbox" /><span><b>{joinDots(nameOf(invoice), invoice.client_name)}</b><small className={isOverdue(invoice) ? 'is-alert' : undefined}>{joinDots(dueText(invoice), blocked && 'No client email')}</small></span><b>{invoice.currency ? money(invoice.balance_amount, invoice.currency) : amountOnly(invoice.balance_amount)}</b><InvoiceChip invoice={invoice} /></label></li>
                })}</ul>
              </div>
              {ready.length > 0 ? <>
                <Segmented label="When to send" name="reminder-mode" onChange={(next) => { setMode(next); setError('') }} options={[['now', 'Now', 'send'], ['later', 'Later', 'schedule'], ['auto', 'Automatic', 'sync']]} value={mode} />
                {mode === 'later' && <div className="cl-pair"><Field label="Date" required><DateInput min={pakistanToday()} onChange={(event) => setDate(event.target.value)} value={date} /></Field><Field label="Time (PKT)" required><input onChange={(event) => setTime(event.target.value)} type="time" value={time} /></Field></div>}
                {mode === 'auto' ? (chosen.length !== 1 ? <p className="cs-hint"><Sym name="info" size={18} />Choose one invoice to set its automatic reminders.</p>
                  : rules?.id !== ruleId ? <p role="status">Loading the rules…</p> : rules.error ? <p className="is-alert" role="alert">The rules could not be loaded. Close this window and try again.</p>
                    : <Rules invoiceId={ruleId} key={ruleId} onChange={(change) => { setRules((current) => ({ ...current, ...change })); setError('') }} rules={rules} />)
                  : first && <div className="bl-message">
                    <header><b>Message preview · {first.client_name}</b><button className="lw-link" disabled={!usual} onClick={() => setEdited(edited === null ? usual : null)} type="button">{edited === null ? 'Edit message' : 'Use the usual message'}</button></header>
                    {edited === null ? <p>{message.id !== firstId ? 'Loading the message…' : message.error ? 'The preview could not be loaded. The usual message will be sent.' : usual}</p> : <label className="lx-field"><textarea aria-label="Message" maxLength={LIMIT} onChange={(event) => setEdited(event.target.value)} rows="5" value={edited} /></label>}
                    <small>{edited !== null && chosen.length > 1 ? 'Every selected client gets this same text. ' : ''}The email also shows each client their own invoice number, amount and due date, with a link to the invoice.</small>
                  </div>}
              </> : <p className="cs-hint"><Sym name="info" size={18} />Add an email address to the client first. Reminders are sent by email.</p>}
              {error && <p className="is-alert" role="alert">{error}</p>}
            </>}
    </Dialog>
  )
}

export default PaymentReminderModal
