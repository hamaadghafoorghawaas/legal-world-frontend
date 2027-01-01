import { baseUrl, baseUrlNoApi, getAuthHeaders, resolveFileUrl } from '../../@utils/constants'
import { formatDate as formatPreferredDate } from '../../utils/datePreferences'
import { formatMoney } from '../../utils/money'
import { addUrduSupport } from '../../utils/pdfUrdu'
import { readTerms } from './invoiceTerms'

let jspdfLoader = null

export function loadJsPdf() {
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

function formatDate(value) {
  return formatPreferredDate(value, '--')
}

function getCurrentUserFullName() {
  if (typeof window === 'undefined') return ''
  try {
    const userData = JSON.parse(window.localStorage.getItem('user_data') || '{}')
    return String(userData?.user?.full_name || userData?.full_name || '').trim()
  } catch {
    return ''
  }
}

function normalizeInvoicePayload(payload = {}) {
  const downloadPayload = payload.download_payload || {}
  const rawSettings = payload.invoice_settings || downloadPayload.invoice_settings || {}
  const settings = {
    ...rawSettings,
    law_firm_name: rawSettings.law_firm_name || rawSettings.chamber_name || '',
    law_firm_email: rawSettings.law_firm_email || rawSettings.chamber_email || '',
    law_firm_phone: rawSettings.law_firm_phone || rawSettings.chamber_phone || '',
    law_firm_address: rawSettings.law_firm_address || rawSettings.chamber_address || '',
  }
  return {
    invoiceNumber: downloadPayload.invoice_number || payload.invoice_number || `Invoice-${payload.id || ''}`,
    issuerName: payload.issued_by_name || payload.created_by_name || downloadPayload.created_by_name || '',
    settings,
    bankAccount: payload.bank_account || downloadPayload.bank_account || null,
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

export function splitParagraph(doc, text, width) {
  if (!text) return []
  return doc.splitTextToSize(String(text), width).filter(Boolean)
}

export function drawRoundedPanel(doc, x, y, w, h, fillColor, borderColor, radius = 6) {
  doc.setFillColor(...fillColor)
  doc.setDrawColor(...borderColor)
  doc.setLineWidth(0.2)
  doc.roundedRect(x, y, w, h, radius, radius, 'FD')
}

function isApiMediaUrl(url) {
  try {
    return new URL(url).origin === new URL(baseUrlNoApi).origin
  } catch {
    return false
  }
}

async function loadImageData(url, imageName, workspaceId, invoiceAssetType, publicAssetUrl = '', omitAuth = false) {
  if (!url || typeof fetch !== 'function') return null
  try {
    // Authenticated downloads use the protected asset proxy. Public invoice links
    // use the storage URL returned by the public API and never attach credentials;
    // cross-origin storage must allow this frontend origin so jsPDF can read it.
    const imageUrl = publicAssetUrl || (invoiceAssetType
      ? `${baseUrl}/billing-invoice/invoice-assets/${invoiceAssetType}/`
      : resolveFileUrl(url))
    // Media URLs can be relative when the API is deployed without BACKEND_BASE_URL.
    // Resolve them against the API host, but only send app credentials to that API.
    // Object-storage URLs (such as DigitalOcean Spaces) are cross-origin and must not
    // receive the JWT: that would trigger an Authorization-header CORS preflight.
    console.info(`[Invoice PDF] Loading ${imageName} for workspace ${workspaceId}: ${imageUrl}`)
    const response = await fetch(imageUrl, !omitAuth && !publicAssetUrl && (invoiceAssetType || isApiMediaUrl(imageUrl))
      ? { headers: getAuthHeaders('') }
      : { credentials: 'omit', referrerPolicy: 'no-referrer' })
    const contentType = (response.headers.get('content-type') || '').toLowerCase()
    if (!response.ok) {
      console.error(`[Invoice PDF] Unable to load ${imageName} for workspace ${workspaceId}: HTTP ${response.status}, content-type ${contentType || 'unknown'}`)
      return null
    }
    const blob = await response.blob()
    if (!blob.size) {
      console.error(`[Invoice PDF] Unable to load ${imageName} for workspace ${workspaceId}: empty response`)
      return null
    }
    console.info(`[Invoice PDF] Loaded ${imageName} for workspace ${workspaceId}: ${blob.size} bytes, ${contentType || blob.type || 'unknown type'}`)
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
        const maxDimension = 600
        const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight))
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
        // JPEG has no transparency: without white behind it, a transparent logo or signature turns black.
        const context = canvas.getContext('2d')
        context.fillStyle = '#fff'
        context.fillRect(0, 0, canvas.width, canvas.height)
        context.drawImage(image, 0, 0, canvas.width, canvas.height)
        // JPEG at modest quality keeps a logo/signature from making a simple
        // one-page invoice unexpectedly large.
        resolve(canvas.toDataURL('image/jpeg', .72))
      }
      image.onerror = () => resolve(null)
      image.src = sourceData
    })
    if (!resizedData) {
      console.error(`[Invoice PDF] Unable to decode ${imageName} for workspace ${workspaceId}`)
      return null
    }
    console.info(`[Invoice PDF] Prepared ${imageName} for workspace ${workspaceId} for PDF rendering`)
    return { data: resizedData, format: 'JPEG' }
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

