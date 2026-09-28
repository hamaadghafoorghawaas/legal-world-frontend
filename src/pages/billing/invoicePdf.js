import { getCurrentWorkspace } from '../../data/workspaceAccess'

let jspdfLoader = null

function loadJsPdf() {
  if (typeof window !== 'undefined' && window.jspdf?.jsPDF) {
    return Promise.resolve(window.jspdf.jsPDF)
  }

  if (jspdfLoader) return jspdfLoader

  jspdfLoader = new Promise((resolve, reject) => {
    if (typeof document === 'undefined') {
      reject(new Error('PDF generation is only available in the browser.'))
      return
    }

    const existingScript = document.querySelector('script[data-jspdf-loader="true"]')
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(window.jspdf?.jsPDF))
      existingScript.addEventListener('error', () => reject(new Error('Unable to load PDF generator.')))
      return
    }

    const script = document.createElement('script')
    script.src = 'https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js'
    script.async = true
    script.dataset.jspdfLoader = 'true'
    script.onload = () => {
      if (window.jspdf?.jsPDF) {
        resolve(window.jspdf.jsPDF)
      } else {
        reject(new Error('PDF generator loaded incorrectly.'))
      }
    }
    script.onerror = () => reject(new Error('Unable to load PDF generator.'))
    document.head.appendChild(script)
  })

  return jspdfLoader
}

function formatMoney(value, currency = 'PKR') {
  const amount = Number(value || 0)
  if (Number.isNaN(amount)) return `${currency} 0.00`
  return `${currency} ${new Intl.NumberFormat('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)}`
}

function formatDate(value) {
  if (!value) return '--'
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return String(value)
  return parsed.toLocaleDateString('en-PK', { day: '2-digit', month: 'short', year: 'numeric' })
}

function normalizeInvoicePayload(payload = {}) {
  const downloadPayload = payload.download_payload || {}
  const settings = payload.invoice_settings || downloadPayload.invoice_settings || {}
  return {
    invoiceNumber: downloadPayload.invoice_number || payload.invoice_number || `Invoice-${payload.id || ''}`,
    settings,
    clientName: downloadPayload.client_name || payload.client_name || 'Client',
    caseReference: downloadPayload.case_reference || payload.case_reference || '',
    invoiceDate: downloadPayload.invoice_date || payload.invoice_date || '',
    dueDate: downloadPayload.due_date || payload.due_date || '',
    currency: downloadPayload.currency || payload.currency || settings.currency || 'PKR',
    subtotal: downloadPayload.subtotal || payload.subtotal || 0,
    discountAmount: downloadPayload.discount_amount || payload.discount_amount || 0,
    taxRate: downloadPayload.tax_rate ?? payload.tax_rate ?? settings.default_tax ?? 0,
    taxAmount: downloadPayload.tax_amount || payload.tax_amount || 0,
    totalAmount: downloadPayload.total_amount || payload.total_amount || 0,
    paidAmount: downloadPayload.paid_amount || payload.paid_amount || 0,
    balanceAmount: downloadPayload.balance_amount || payload.balance_amount || 0,
    status: downloadPayload.status || payload.status || 'Draft',
    notes: downloadPayload.notes || payload.notes || '',
    terms: downloadPayload.terms || payload.terms || '',
    items: Array.isArray(downloadPayload.items) ? downloadPayload.items : Array.isArray(payload.items) ? payload.items : [],
  }
}

function splitParagraph(doc, text, width) {
  if (!text) return []
  return doc.splitTextToSize(String(text), width).filter(Boolean)
}

function drawRoundedPanel(doc, x, y, w, h, fillColor, borderColor, radius = 6) {
  doc.setFillColor(...fillColor)
  doc.setDrawColor(...borderColor)
  doc.setLineWidth(0.2)
  doc.roundedRect(x, y, w, h, radius, radius, 'FD')
}

function drawPill(doc, x, y, text, tone = 'success') {
  const config = tone === 'paid'
    ? { fill: [14, 60, 44], border: [22, 163, 74], text: [110, 231, 183] }
    : tone === 'overdue'
      ? { fill: [69, 26, 24], border: [239, 68, 68], text: [252, 165, 165] }
      : { fill: [30, 41, 59], border: [129, 140, 248], text: [167, 139, 250] }

  doc.setFillColor(...config.fill)
  doc.setDrawColor(...config.border)
  doc.roundedRect(x, y, 28, 10, 5, 5, 'FD')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.setTextColor(...config.text)
  doc.text(text, x + 14, y + 6.5, { align: 'center' })
}

