import { drawRoundedPanel, loadJsPdf, splitParagraph } from './invoicePdf'

const INTRO = 'Live calculations from issued invoices and recorded payments. Archived issued invoices are included; drafts are excluded.'
const FOOTER_NOTE = 'For reporting, invoice filters use invoice dates; Revenue uses payment dates. Archived issued invoices are included.'

const colors = {
  page: [255, 255, 255],
  card: [255, 255, 255],
  border: [226, 232, 240],
  divider: [71, 85, 105],
  text: [15, 23, 42],
  muted: [100, 116, 139],
  dim: [71, 85, 105],
}

function formatMoney(value, currency = 'PKR') {
  const amount = Number(value || 0)
  return `${currency || 'PKR'} ${new Intl.NumberFormat('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0)}`
}

function formatDate(value) {
  if (!value) return 'All dates'
  const parsed = new Date(`${value}T12:00:00`)
  if (Number.isNaN(parsed.getTime())) return String(value)
  return new Intl.DateTimeFormat('en-PK', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed)
}

function balance(invoice) {
  return Math.max(0, Number(invoice.balance_amount ?? Number(invoice.total_amount || 0) - Number(invoice.paid_amount || 0)))
}

function daysSince(value, asOf) {
  return Math.floor((new Date(`${asOf}T12:00:00`) - new Date(`${value}T12:00:00`)) / 86400000)
}

function localIsoDate() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function reportTable(report, activeTab) {
  const invoices = Array.isArray(report.invoices) ? report.invoices : []
  if (activeTab === 'overview') {
    return {
      heading: 'Invoice Overview',
      headers: ['Invoice', 'Client', 'Case', 'Total', 'Received', 'Balance', 'Status'],
      widths: [20, 31, 31, 28, 28, 28, 16],
      numericColumns: [3, 4, 5],
      rows: invoices.map((invoice) => [
        invoice.invoice_number,
        invoice.client_display_name || invoice.client_name,
        invoice.case_reference || '—',
        formatMoney(invoice.total_amount, invoice.currency),
        formatMoney(invoice.paid_amount, invoice.currency),
        formatMoney(balance(invoice), invoice.currency),
        invoice.status,
      ]),
    }
  }

  if (activeTab === 'revenue') {
    return {
      heading: 'Revenue',
      headers: ['Payment Date', 'Invoice', 'Client', 'Case', 'Payment Method', 'Amount'],
      widths: [25, 25, 31, 31, 32, 38],
      numericColumns: [5],
      rows: (report.revenue_payments || []).map((payment) => [
        formatDate(payment.payment_date),
        payment.invoice_number,
        payment.client_name,
        payment.case_reference || '—',
        payment.payment_method || '—',
        formatMoney(payment.amount, payment.currency),
      ]),
      truncated: report.revenue_payments_truncated === true,
    }
  }

  if (activeTab === 'outstanding') {
    const asOf = report.aging?.as_of || localIsoDate()
    return {
      heading: 'Outstanding & Aging',
      headers: ['Invoice', 'Client', 'Case', 'Due Date', 'Days Overdue', 'Balance'],
      widths: [24, 34, 34, 27, 25, 38],
      numericColumns: [4, 5],
      rows: invoices
        .filter((invoice) => balance(invoice) > 0)
        .sort((left, right) => String(left.due_date).localeCompare(String(right.due_date)))
        .map((invoice) => [
          invoice.invoice_number,
          invoice.client_display_name || invoice.client_name,
          invoice.case_reference || '—',
          formatDate(invoice.due_date),
          String(Math.max(0, daysSince(invoice.due_date, asOf))),
          formatMoney(balance(invoice), invoice.currency),
        ]),
    }
  }

  if (activeTab === 'client') {
    return {
      heading: 'Client-wise',
      headers: ['Client', 'Invoices', 'Total Billed', 'Total Received', 'Outstanding'],
      widths: [50, 20, 37, 37, 38],
      numericColumns: [1, 2, 3, 4],
      rows: (report.client_wise || []).map((row) => [
        row.client_display_name || row.client_name,
        String(row.invoice_count || 0),
        formatMoney(row.total_billed, row.currency),
        formatMoney(row.total_received, row.currency),
        formatMoney(row.outstanding, row.currency),
      ]),
    }
  }

  return {
    heading: 'Case-wise',
    headers: ['Case', 'Invoices', 'Total Billed', 'Total Received', 'Outstanding'],
    widths: [50, 20, 37, 37, 38],
    numericColumns: [1, 2, 3, 4],
    rows: (report.case_wise || []).map((row) => [
      row.case_reference || 'Not linked',
      String(row.invoice_count || 0),
      formatMoney(row.total_billed, row.currency),
      formatMoney(row.total_received, row.currency),
      formatMoney(row.outstanding, row.currency),
    ]),
  }
}

