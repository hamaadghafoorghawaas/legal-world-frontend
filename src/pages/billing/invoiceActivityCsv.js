import { formatDateTime } from '../../utils/datePreferences'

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
  return formatDateTime(date)
}

function titleCase(value) {
  const text = String(value || '')
  return text ? `${text.charAt(0).toUpperCase()}${text.slice(1)}` : ''
}

export function reminderRulesSummary(rules) {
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

export function reminderHistoryLabel(reminder) {
  const source = reminder.source === 'auto' ? 'Automatic' : 'Manual'
  return `${source} · ${REMINDER_KIND_LABELS[reminder.kind] || titleCase(reminder.kind)}`
}

export function invoiceActivityCsvRows(activity = {}) {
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
