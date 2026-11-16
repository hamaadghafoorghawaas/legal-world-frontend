import { baseUrl, authHeaders, isLoggedIn } from '../@utils/constants'
import { generateInvoicePdf } from '../pages/billing/invoicePdf'

const BILLING_CACHE_MS = 30000
const billingRequests = new Map()
const billingCache = new Map()
const billingMutations = new Map()
const BILLING_ADAPTER_KEY = 'legal-world:billing-adapter-v1'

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
    const errorData = typeof data === 'string' ? { message: data } : data
    const error = new Error(getErrorMessage(errorData, 'Unable to process billing request.'))
    error.data = errorData
    error.fieldErrors = Object.fromEntries(
      Object.entries(errorData || {}).flatMap(([field, value]) => {
        if (Array.isArray(value) && value[0]) return [[field, String(value[0])]]
        if (typeof value === 'string' && !['detail', 'message', 'error'].includes(field)) return [[field, value]]
        return []
      }),
    )
    throw error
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
    if (errorValue.name === 'AbortError') throw new Error('Current PKR rate request timed out.', { cause: errorValue })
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
      if (result.status === 'Paid') {
        const state = readBillingAdapterState()
        const key = String(invoiceId)
        if (state.policies[key]?.enabled) {
          state.policies[key] = { ...state.policies[key], enabled: false, updated_at: new Date().toISOString() }
          writeBillingAdapterState(state)
          addAdapterActivity(invoiceId, {
            type: 'reminder_policy_changed',
            title: 'Automatic Reminders Stopped',
            description: 'Invoice was paid in full.',
          })
        }
      }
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

export async function fetchInvoiceReminderMessage(invoiceId) {
  return request(`/billing-invoice/invoices/${invoiceId}/reminder-message/`)
}

function readBillingAdapterState() {
  if (typeof window === 'undefined') return { policies: {}, scheduled: {}, events: {} }
  try {
    const stored = JSON.parse(window.localStorage.getItem(BILLING_ADAPTER_KEY) || '{}')
    return {
      policies: stored.policies || {},
      scheduled: stored.scheduled || {},
      events: stored.events || {},
    }
  } catch {
    return { policies: {}, scheduled: {}, events: {} }
  }
}

function writeBillingAdapterState(state) {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(BILLING_ADAPTER_KEY, JSON.stringify(state))
  }
}

function addAdapterActivity(invoiceId, event) {
  const state = readBillingAdapterState()
  const key = String(invoiceId)
  state.events[key] = [...(state.events[key] || []), {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    actor: 'Current user',
    timestamp: new Date().toISOString(),
    source: 'frontend-adapter',
    ...event,
  }]
  writeBillingAdapterState(state)
}