function statusTone(status) {
  const normalized = String(status || '').toLowerCase()
  if (normalized === 'paid') return 'paid'
  if (normalized === 'overdue') return 'overdue'
  return 'default'
}

async function loadImageData(url, imageName, workspaceId) {
  if (!url || typeof fetch !== 'function') return null
  try {
    console.info(`[Invoice PDF] Loading ${imageName} for workspace ${workspaceId}: ${url}`)
    const response = await fetch(url)
    const contentType = (response.headers.get('content-type') || '').toLowerCase()
    if (!response.ok || !contentType.startsWith('image/')) {
      console.error(`[Invoice PDF] Unable to load ${imageName} for workspace ${workspaceId}: HTTP ${response.status}, content-type ${contentType || 'unknown'}`)
      return null
    }
    const blob = await response.blob()
    console.info(`[Invoice PDF] Loaded ${imageName} for workspace ${workspaceId}: ${blob.size} bytes, ${contentType}`)
    const sourceData = await new Promise((resolve) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = () => resolve(null)
      reader.readAsDataURL(blob)
    })
    if (!sourceData) {
      console.error(`[Invoice PDF] Unable to read ${imageName} for workspace ${workspaceId}: empty image data`)
      return null
    }

    // Downsample large uploads before passing them to jsPDF's image decoder.
    const resizedData = await new Promise((resolve) => {
      const image = new Image()
      image.onload = () => {
        const maxDimension = 1200
        const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight))
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/png'))
      }
      image.onerror = () => resolve(null)
      image.src = sourceData
    })
    if (!resizedData) {
      console.error(`[Invoice PDF] Unable to decode ${imageName} for workspace ${workspaceId}`)
      return null
    }
    console.info(`[Invoice PDF] Prepared ${imageName} for workspace ${workspaceId} for PDF rendering`)
    return { data: resizedData, format: 'PNG' }
  } catch (error) {
    console.error(`[Invoice PDF] Failed to fetch/read ${imageName} for workspace ${workspaceId}:`, error)
    return null
  }
}

function addImageSafely(doc, image, imageName, workspaceId, ...args) {
  if (!image) return false
  try {
    doc.addImage(image.data, image.format, ...args)
    return true
  } catch (error) {
    console.error(`[Invoice PDF] Failed to render ${imageName} for workspace ${workspaceId}:`, error)
    return false
  }
}

