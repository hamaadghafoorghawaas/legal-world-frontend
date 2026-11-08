import { baseUrl, authHeaders, isLoggedIn } from '../@utils/constants'
import { generateInvoicePdf } from '../pages/billing/invoicePdf'

const BILLING_CACHE_MS = 30000
const billingRequests = new Map()
const billingCache = new Map()
const billingMutations = new Map()

// Consumers such as Clients, Cases and Payments can listen for this event and
// refresh their linked billing data without waiting for a full page reload.
export const BILLING_UPDATED_EVENT = 'legal-world:billing-updated'

function publishBillingUpdate(detail) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(BILLING_UPDATED_EVENT, { detail }))
  }
}

function clearBillingCache() {
  billingCache.clear()
}

function mutationFingerprint(prefix, payload) {
  const source = `${prefix}:${JSON.stringify(payload)}`
  let hash = 5381
  for (let index = 0; index < source.length; index += 1) hash = (hash * 33) ^ source.charCodeAt(index)
  return `${prefix}-${(hash >>> 0).toString(36)}`
}

function getErrorMessage(data, fallback) {
  if (!data || typeof data !== 'object') return fallback
  if (data.detail || data.message || data.error) return data.detail || data.message || data.error

  const [field, firstValue] = Object.entries(data)[0] || []
  if (Array.isArray(firstValue) && firstValue[0]) {
    const label = String(field || '').replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
    return label ? `${label}: ${firstValue[0]}` : firstValue[0]
  }
  if (typeof firstValue === 'string') return firstValue
  return fallback
}

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders.headers,
      ...options.headers,
    },
  })

  const contentType = response.headers.get('content-type') || ''
  const data = contentType.includes('application/json') ? await response.json().catch(() => ({})) : await response.text()

  if (!response.ok) {
    throw new Error(getErrorMessage(typeof data === 'string' ? { message: data } : data, 'Unable to process billing request.'))
  }

  return data
}

function cachedRequest(path) {
  const cacheKey = `${isLoggedIn()}|${path}`
  const cached = billingCache.get(cacheKey)
  if (cached && Date.now() < cached.expiresAt) return Promise.resolve(cached.data)
  if (billingRequests.has(cacheKey)) return billingRequests.get(cacheKey)

  const pending = request(path)
    .then((data) => {
      billingCache.set(cacheKey, { data, expiresAt: Date.now() + BILLING_CACHE_MS })
      return data
    })
    .finally(() => billingRequests.delete(cacheKey))

  billingRequests.set(cacheKey, pending)
  return pending
}

function toQuery(params = {}) {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      query.set(key, String(value))
    }
  })
  const queryValue = query.toString()
  return queryValue ? `?${queryValue}` : ''
}

function normalizeMoney(value) {
  const num = Number(value ?? 0)
  if (Number.isNaN(num)) return 'PKR 0'
  return `PKR ${new Intl.NumberFormat('en-PK').format(num)}`
}

function formatPayload(values = {}) {
  const rawClient = values.client ?? values.client_id ?? values.clientId
  const clientId = rawClient ? Number(rawClient) : undefined
  const rawBankAccount = values.bank_account_id ?? values.bankAccount
  const bankAccountId = rawBankAccount === '' || rawBankAccount === null || rawBankAccount === undefined
    ? null
    : Number(rawBankAccount)

  const items = (values.items || []).map((item) => {
    const quantity = Number(item.quantity || 1)
    return {
      description: item.description || 'Service',
      quantity: Number.isFinite(quantity) ? quantity : 1,
      amount: Number(item.amount || item.unit_price || 0),
    }
  })

  return {
    ...(clientId ? { client: clientId } : {}),
    invoice_date: values.invoice_date || values.invoiceDate,
    due_date: values.due_date || values.dueDate,
    case_reference: values.case_reference || values.caseReference,
    currency: values.currency,
    notes: values.notes || '',
    terms: values.terms || '',
    items: items.map((item) => ({
      description: item.description || '',
      quantity: Number(item.quantity || 1),
      unit_price: Number(item.amount || 0),
    })),
    subtotal: Number(values.subtotal || 0),
    discount_amount: Number(values.discount_amount || 0),
    tax_rate: Number(values.tax_rate || 0),
    tax_amount: Number(values.tax_amount || 0),
    total_amount: Number(values.total_amount || 0),
    paid_amount: Number(values.paid_amount || values.amountPaid || 0),
    bank_account_id: Number.isFinite(bankAccountId) ? bankAccountId : null,
    ...(values.status ? { status: values.status } : {}),
  }
}