export async function generateBillingReportPdf(report, options = {}) {
  const jsPDF = await loadJsPdf()
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const contentX = 14
  const contentW = pageWidth - 28
  const tableBottom = pageHeight - 22
  const activeTab = options.activeTab || 'overview'
  const filters = options.filters || {}
  const table = reportTable(report, activeTab)
  let y = 16

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...colors.muted)
  const introLines = splitParagraph(doc, INTRO, contentW)
  doc.text(introLines, contentX, y)
  y += introLines.length * 4 + 3

  const periodText = `Report period: ${formatDate(filters.from)} — ${formatDate(filters.to)} · ${filters.client || 'All Clients'} · ${filters.caseName || 'All Cases'}`
  const periodLines = splitParagraph(doc, periodText, contentW)
  doc.text(periodLines, contentX, y)
  y += periodLines.length * 4 + 7

  const overview = report.overview || {}
  const summaryCurrency = report.currency || 'PKR'
  const cardGap = 4
  const cardW = (contentW - (cardGap * 2)) / 3
  const cards = [
    ['Total Billed', formatMoney(overview.total_billed, summaryCurrency), 'Invoice dates in range'],
    ['Collected', formatMoney(overview.total_collected, summaryCurrency), 'Payments received in range'],
    ['Outstanding', formatMoney(overview.total_outstanding, summaryCurrency), 'Current balance of matching invoices'],
  ]
  cards.forEach(([label, value, caption], index) => {
    const x = contentX + (index * (cardW + cardGap))
    drawRoundedPanel(doc, x, y, cardW, 27, colors.card, colors.border, 2)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.setTextColor(...colors.muted)
    doc.text(label, x + 4, y + 6)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.setTextColor(...colors.text)
    doc.text(splitParagraph(doc, value, cardW - 8).slice(0, 2), x + 4, y + 14)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(6.5)
    doc.setTextColor(...colors.muted)
    doc.text(caption, x + 4, y + 23)
  })
  y += 36

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.setTextColor(...colors.text)
  doc.text(table.heading, contentX, y)
  y += 7

  const drawHeader = () => {
    let x = contentX
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7)
    doc.setTextColor(...colors.text)
    table.headers.forEach((header, index) => {
      const alignRight = table.numericColumns.includes(index)
      doc.text(header, alignRight ? x + table.widths[index] - 2 : x + 2, y + 4, alignRight ? { align: 'right' } : undefined)
      x += table.widths[index]
    })
    doc.setDrawColor(...colors.divider)
    doc.setLineWidth(0.45)
    doc.line(contentX, y + 7, contentX + contentW, y + 7)
    y += 10
  }

  const addTablePage = () => {
    doc.addPage()
    y = 15
    drawHeader()
  }

  drawHeader()

  if (!table.rows.length) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...colors.dim)
    doc.text('No data for the selected filters', contentX + 2, y + 5)
    doc.setDrawColor(...colors.divider)
    doc.setLineWidth(0.2)
    doc.line(contentX, y + 9, contentX + contentW, y + 9)
    y += 14
  } else {
    table.rows.forEach((row) => {
      const cells = row.map((value, index) => splitParagraph(doc, value ?? '', table.widths[index] - 4))
      const lineCount = Math.max(1, ...cells.map((lines) => lines.length))
      const rowHeight = Math.max(9, (lineCount * 3.5) + 4)
      if (y + rowHeight > tableBottom) addTablePage()

      let x = contentX
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7)
      doc.setTextColor(...colors.text)
      cells.forEach((lines, index) => {
        const alignRight = table.numericColumns.includes(index)
        lines.forEach((line, lineIndex) => {
          doc.text(line, alignRight ? x + table.widths[index] - 2 : x + 2, y + 4 + (lineIndex * 3.5), alignRight ? { align: 'right' } : undefined)
        })
        x += table.widths[index]
      })
      doc.setDrawColor(...colors.divider)
      doc.setLineWidth(0.18)
      doc.line(contentX, y + rowHeight, contentX + contentW, y + rowHeight)
      y += rowHeight
    })
  }

  const notes = [
    ...(table.truncated ? ['Showing the first 5,000 payments. Narrow the filters to see the rest.'] : []),
    FOOTER_NOTE,
  ]
  notes.forEach((note) => {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    const lines = splitParagraph(doc, note, contentW)
    const noteHeight = (lines.length * 3.5) + 4
    if (y + noteHeight > tableBottom) {
      doc.addPage()
      y = 15
    }
    doc.setTextColor(...colors.muted)
    doc.text(lines, contentX, y + 4)
    y += noteHeight
  })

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

  const filename = `billing-report-${activeTab}-${localIsoDate()}.pdf`
  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`)
  return doc
}
