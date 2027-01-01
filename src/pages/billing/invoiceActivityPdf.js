import { drawRoundedPanel, loadJsPdf, splitParagraph } from './invoicePdf'
import { addUrduSupport } from '../../utils/pdfUrdu'
import { formatDateTime } from '../../utils/datePreferences'

const colors = {
  page: [255, 255, 255],
  card: [255, 255, 255],
  border: [148, 163, 184],
  line: [51, 65, 85],
  text: [15, 23, 42],
  muted: [100, 116, 139],
  blue: [37, 99, 235],
}

function formatTimestamp(value) {
  if (!value) return 'Timestamp unavailable'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return `${value} · time unavailable`
  return formatDateTime(date)
}

function titleCase(value) {
  return String(value || '')
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function localIsoDate() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function eventDescription(event) {
  const eventType = event.type || event.event_type
  if (eventType !== 'reminder_sent') return event.description || 'No additional details.'
  const sourceValue = event.source || event.metadata?.source_label || event.metadata?.source
  const source = String(sourceValue || '').toLowerCase()
  const sourceLabel = source === 'auto' || source === 'automatic'
    ? 'Automatic'
    : source === 'manual'
      ? 'Manual'
      : ''
  return sourceLabel
    ? `${event.metadata?.channel || 'Email'} reminder sent · ${sourceLabel}`
    : event.description || 'No additional details.'
}

function ruleSummary(activity) {
  const policy = activity.automatic_reminder_rule || activity.reminder_policy || {}
  if (!policy.enabled) return 'Automatic rules: Disabled'
  const parts = ['Automatic rules: Enabled']
  if (Number(policy.days_before) > 0) parts.push(`${policy.days_before} days before`)
  if (policy.on_due_date || policy.include_on_due_date) parts.push('on due date')
  if (Number(policy.days_after) > 0) parts.push(`${policy.days_after} days after`)
  return parts.join(' · ')
}

function reminderLabel(reminder) {
  const source = reminder.source === 'auto' ? 'Automatic' : 'Manual'
  const kind = reminder.kind ? ` · ${titleCase(reminder.kind)}` : ''
  return `${source}${kind} · ${titleCase(reminder.status)}`
}

function safeFilenamePart(value) {
  return String(value || 'invoice')
    .trim()
    .replace(/[^a-z0-9._-]+/gi, '-')
    .replace(/^-+|-+$/g, '') || 'invoice'
}

export async function generateInvoiceActivityPdf(activity = {}) {
  const jsPDF = await loadJsPdf()
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' })
  await addUrduSupport(doc, activity)
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const contentX = 14
  const contentW = pageWidth - 28
  const contentBottom = pageHeight - 22
  const invoice = activity.invoice || {}
  const events = [...(activity.events || activity.results || [])]
    .sort((left, right) => String(left.timestamp || left.created_at).localeCompare(String(right.timestamp || right.created_at)))
  const reminderHistory = activity.reminder_history || activity.email_delivery?.history || []
  let y = 14

  const drawPageHeader = (continued = false) => {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(...colors.text)
    doc.text(formatTimestamp(new Date().toISOString()), contentX, y)
    doc.setFont('helvetica', 'bold')
    doc.text(`Legal World — Billing & Invoicing${continued ? ' · Activity Timeline' : ''}`, pageWidth / 2, y, { align: 'center' })
    doc.setDrawColor(...colors.line)
    doc.setLineWidth(0.25)
    doc.line(contentX, y + 4, pageWidth - contentX, y + 4)
    y += 11
  }

  const addPage = (continued = true) => {
    doc.addPage()
    y = 14
    drawPageHeader(continued)
  }

  const ensureSpace = (height) => {
    if (y + height > contentBottom) addPage()
  }

  drawPageHeader()

  drawRoundedPanel(doc, contentX, y, contentW, 22, colors.card, colors.line, 2)
  const summary = [
    ['Invoice', invoice.invoice_number || `Invoice ${invoice.id || ''}`],
    ['Client', invoice.client_name || '—'],
    ['Status', invoice.status || 'Draft'],
  ]
  const summaryW = contentW / 3
  summary.forEach(([label, value], index) => {
    const x = contentX + (index * summaryW) + 4
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.setTextColor(...colors.muted)
    doc.text(label, x, y + 7)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.setTextColor(...colors.text)
    doc.text(splitParagraph(doc, value, summaryW - 8).slice(0, 2), x, y + 14)
  })
  y += 28

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(...colors.muted)
  const auditNote = splitParagraph(doc, 'Activity entries come from confirmed server records. Unavailable historical timestamps are not inferred.', contentW)
  doc.text(auditNote, contentX, y)
  y += (auditNote.length * 3.5) + 7

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...colors.text)
  doc.text('Activity Timeline', contentX, y)
  y += 7

  if (!events.length) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...colors.muted)
    doc.text('No activity has been recorded for this invoice.', contentX, y)
    y += 10
  } else {
    events.forEach((event, index) => {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8.5)
      const titleLines = splitParagraph(doc, event.title || titleCase(event.type || event.event_type) || 'Invoice Activity', contentW - 16)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7.5)
      const descriptionLines = splitParagraph(doc, eventDescription(event), contentW - 16)
      const metaText = `${formatTimestamp(event.timestamp || event.created_at)} · ${event.actor || 'System'}`
      const metaLines = splitParagraph(doc, metaText, contentW - 16)
      const blockHeight = Math.max(18, (titleLines.length * 4) + (descriptionLines.length * 3.5) + (metaLines.length * 3.5) + 7)
      ensureSpace(blockHeight)

      const markerX = contentX + 3
      const textX = contentX + 10
      const markerY = y + 2
      if (index < events.length - 1) {
        doc.setDrawColor(...colors.line)
        doc.setLineWidth(0.35)
        doc.line(markerX, markerY + 2, markerX, y + blockHeight)
      }
      doc.setFillColor(...colors.page)
      doc.setDrawColor(...colors.blue)
      doc.setLineWidth(0.7)
      doc.circle(markerX, markerY, 1.5, 'FD')

      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8.5)
      doc.setTextColor(...colors.text)
      doc.text(titleLines, textX, y + 3)
      let textY = y + 3 + (titleLines.length * 4)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7.5)
      doc.setTextColor(...colors.text)
      doc.text(descriptionLines, textX, textY)
      textY += descriptionLines.length * 3.5
      doc.setFontSize(7)
      doc.setTextColor(...colors.muted)
      doc.text(metaLines, textX, textY + 1)
      y += blockHeight
    })
  }

  const drawBox = (title, summaryText, rows, emptyText) => {
    const rowData = rows.length ? rows : [emptyText]
    const headingHeight = 15
    const rowHeights = rowData.map((row) => {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7)
      return Math.max(7, splitParagraph(doc, row, contentW - 10).length * 3.5 + 3)
    })
    const fullHeight = headingHeight + rowHeights.reduce((sum, height) => sum + height, 0) + 3
    if (fullHeight <= contentBottom - 18) ensureSpace(fullHeight + 4)
    else ensureSpace(headingHeight + rowHeights[0] + 4)

    let boxStart = y
    let boxHeight = headingHeight
    const drawBoxHeading = (continued = false) => {
      boxStart = y
      boxHeight = headingHeight
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(9)
      doc.setTextColor(...colors.muted)
      doc.text(`${title}${continued ? ' (continued)' : ''}`, contentX + 4, y + 6)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7)
      doc.text(splitParagraph(doc, summaryText, contentW - 8).slice(0, 2), contentX + 4, y + 11)
      y += headingHeight
    }
    const finishBox = () => {
      doc.setDrawColor(...colors.line)
      doc.setLineWidth(0.3)
      doc.roundedRect(contentX, boxStart, contentW, boxHeight, 2, 2, 'S')
      y = boxStart + boxHeight + 4
    }

    drawBoxHeading()
    rowData.forEach((row, index) => {
      const rowHeight = rowHeights[index]
      if (y + rowHeight + 2 > contentBottom) {
        finishBox()
        addPage()
        drawBoxHeading(true)
      }
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7)
      doc.setTextColor(...colors.text)
      doc.text(splitParagraph(doc, row, contentW - 10), contentX + 5, y + 4)
      y += rowHeight
      boxHeight = y - boxStart + 2
    })
    finishBox()
  }

  const reminderRows = reminderHistory.map((reminder) => {
    const timestamp = reminder.sent_at || reminder.attempted_at || reminder.created_at
    const detail = reminder.error_message || reminder.reason
    return `${formatTimestamp(timestamp)} · ${reminderLabel(reminder)}${detail ? ` · ${detail}` : ''}`
  })
  drawBox('Reminder History & Rules', ruleSummary(activity), reminderRows, 'No reminders are planned or recorded for this invoice.')

  const emailHistory = reminderHistory.filter((reminder) => ['sent', 'failed'].includes(String(reminder.status).toLowerCase()))
  const emailRows = emailHistory.map((reminder) => {
    const timestamp = reminder.sent_at || reminder.attempted_at || reminder.created_at
    return `${formatTimestamp(timestamp)} · ${reminder.recipient || 'Recipient unavailable'} · ${titleCase(reminder.status)}`
  })
  const deliverySummary = activity.email_delivery?.connected
    ? `Delivery status: ${activity.email_delivery.status || 'Available'}`
    : 'Sent means accepted by the mail server. Delivered and bounced status requires a connected email provider.'
  drawBox('Email Delivery', deliverySummary, emailRows, 'No email delivery records are available for this invoice.')

  ensureSpace(12)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.setTextColor(...colors.muted)
  const footnote = splitParagraph(doc, 'New interactions are logged when confirmed. Existing records show only confirmed dates or payments; unavailable timestamps are clearly marked.', contentW)
  doc.text(footnote, contentX, y)

  const pageCount = doc.getNumberOfPages()
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page)
    doc.setDrawColor(...colors.border)
    doc.setLineWidth(0.2)
    doc.line(contentX, pageHeight - 15, pageWidth - contentX, pageHeight - 15)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(...colors.muted)
    doc.text(`Page ${page} of ${pageCount}`, pageWidth - contentX, pageHeight - 9, { align: 'right' })
  }

  const invoiceNumber = safeFilenamePart(invoice.invoice_number || `invoice-${invoice.id || ''}`)
  doc.save(`invoice-activity-${invoiceNumber}-${localIsoDate()}.pdf`)
  return doc
}