function normalizeList(payload) {
  if (Array.isArray(payload)) {
    return {
      count: payload.length,
      items: payload,
      next: null,
      previous: null,
      total_pages: 1,
      page: 1,
      page_size: payload.length,
    }
  }
  if (payload && Array.isArray(payload.results)) {
    const count = payload.count || payload.results.length
    const page = payload.page || Number((payload.next || '').match(/page=(\d+)/)?.[1] || 1)
    const pageSize = payload.page_size || 8
    const totalPages = payload.total_pages || (count && pageSize ? Math.ceil(count / pageSize) : 1)
    return {
      count,
      items: payload.results,
      next: payload.next,
      previous: payload.previous,
      total_pages: Math.max(totalPages, 1),
      page,
      page_size: pageSize,
      total_unpaid_amount: payload.total_unpaid_amount,
      total_unpaid_label: payload.total_unpaid_label,
      monthly_revenue: payload.monthly_revenue,
      monthly_revenue_label: payload.monthly_revenue_label,
      invoices_needing_reminder: payload.invoices_needing_reminder,
      drafts_awaiting_review: payload.drafts_awaiting_review,
    }
  }
  return { count: 0, items: [], next: null, previous: null, total_pages: 1, page: 1, page_size: 0 }
}

export async function fetchInvoiceSettings() {
  return cachedRequest('/billing-invoice/invoice-settings/')
}

export async function fetchInvoiceSummary() {
  return cachedRequest('/billing-invoice/invoices/summary/')
}

export async function fetchExchangeRate(currency) {
  const base = String(currency || 'PKR').toUpperCase()
  if (base === 'PKR') return { base: 'PKR', quote: 'PKR', rate: 1, date: '', source: 'PKR' }

  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 8000)
  try {
    const response = await fetch(`https://api.frankfurter.dev/v2/providers/sbp/rate/${base.toLowerCase()}/pkr`, { signal: controller.signal })
    const data = await response.json().catch(() => ({}))
    if (!response.ok || !data.rate) throw new Error(data.detail || 'Current PKR rate is unavailable.')
    return {
      base,
      quote: 'PKR',
      rate: data.rate,
      date: data.date || '',
      source: 'State Bank of Pakistan daily rate',
    }
  } catch (errorValue) {
    if (errorValue.name === 'AbortError') throw new Error('Current PKR rate request timed out.')
    throw errorValue
  } finally {
    window.clearTimeout(timer)
  }
}

export async function fetchInvoices(params = {}) {
  return normalizeList(await cachedRequest(`/billing-invoice/invoices/${toQuery(params)}`))
}

export async function fetchInvoice(invoiceId) {
  return cachedRequest(`/billing-invoice/invoices/${invoiceId}/`)
}

export async function createInvoice(values) {
  const payload = formatPayload(values)
  const mutationKey = mutationFingerprint('create', payload)
  if (billingMutations.has(mutationKey)) return billingMutations.get(mutationKey)
  const pending = request('/billing-invoice/invoices/', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
    .then((result) => {
      clearBillingCache()
      publishBillingUpdate({ type: 'invoice-created', invoice: result })
      return result
    })
    .finally(() => billingMutations.delete(mutationKey))
  billingMutations.set(mutationKey, pending)
  return pending
}

export async function updateInvoice(invoiceId, values) {
  const result = await request(`/billing-invoice/invoices/${invoiceId}/`, {
    method: 'PATCH',
    body: JSON.stringify(formatPayload(values)),
  })
  clearBillingCache()
  publishBillingUpdate({ type: 'invoice-updated', invoiceId, invoice: result })
  return result
}

export async function deleteInvoice(invoiceId) {
  const result = await request(`/billing-invoice/invoices/${invoiceId}/`, {
    method: 'DELETE',
  })
  clearBillingCache()
  publishBillingUpdate({ type: 'invoice-deleted', invoiceId })
  return result
}

export async function fetchInvoicePreview(invoiceId) {
  return cachedRequest(`/billing-invoice/invoices/${invoiceId}/preview/`)
}

export async function recordInvoicePayment(invoiceId, payload) {
  const mutationKey = mutationFingerprint(`payment-${invoiceId}`, payload)
  if (billingMutations.has(mutationKey)) return billingMutations.get(mutationKey)
  const pending = request(`/billing-invoice/invoices/${invoiceId}/payment/`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
    .then((result) => {
      clearBillingCache()
      publishBillingUpdate({ type: 'payment-recorded', invoiceId, payment: result })
      return result
    })
    .finally(() => billingMutations.delete(mutationKey))
  billingMutations.set(mutationKey, pending)
  return pending
}

export async function sendInvoiceReminder(invoiceId, payload) {
  const result = await request(`/billing-invoice/invoices/${invoiceId}/reminder/`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  clearBillingCache()
  publishBillingUpdate({ type: 'reminder-sent', invoiceId, reminder: result })
  return result
}

export async function downloadInvoice(invoiceId, filename = 'invoice.txt') {
  const data = await request(`/billing-invoice/invoices/${invoiceId}/download/`)
  await generateInvoicePdf(data, filename.replace(/\.txt$/i, '.pdf'))
  return data
}

export { normalizeMoney }
