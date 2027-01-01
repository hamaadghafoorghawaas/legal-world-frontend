// Settings > Plan & usage > Billing (the workspace's own Legal World
// subscription; client invoices live in billingService.js).
import { baseUrl, getAuthHeaders } from '../@utils/constants'
import { loadJsPdf } from '../pages/billing/invoicePdf'
import { addUrduSupport } from '../utils/pdfUrdu'

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: { ...getAuthHeaders(), ...options.headers },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(data.detail || 'Unable to load billing. Please try again.')
    error.code = data.code || ''
    error.status = response.status
    error.data = data
    throw error
  }
  return data
}

export const fetchBilling = () => request('/account/billing/')

export const fetchSubscriptionPlans = () => request('/account/subscription-plans/')

export const cancelSubscription = () => request('/account/billing/cancel/', { method: 'POST', body: JSON.stringify({ action: 'cancel' }) })

export const resumeSubscription = () => request('/account/billing/cancel/', { method: 'POST', body: JSON.stringify({ action: 'resume' }) })

export const requestPlanChange = (planKey, billingCycle, seats = 1) => request('/account/billing/plan-change/', {
  method: 'POST',
  body: JSON.stringify({ plan_key: planKey, billing_cycle: billingCycle, seats }),
})

/** Fetch one receipt and save it as a PDF. Resolves to null (nothing to update). */
export async function downloadReceipt(paymentId) {
  const receipt = await request(`/account/billing/receipts/${paymentId}/`)
  const JsPdf = await loadJsPdf()
  const doc = new JsPdf({ unit: 'pt', format: 'a4' })
  await addUrduSupport(doc, receipt)
  const left = 56
  let y = 72

  doc.setFont('helvetica', 'bold').setFontSize(20).text(receipt.seller?.name || 'Legal World', left, y)
  doc.setFont('helvetica', 'normal').setFontSize(10).text(receipt.seller?.website || '', left, y + 16)
  doc.setFont('helvetica', 'bold').setFontSize(16).text('Payment receipt', 540, y, { align: 'right' })
  doc.setFont('helvetica', 'normal').setFontSize(10).text(receipt.receipt_number, 540, y + 16, { align: 'right' })

  y += 64
  const rows = [
    ['Receipt number', receipt.receipt_number],
    ['Paid on', receipt.paid_at_display || receipt.date],
    ['Billed to', [receipt.issued_to?.name, receipt.issued_to?.email].filter(Boolean).join(' · ')],
    ['Workspace', receipt.issued_to?.workspace || ''],
    ['Description', receipt.description],
    ['Service period', receipt.period || ''],
    ['Payment method', receipt.method],
    ['Payment reference', receipt.reference || ''],
    ['Status', receipt.status_display],
  ]
  doc.setFontSize(11)
  rows.forEach(([label, value]) => {
    doc.setFont('helvetica', 'normal').setTextColor(100).text(label, left, y)
    doc.setFont('helvetica', 'bold').setTextColor(20).text(String(value || '—'), 210, y)
    y += 22
  })

  y += 10
  doc.setDrawColor(210).line(left, y, 540, y)
  y += 30
  doc.setFont('helvetica', 'bold').setFontSize(14).text('Amount paid', left, y)
  doc.text(receipt.amount || '—', 540, y, { align: 'right' })

  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(120)
    .text('This receipt confirms payment for your Legal World subscription.', left, 780)
  doc.save(`${receipt.receipt_number}.pdf`)
  return null
}