export async function generateInvoicePdf(invoiceResponse, filename = 'invoice.pdf') {
  const jsPDF = await loadJsPdf()
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const workspace = getCurrentWorkspace()
  const invoice = normalizeInvoicePayload(invoiceResponse)
  const workspaceId = workspace.workspaceId || workspace.tenantId || 'unknown'
  const logoData = await loadImageData(invoice.settings.chamber_logo, 'law firm logo', workspaceId)
  let signatureData = invoice.settings.auto_apply_signature ? await loadImageData(invoice.settings.e_signature, 'e-signature', workspaceId) : null
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const outerX = 1
  const outerY = 1
  const outerW = pageWidth - 2
  const outerH = pageHeight - 2
  const contentX = 11
  const contentW = pageWidth - 22
  let y = 12

  const colors = {
    page: [255, 255, 255],
    card: [255, 255, 255],
    cardSoft: [248, 250, 252],
    border: [226, 232, 240],
    divider: [203, 213, 225],
    text: [15, 23, 42],
    muted: [100, 116, 139],
    dim: [71, 85, 105],
    accent: [137, 128, 255],
    warning: [251, 191, 36],
    success: [16, 185, 129],
  }

  drawRoundedPanel(doc, outerX, outerY, outerW, outerH, colors.card, colors.border, 6)

  const firmName = invoice.settings.law_firm_name || workspace.workspaceName || 'Legalworld Lawfirm'
  const logoRendered = addImageSafely(doc, logoData, 'law firm logo', workspaceId, contentX, y - 8, 22, 16)
  const firmX = logoRendered ? contentX + 27 : contentX
  doc.setFont('times', 'bold')
  doc.setFontSize(16)
  doc.setTextColor(...colors.text)
  doc.text(firmName, firmX, y)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...colors.muted)
  const firmContact = [invoice.settings.law_firm_email, invoice.settings.law_firm_phone, invoice.settings.law_firm_address].filter(Boolean).join(' · ')
  doc.text(firmContact || 'Generated from Legal World', firmX, y + 7)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.setTextColor(...colors.muted)
  doc.text('INVOICE NO.', pageWidth - 30, y, { align: 'right' })

  doc.setFont('courier', 'bold')
  doc.setFontSize(14)
  doc.setTextColor(...colors.accent)
  doc.text(invoice.invoiceNumber, pageWidth - 12, y + 8, { align: 'right' })

  drawPill(doc, pageWidth - 31, y + 12, invoice.status, statusTone(invoice.status))

  y += 24
  doc.setDrawColor(...colors.border)
  doc.line(outerX + 8, y + 3, pageWidth - 9, y + 3)
  y += 14

  const topCols = [
    { label: 'BILLED TO', value: invoice.clientName, x: contentX, width: 56 },
    { label: 'ISSUE DATE', value: formatDate(invoice.invoiceDate), x: contentX + 64, width: 48 },
    { label: 'DUE DATE', value: formatDate(invoice.dueDate), x: contentX + 128, width: 48 },
  ]

  topCols.forEach(({ label, value, x, width }) => {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(...colors.muted)
    doc.text(label, x, y)
    doc.setFont('courier', 'bold')
    doc.setFontSize(12)
    doc.setTextColor(...colors.text)
    const lines = splitParagraph(doc, value || '--', width)
    lines.forEach((line, index) => {
      doc.text(line, x, y + 9 + (index * 5))
    })
  })

  y += 20
  doc.setDrawColor(...colors.divider)
  doc.setLineDashPattern([1, 1.5], 0)
  doc.line(contentX, y, pageWidth - contentX, y)
  doc.setLineDashPattern([], 0)
  y += 12

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.setTextColor(...colors.muted)
  doc.text('DESCRIPTION', contentX, y)
  doc.text('QTY', contentX + 70, y)
  doc.text('UNIT PRICE', contentX + 112, y)
  doc.text('AMOUNT', pageWidth - 13, y, { align: 'right' })
  y += 10

  doc.setFontSize(11)
  invoice.items.forEach((item, index) => {
    const rowTop = y - 4
    const descriptionLines = splitParagraph(doc, item.description || `Item ${index + 1}`, 64)
    const rowHeight = Math.max(12, descriptionLines.length * 5 + 3)

    descriptionLines.forEach((line, lineIndex) => {
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(...colors.text)
      doc.text(line, contentX, y + (lineIndex * 5))
    })

    doc.setFont('courier', 'normal')
    doc.setTextColor(...colors.dim)
    doc.text(String(item.quantity || 0), contentX + 76, y)
    doc.text(formatMoney(item.unit_price, invoice.currency), contentX + 112, y)

    doc.setFont('courier', 'bold')
    doc.setTextColor(...colors.text)
    doc.text(formatMoney(item.line_total, invoice.currency), pageWidth - 13, y, { align: 'right' })

    doc.setDrawColor(...colors.border)
    doc.line(contentX, rowTop + rowHeight, pageWidth - contentX, rowTop + rowHeight)
    y += rowHeight
  })

  if (!invoice.items.length) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(11)
    doc.setTextColor(...colors.dim)
    doc.text('No line items available.', contentX, y)
    y += 14
  }

  y += 8
  const totalsLabelX = contentX + 92
  const totalsValueX = pageWidth - 13
  const totalRows = [
    ['Subtotal', formatMoney(invoice.subtotal, invoice.currency), colors.text],
    ['Discount', `- ${formatMoney(invoice.discountAmount, invoice.currency)}`, colors.warning],
    [`Tax (${Number(invoice.taxRate || 0)}%)`, formatMoney(invoice.taxAmount, invoice.currency), colors.text],
  ]

  totalRows.forEach(([label, value, tone]) => {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(12)
    doc.setTextColor(...colors.dim)
    doc.text(label, totalsLabelX, y)
    doc.setFont('courier', 'bold')
    doc.setTextColor(...tone)
    doc.text(value, totalsValueX, y, { align: 'right' })
    y += 10
  })

  doc.setDrawColor(...colors.divider)
  doc.line(totalsLabelX, y - 4, totalsValueX, y - 4)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.setTextColor(...colors.text)
  doc.text('Total', totalsLabelX, y + 2)
  doc.setFont('courier', 'bold')
  doc.setTextColor(...colors.accent)
  doc.text(formatMoney(invoice.totalAmount, invoice.currency), totalsValueX, y + 2, { align: 'right' })
  y += 14

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(12)
  doc.setTextColor(...colors.dim)
  doc.text('Paid', totalsLabelX, y)
  doc.setFont('courier', 'bold')
  doc.setTextColor(...colors.text)
  doc.text(formatMoney(invoice.paidAmount, invoice.currency), totalsValueX, y, { align: 'right' })
  y += 10

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(12)
  doc.setTextColor(...colors.dim)
  doc.text('Balance Due', totalsLabelX, y)
  doc.setFont('courier', 'bold')
  doc.setTextColor(...colors.success)
  doc.text(formatMoney(invoice.balanceAmount, invoice.currency), totalsValueX, y, { align: 'right' })
  y += 12

  doc.setLineDashPattern([1, 1.8], 0)
  doc.setDrawColor(...colors.divider)
  doc.line(outerX + 8, y, pageWidth - 9, y)
  doc.setLineDashPattern([], 0)
  doc.setFillColor(...colors.card)
  doc.circle(outerX + 10, y, 2, 'F')
  doc.circle(pageWidth - 10, y, 2, 'F')
  y += 10

  const notesBoxY = y
  const boxGap = 8
  const boxWidth = (contentW - boxGap) / 2
  const boxHeight = 32

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.setTextColor(...colors.muted)
  doc.text('NOTES', contentX, notesBoxY)
  doc.text('TERMS', contentX + boxWidth + boxGap, notesBoxY)

  drawRoundedPanel(doc, contentX, notesBoxY + 4, boxWidth, boxHeight, colors.cardSoft, colors.border, 4)
  drawRoundedPanel(doc, contentX + boxWidth + boxGap, notesBoxY + 4, boxWidth, boxHeight, colors.cardSoft, colors.border, 4)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(...colors.dim)
  const noteLines = splitParagraph(doc, invoice.notes || 'No notes provided.', boxWidth - 8)
  noteLines.slice(0, 5).forEach((line, index) => {
    doc.text(line, contentX + 4, notesBoxY + 12 + (index * 5))
  })

  const bankLines = [
    invoice.settings.bank_name && `Bank Name: ${invoice.settings.bank_name}`,
    invoice.settings.account_holder_name && `Account Holder: ${invoice.settings.account_holder_name}`,
    invoice.settings.iban_number && `IBAN: ${invoice.settings.iban_number}`,
    invoice.settings.account_number && `Account Number: ${invoice.settings.account_number}`,
    invoice.settings.payment_note,
    invoice.settings.invoice_access && `Invoice Access: ${invoice.settings.invoice_access}`,
    invoice.terms,
  ].filter(Boolean).join('\n')
  const termsLines = splitParagraph(doc, bankLines || 'No payment terms provided.', boxWidth - 8)
  termsLines.slice(0, 5).forEach((line, index) => {
    const isLead = line.includes(':')
    doc.setFont('helvetica', isLead ? 'bold' : 'normal')
    doc.text(line, contentX + boxWidth + boxGap + 4, notesBoxY + 12 + (index * 5))
  })
  if (signatureData) {
    const signatureBlockY = notesBoxY + 4 + boxHeight + 10
    const signatureX = pageWidth - contentX - 42
    const signatureRendered = addImageSafely(doc, signatureData, 'e-signature', workspaceId, signatureX, signatureBlockY, 42, 22)
    if (signatureRendered) {
      doc.setDrawColor(...colors.divider)
      doc.setLineWidth(0.35)
      doc.line(signatureX, signatureBlockY + 25, signatureX + 42, signatureBlockY + 25)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8)
      doc.setTextColor(...colors.muted)
      doc.text('AUTHORIZED SIGNATURE', signatureX + 21, signatureBlockY + 31, { align: 'center' })
    }
  }

  doc.setFillColor(...colors.cardSoft)
  doc.rect(outerX, pageHeight - 16, outerW, 15, 'F')
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(...colors.muted)
  doc.text(`${firmName} · Generated from Legal World`, contentX, pageHeight - 7)
  doc.setFont('courier', 'normal')
  doc.text(`Downloaded on ${formatDate(new Date().toISOString())}`, pageWidth - 12, pageHeight - 7, { align: 'right' })

  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`)
}
