import { drawRoundedPanel, loadJsPdf, splitParagraph } from './invoicePdf'

const colors = {
  text: [15, 23, 42],
  muted: [100, 116, 139],
  divider: [71, 85, 105],
  border: [203, 213, 225],
  blue: [56, 139, 202],
  teal: [13, 148, 136],
  amber: [180, 102, 27],
  white: [255, 255, 255],
}

function safeFilenamePart(value) {
  return String(value || 'client')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'client'
}

function drawPageBackground(doc) {
  const width = doc.internal.pageSize.getWidth()
  const height = doc.internal.pageSize.getHeight()
  doc.setFillColor(...colors.white)
  doc.rect(0, 0, width, height, 'F')
}

export async function generateClientLedgerPdf({
  clientName,
  filterSummary,
  summaryCards,
  invoices,
  footnote,
}) {
  const jsPDF = await loadJsPdf()
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const contentX = 14
  const contentW = pageWidth - 28
  const tableBottom = pageHeight - 20
  const headers = ['Invoice', 'Date', 'Case', 'Total', 'Paid', 'Balance', 'Status']
  const widths = [25, 22, 28, 28, 27, 30, 22]
  const numberColumns = [3, 4, 5]
  let y = 16

  drawPageBackground(doc)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.setTextColor(...colors.text)
  doc.text('Client Ledger', contentX, y)
  y += 7

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...colors.muted)
  doc.text(`Legal World · ${clientName}`, contentX, y)
  y += 7
  doc.setFontSize(8)
  doc.text(splitParagraph(doc, filterSummary, contentW), contentX, y)
  y += 8

  const cardGap = 4
  const cardWidth = (contentW - cardGap * 2) / 3
  const cardBorders = [colors.blue, colors.teal, colors.amber]
  summaryCards.forEach(({ label, value }, index) => {
    const x = contentX + index * (cardWidth + cardGap)
    drawRoundedPanel(doc, x, y, cardWidth, 24, colors.white, cardBorders[index], 2.5)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.setTextColor(...colors.muted)
    doc.text(label, x + 4, y + 7)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.setTextColor(...colors.text)
    doc.text(splitParagraph(doc, value, cardWidth - 8).slice(0, 2), x + 4, y + 16)
  })
  y += 32

  const drawTableHeader = () => {
    let x = contentX
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.setTextColor(...colors.muted)
    headers.forEach((header, index) => {
      const alignRight = numberColumns.includes(index)
      doc.text(header, alignRight ? x + widths[index] - 2 : x + 2, y + 4, alignRight ? { align: 'right' } : undefined)
      x += widths[index]
    })
    doc.setDrawColor(...colors.divider)
    doc.setLineWidth(0.35)
    doc.line(contentX, y + 7, contentX + contentW, y + 7)
    y += 10
  }

  const addTablePage = () => {
    doc.addPage()
    drawPageBackground(doc)
    y = 15
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(...colors.text)
    doc.text(`Client Ledger · ${clientName}`, contentX, y)
    y += 7
    drawTableHeader()
  }

  drawTableHeader()
  if (!invoices.length) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...colors.muted)
    doc.text('No issued invoices match the selected filters.', contentX + 2, y + 5)
    y += 12
  } else {
    invoices.forEach((invoice) => {
      const row = [
        invoice.invoiceNumber,
        invoice.date,
        invoice.caseName,
        invoice.total,
        invoice.paid,
        invoice.balance,
        invoice.status,
      ]
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(6.5)
      const cells = row.map((value, index) => splitParagraph(doc, value || '—', widths[index] - 4))
      const lineCount = Math.max(1, ...cells.map((lines) => lines.length))
      const rowHeight = Math.max(9, lineCount * 3.3 + 4)
      if (y + rowHeight > tableBottom) addTablePage()

      let x = contentX
      doc.setTextColor(...colors.text)
      cells.forEach((lines, index) => {
        const alignRight = numberColumns.includes(index)
        lines.forEach((line, lineIndex) => {
          doc.text(line, alignRight ? x + widths[index] - 2 : x + 2, y + 4 + lineIndex * 3.3, alignRight ? { align: 'right' } : undefined)
        })
        x += widths[index]
      })
      doc.setDrawColor(...colors.border)
      doc.setLineWidth(0.18)
      doc.line(contentX, y + rowHeight, contentX + contentW, y + rowHeight)
      y += rowHeight
    })
  }

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  const footnoteLines = splitParagraph(doc, footnote, contentW)
  const footnoteHeight = footnoteLines.length * 3.6 + 5
  if (y + footnoteHeight > tableBottom) {
    doc.addPage()
    drawPageBackground(doc)
    y = 16
  } else {
    y += 5
  }
  doc.setTextColor(...colors.muted)
  doc.text(footnoteLines, contentX, y)

  doc.save(`client-ledger-${safeFilenamePart(clientName)}.pdf`)
}