export async function generateInvoicePdf(invoiceResponse, filename = 'invoice.pdf', options = {}) {
  const jsPDF = await loadJsPdf()
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const invoice = normalizeInvoicePayload(invoiceResponse)
  await addUrduSupport(doc, invoice, getCurrentUserFullName())
  const workspaceId = invoiceResponse.workspace_id || invoiceResponse.workspace || 'active-workspace'
  const publicAssets = invoiceResponse.public_asset_urls || {}
  const publicAccess = options.publicAccess === true
  const logoData = await loadImageData(invoice.settings.chamber_logo, 'law firm logo', workspaceId, publicAccess ? '' : 'logo', publicAssets.logo, publicAccess)
  let signatureData = invoice.settings.auto_apply_signature
    ? await loadImageData(invoice.settings.e_signature, 'e-signature', workspaceId, publicAccess ? '' : 'signature', publicAssets.signature, publicAccess)
    : null
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const contentX = 14
  const contentW = pageWidth - 28
  const top = 20
  // Nothing but the footer goes below this line.
  const bottom = pageHeight - 24
  let y = top

  const colors = {
    page: [255, 255, 255],
    card: [255, 255, 255],
    cardSoft: [246, 247, 249],
    border: [226, 232, 240],
    divider: [203, 213, 225],
    text: [15, 23, 42],
    muted: [100, 116, 139],
    dim: [71, 85, 105],
    accent: [31, 41, 55],
    warning: [31, 41, 55],
    success: [31, 41, 55],
  }

  /** Starts a new page when the next "height" mm do not fit on this one. Returns whether it did. */
  const ensureSpace = (height) => {
    if (y + height <= bottom) return false
    doc.addPage()
    y = top
    return true
  }

  const firmName = invoice.settings.law_firm_name || 'Legal World'
  const currentUserFullName = invoice.issuerName || getCurrentUserFullName()
  const logoRendered = addImageSafely(doc, logoData, 'law firm logo', workspaceId, contentX, y - 7, 22, 18)
  const firmX = logoRendered ? contentX + 24 : contentX
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15)
  doc.setTextColor(...colors.text)
  doc.text(firmName, firmX, y)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...colors.muted)
  if (currentUserFullName) {
    doc.text(currentUserFullName, firmX, y + 6)
  }
  const firmContacts = [
    invoice.settings.law_firm_address,
    [invoice.settings.law_firm_email, invoice.settings.law_firm_phone].filter(Boolean).join('  |  '),
  ].filter(Boolean)
  ;(firmContacts.length ? firmContacts : ['Professional legal services']).slice(0, 2).forEach((contact, index) => {
    doc.text(contact, firmX, y + (currentUserFullName ? 11 : 6) + (index * 5))
  })

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.setTextColor(...colors.muted)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  doc.setTextColor(...colors.text)
  doc.text('INVOICE', pageWidth - contentX, y, { align: 'right' })

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.setTextColor(...colors.accent)
  doc.text(invoice.invoiceNumber, pageWidth - 12, y + 8, { align: 'right' })

  if (invoice.status === 'Paid' || Number(invoice.balanceAmount || 0) <= 0) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(22)
    doc.setTextColor(22, 163, 74)
    doc.text('PAID', pageWidth - contentX - 2, y + 19, { align: 'right', angle: 12 })
  }

  y += 25
  doc.setDrawColor(...colors.border)
  doc.line(contentX, y, pageWidth - contentX, y)
  y += 14

  const topCols = [
    { label: 'BILLED TO', value: invoice.clientName, x: contentX, width: 62 },
    { label: 'ISSUE DATE', value: formatDate(invoice.invoiceDate), x: contentX + 78, width: 48 },
    { label: 'DUE DATE', value: formatDate(invoice.dueDate), x: contentX + 134, width: 48 },
  ]

  let topLines = 1
  topCols.forEach(({ label, value, x, width }) => {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...colors.muted)
    doc.text(label, x, y)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.setTextColor(...colors.text)
    const lines = splitParagraph(doc, value || '--', width)
    topLines = Math.max(topLines, lines.length)
    lines.forEach((line, index) => {
      doc.text(line, x, y + 9 + (index * 5))
    })
  })

  y += 18 + (topLines - 1) * 5
  if (invoice.caseReference) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...colors.muted)
    doc.text('MATTER / CASE REFERENCE', contentX, y)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(...colors.text)
    splitParagraph(doc, invoice.caseReference, contentW).slice(0, 2).forEach((line, index) => doc.text(line, contentX, y + 6 + (index * 4.5)))
    y += 14
  }
  doc.setDrawColor(...colors.divider)
  doc.setLineDashPattern([1, 1.5], 0)
  doc.line(contentX, y, pageWidth - contentX, y)
  doc.setLineDashPattern([], 0)
  y += 12

  const drawTableHeader = () => {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(...colors.muted)
    drawRoundedPanel(doc, contentX, y - 6, contentW, 12, colors.cardSoft, colors.cardSoft, 3)
    doc.text('#', contentX + 5, y + 1)
    doc.text('DESCRIPTION', contentX + 21, y + 1)
    doc.text(`AMOUNT (${invoice.currency})`, pageWidth - contentX - 5, y + 1, { align: 'right' })
    y += 10
  }
  drawTableHeader()

  invoice.items.forEach((item, index) => {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(11)
    const descriptionLines = splitParagraph(doc, item.description || `Item ${index + 1}`, 105)
    if (item.unit_price && Number(item.quantity) !== 1) descriptionLines.push(`${Number(item.quantity)} × ${formatMoney(item.unit_price, invoice.currency)}`)
    const rowHeight = Math.max(12, descriptionLines.length * 5 + 3)
    if (ensureSpace(rowHeight - 4)) {
      drawTableHeader()
      doc.setFontSize(11)
    }
    const rowTop = y - 4
    const rowCenter = rowTop + (rowHeight / 2)
    const descriptionStart = rowCenter - ((descriptionLines.length - 1) * 2.5)

    descriptionLines.forEach((line, lineIndex) => {
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(...colors.text)
      doc.text(line, contentX + 21, descriptionStart + (lineIndex * 5), { baseline: 'middle' })
    })

    doc.setFont('helvetica', 'normal')
    doc.setTextColor(...colors.dim)
    doc.text(String(index + 1), contentX + 5, rowCenter, { baseline: 'middle' })

    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...colors.text)
    doc.text(formatMoney(item.line_total, invoice.currency), pageWidth - contentX - 5, rowCenter, { align: 'right', baseline: 'middle' })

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
  // The totals stay together, from Subtotal to Balance due.
  ensureSpace(74)
  const totalsLabelX = contentX + 94
  const totalsValueX = pageWidth - contentX - 5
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
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(...tone)
    doc.text(value, totalsValueX, y, { align: 'right' })
    y += 10
  })

  doc.setDrawColor(...colors.divider)
  doc.line(totalsLabelX, y - 4, totalsValueX, y - 4)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.setTextColor(...colors.text)
  doc.text('Invoice Total', totalsLabelX, y + 2)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(...colors.accent)
  doc.text(formatMoney(invoice.totalAmount, invoice.currency), totalsValueX, y + 2, { align: 'right' })
  y += 14

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(12)
  doc.setTextColor(...colors.dim)
  doc.text('Paid', totalsLabelX, y)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(...colors.text)
  doc.text(formatMoney(invoice.paidAmount, invoice.currency), totalsValueX, y, { align: 'right' })
  y += 10

  drawRoundedPanel(doc, totalsLabelX - 4, y - 7, totalsValueX - totalsLabelX + 8, 13, colors.cardSoft, colors.cardSoft, 2)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.setTextColor(...colors.text)
  doc.text('BALANCE DUE', totalsLabelX, y + 1)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.text(formatMoney(invoice.balanceAmount, invoice.currency), totalsValueX, y + 1, { align: 'right' })
  y += 14

  const noteText = [invoice.notes, readTerms(invoice.terms).instructions || invoice.settings.payment_note].filter(Boolean).join('\n\n') || 'No notes provided.'
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  const noteLines = splitParagraph(doc, noteText, contentW)
  // The heading never stands alone at the end of a page.
  if (!ensureSpace(21 + Math.min(noteLines.length - 1, 1) * 5)) {
    doc.setDrawColor(...colors.border)
    doc.line(contentX, y, pageWidth - contentX, y)
    y += 11
  }

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.setTextColor(...colors.muted)
  doc.text('NOTES', contentX, y)
  y += 10

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(...colors.dim)
  noteLines.forEach((line) => {
    ensureSpace(0)
    doc.text(line, contentX, y)
    y += 5
  })
  y += 5

  const account = invoice.bankAccount || {}
  const bankLines = [
    (account.bank_name || invoice.settings.bank_name) && `Bank: ${account.bank_name || invoice.settings.bank_name}`,
    (account.account_holder_name || invoice.settings.account_holder_name) && `Account holder: ${account.account_holder_name || invoice.settings.account_holder_name}`,
    (account.iban_number || invoice.settings.iban_number) && `IBAN: ${account.iban_number || invoice.settings.iban_number}`,
    (account.account_number || invoice.settings.account_number) && `Account number: ${account.account_number || invoice.settings.account_number}`,
    // invoice.terms,
  ].filter(Boolean).join('\n')
  const paymentLines = splitParagraph(doc, bankLines || 'No payment details provided.', contentW - 60)
  // The payment details and the signature beside them move to the next page as one block.
  ensureSpace(Math.max(10 + (paymentLines.length - 1) * 5, signatureData ? 36 : 0))
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.setTextColor(...colors.muted)
  doc.text('PAYMENT DETAILS', contentX, y)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(...colors.text)
  paymentLines.forEach((line, index) => doc.text(line, contentX, y + 10 + (index * 5)))
  if (signatureData) {
    const signatureBlockY = y + 5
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

  const pageCount = doc.getNumberOfPages()
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page)
    doc.setLineWidth(0.2)
    doc.setDrawColor(...colors.border)
    doc.line(contentX, pageHeight - 19, pageWidth - contentX, pageHeight - 19)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(...colors.muted)
    doc.text(firmName, contentX, pageHeight - 10)
    doc.text(`${pageCount > 1 ? `${invoice.invoiceNumber}  |  Page ${page} of ${pageCount}  |  ` : ''}Generated via Legal World  |  ${formatDate(new Date().toISOString())}`, pageWidth - contentX, pageHeight - 10, { align: 'right' })
  }

  if (options.output === 'blob') return doc.output('blob')
  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`)
  return doc
}