export async function scheduleInvoiceReminder(invoiceId, payload) {
  const result = await request(`/billing-invoice/invoices/${invoiceId}/reminder/`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  clearBillingCache()
  publishBillingUpdate({ type: 'reminder-scheduled', invoiceId, reminder: result })
  return result
}

export async function saveInvoiceReminderPolicy(invoiceId, payload) {
  const policy = await request(`/billing-invoice/invoices/${invoiceId}/reminder-rules/`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
  clearBillingCache()
  publishBillingUpdate({ type: 'reminder-policy-updated', invoiceId, policy })
  return policy
}

export async function getInvoiceReminderPolicy(invoiceId) {
  return request(`/billing-invoice/invoices/${invoiceId}/reminder-rules/`)
}

export async function getInvoiceReminderActivity(invoiceId, params = {}) {
  return request(`/billing-invoice/invoices/${invoiceId}/reminder-activity/${toQuery({
    limit: params.limit ?? 10,
    offset: params.offset ?? 0,
  })}`)
}

export async function previewInvoiceReminderPolicy(invoiceId, payload) {
  return request(`/billing-invoice/invoices/${invoiceId}/reminder-rules/preview/`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

async function fetchAllInvoices(params = {}) {
  const first = await fetchInvoices({ ...params, page: 1, page_size: 200 })
  const pages = [first.items || []]
  for (let page = 2; page <= first.total_pages; page += 1) {
    const response = await fetchInvoices({ ...params, page, page_size: 200 })
    pages.push(response.items || [])
  }
  return pages.flat()
}

/**
 * Temporary report adapter because no billing-report endpoint exists.
 * Request: { date_from?, date_to?, client_id?, case_reference? }
 * Response: { generated_at, filters, invoices: InvoiceDetail[], source }
 */
export async function getInvoiceReport(filters = {}) {
  const query = {
    invoice_date_from: filters.date_from,
    invoice_date_to: filters.date_to,
    client: filters.client_id,
  }
  const [activeRows, archivedRows] = await Promise.all([
    fetchAllInvoices(query),
    fetchAllInvoices({ ...query, archived: true }),
  ])
  const invoiceRows = [...activeRows, ...archivedRows.map((invoice) => ({ ...invoice, is_archived: true }))]
  const matching = filters.case_reference
    ? invoiceRows.filter((invoice) => invoice.case_reference === filters.case_reference)
    : invoiceRows
  const activeIds = new Set(activeRows.map((invoice) => String(invoice.id)))
  const invoices = await Promise.all(matching.map((invoice) => activeIds.has(String(invoice.id))
    ? fetchInvoice(invoice.id)
    : Promise.resolve({ ...invoice, payments: [], reminders: [] })))
  return {
    generated_at: new Date().toISOString(),
    filters,
    invoices,
    source: 'frontend-adapter',
  }
}

export async function fetchLiveInvoiceReport(filters = {}) {
  return request(`/billing-invoice/reports/live/${toQuery(filters)}`)
}

export function exportInvoiceReportCsv(filename, rows) {
  const csv = `\uFEFF${rows.map((row) => row.map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(',')).join('\r\n')}`
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function invoiceActivityEvents(invoice) {
  const events = []
  if (invoice.created_at) {
    events.push({
      id: `created-${invoice.id}`,
      type: 'created',
      title: 'Invoice Created',
      description: `Invoice ${invoice.invoice_number || invoice.id} was created.`,
      actor: invoice.created_by_name || 'System',
      timestamp: invoice.created_at,
    })
  }
  if (invoice.status !== 'Draft') {
    events.push({
      id: `issued-${invoice.id}`,
      type: 'sent',
      title: 'Invoice Issued',
      description: 'Invoice was issued to the client.',
      actor: invoice.created_by_name || 'System',
      timestamp: invoice.created_at || invoice.invoice_date,
    })
  }
  if (invoice.updated_at && invoice.updated_at !== invoice.created_at) {
    events.push({
      id: `updated-${invoice.id}`,
      type: 'edited',
      title: 'Invoice Updated',
      description: `Invoice details or status changed to ${invoice.status || 'updated'}.`,
      actor: invoice.updated_by_name || 'System',
      timestamp: invoice.updated_at,
    })
  }
  ;(invoice.payments || []).forEach((payment) => {
    events.push({
      id: `payment-${payment.id}`,
      type: 'payment_recorded',
      title: 'Payment Recorded',
      description: `${normalizeMoney(payment.amount)} via ${payment.payment_method || 'payment'}${payment.reference_number ? ` · Ref. ${payment.reference_number}` : ''}`,
      actor: payment.paid_by_name || 'System',
      timestamp: payment.created_at || payment.payment_date,
    })
  })
  ;(invoice.reminders || []).filter((reminder) => !reminder.status || reminder.status === 'sent').forEach((reminder) => {
    const reminderSource = reminder.source === 'auto'
      ? 'Automatic'
      : reminder.source === 'manual'
        ? 'Manual'
        : undefined
    events.push({
      id: `reminder-${reminder.id}`,
      type: 'reminder_sent',
      title: 'Payment Reminder Sent',
      description: `${reminder.channel || 'Email'} reminder sent${reminder.tone ? ` · ${reminder.tone}` : ''}.`,
      actor: reminder.sent_by_name || 'System',
      timestamp: reminder.sent_at,
      source: reminderSource,
      metadata: {
        channel: reminder.channel || 'Email',
        source: reminder.source,
      },
    })
  })
  if (invoice.is_archived) {
    events.push({
      id: `archived-${invoice.id}`,
      type: 'archived',
      title: 'Invoice Archived',
      description: 'Invoice was moved to the archive.',
      actor: invoice.updated_by_name || 'System',
      timestamp: invoice.updated_at,
    })
  }
  return events
}

/**
 * Temporary activity adapter because no invoice-activity endpoint exists.
 * Request: invoice id.
 * Response: { invoice, events[], scheduled_reminders[], reminder_policy, email_delivery, source }
 */
export async function getInvoiceActivity(invoiceId) {
  const invoice = await fetchInvoice(invoiceId)
  const state = readBillingAdapterState()
  const key = String(invoiceId)
  return {
    invoice,
    events: [...invoiceActivityEvents(invoice), ...(state.events[key] || [])]
      .filter((event) => event.timestamp)
      .sort((left, right) => String(left.timestamp).localeCompare(String(right.timestamp))),
    scheduled_reminders: state.scheduled[key] || [],
    reminder_policy: state.policies[key] || {
      invoice_id: invoiceId,
      enabled: false,
      days_before: 3,
      on_due_date: true,
      days_after: 7,
    },
    email_delivery: { connected: false, status: 'Unavailable' },
    source: 'frontend-adapter',
  }
}

export async function fetchInvoiceActivityPdfData(invoiceId) {
  const first = await request(`/billing-invoice/invoices/${invoiceId}/activity/${toQuery({ page_size: 100 })}`)
  const events = [...(first.events || first.results || [])]
  const visitedCursors = new Set()
  let cursor = first.next_cursor

  while (cursor && !visitedCursors.has(cursor)) {
    visitedCursors.add(cursor)
    const page = await request(`/billing-invoice/invoices/${invoiceId}/activity/${toQuery({
      page_size: 100,
      cursor,
    })}`)
    events.push(...(page.events || page.results || []))
    cursor = page.next_cursor
  }

  return { ...first, events, results: events, next_cursor: null }
}

export async function downloadInvoice(invoiceId, filename = 'invoice.txt') {
  const data = await request(`/billing-invoice/invoices/${invoiceId}/download/`)
  await generateInvoicePdf(data, filename.replace(/\.txt$/i, '.pdf'))
  return data
}

export { normalizeMoney }
