import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchCaseNotes } from '../../services/caseCollaborationService'
import { fetchInvoicePayments, fetchInvoicePreview, fetchInvoices } from '../../services/billingService'
import { fetchClients } from '../../services/clientService'
import { formatDate } from '../../utils/datePreferences'
import { formatMoney } from '../../utils/money'

/** Runs a request and keeps its state. "ready" holds it back until its input is there. */
export function useLoad(request, ready = true) {
  const [state, setState] = useState({ data: null, loading: true, error: false, offline: false })
  const [attempt, setAttempt] = useState(0)
  const latest = useRef(request)
  useEffect(() => { latest.current = request })
  useEffect(() => {
    if (!ready) return undefined
    let active = true
    latest.current()
      .then((data) => { if (active) setState({ data, loading: false, error: false, offline: false }) })
      // fetch fails with a TypeError when there was no answer at all; any other error is the server's.
      .catch((problem) => { if (active) setState((current) => ({ ...current, loading: false, error: true, offline: problem instanceof TypeError })) })
    return () => { active = false }
  }, [ready, attempt])
  const reload = useCallback(() => {
    setState((current) => ({ ...current, loading: !current.data, error: false }))
    setAttempt((current) => current + 1)
  }, [])
  return { ...state, reload }
}

/** The server gives at most 100 clients at a time. */
export async function fetchAllClients() {
  const first = await fetchClients({ page: 1, page_size: 100 })
  const rest = await Promise.all(Array.from({ length: Math.max(0, first.total_pages - 1) }, (_, index) => fetchClients({ page: index + 2, page_size: 100 })))
  return [first, ...rest].flatMap((page) => page.items)
}

export const CLIENT_SOURCES = ['Referral', 'Walk-in', 'Website', 'Existing client', 'Court reference']

export const plural = (count, noun, many = `${noun}s`) => `${count} ${Number(count) === 1 ? noun : many}`
export const joinDots = (...parts) => parts.filter(Boolean).join(' · ')
export const isCompany = (client) => String(client?.client_type || '').toLowerCase() === 'company'
export const isArchived = (client) => Boolean(client?.is_archived || client?.status === 'Archived')
export const isOpenCase = (item) => !item.is_archived && item.status !== 'Closed'
export const initials = (name) => String(name || 'Client').split(/\s+/).filter(Boolean).map((part) => part[0]).join('').slice(0, 2).toUpperCase()

/** "PKR 100,000"; the paisa are only shown when there are any. */
export const money = (value, currency) => formatMoney(value, currency).replace(/\.00$/, '')
export const amountOnly = (value) => money(value, 'PKR').replace(/^PKR\s/, '')

/** The first five digits and the last one stay readable: 35202-•••••••-1. */
export function maskIdentity(value) {
  const text = String(value || '').trim()
  if (text.length < 7) return text
  const start = /^\d{5}-/.test(text) ? 6 : 2
  return text.slice(0, start) + text.slice(start, -1).replace(/[^-]/g, '•') + text.slice(-1)
}

export const shortDate = (value, fallback = '—') => (value ? formatDate(value, fallback) : fallback)

/* ---------- Communication log: the call, meeting, email and WhatsApp notes on the client's cases ---------- */

export const LOG_TYPES = [
  { type: 'WhatsApp', plural: 'WhatsApp', icon: 'chat' },
  { type: 'Call', plural: 'Calls', icon: 'call' },
  { type: 'Email', plural: 'Email', icon: 'mail' },
  { type: 'Meeting', plural: 'Meetings', icon: 'groups' },
  { type: 'Client instruction', plural: 'Instructions', icon: 'sticky_note_2' },
]
export const logIcon = (type) => LOG_TYPES.find((item) => item.type === type)?.icon || 'chat'

export async function loadCommunications(cases) {
  const lists = await Promise.all(cases.map((item) => fetchCaseNotes(item.id)))
  return lists.flat()
    .filter((note) => LOG_TYPES.some((item) => item.type === note.note_type))
    .sort((a, b) => new Date(b.communication_at) - new Date(a.communication_at))
}

/* ---------- Billing ---------- */

export const isIssued = (invoice) => !['Draft', 'Void'].includes(invoice.status)
export const isPayable = (invoice) => isIssued(invoice) && invoice.status !== 'Paid' && !invoice.is_archived && Number(invoice.balance_amount) > 0

/**
 * Every invoice of a client or a case (archived ones too, as in the ledger) with
 * its payments. An older server sends the list without a currency; it then comes
 * from the client's overview, or from the invoice itself. An invoice that is gone
 * by the time its details are read is left out, and the rest still opens.
 * "filter" is { client: id } or { case: id }.
 */
export async function loadBilling(filter, overview) {
  const [current, archived] = await Promise.all([
    fetchInvoices({ ...filter, page_size: 200, ordering: '-invoice_date' }),
    fetchInvoices({ ...filter, page_size: 200, ordering: '-invoice_date', archived: 1 }),
  ])
  const known = new Map((overview?.billing?.invoices || []).map((invoice) => [invoice.id, invoice.currency]))
  const today = formatDate(new Date(), '', { preferences: { date_format: 'YYYY-MM-DD', timezone: 'Asia/Karachi' } })
  const listed = [...current.items, ...archived.items.filter((invoice) => invoice.status !== 'Draft')]
  const invoices = await Promise.all(listed.map(async (invoice) => {
    const [currency, history] = await Promise.all([
      known.get(invoice.id) || invoice.currency || fetchInvoicePreview(invoice.id).then((item) => item.currency),
      Number(invoice.paid_amount) > 0 ? fetchInvoicePayments(invoice.id) : null,
    ]).catch((problem) => { if (problem.status === 404) return []; throw problem })
    if (!currency) return null
    return {
      ...invoice,
      currency,
      is_overdue: isPayable(invoice) && String(invoice.due_date) < today,
      payments: history?.payments || [],
    }
  }))
  return invoices.filter(Boolean).sort((a, b) => String(b.invoice_date).localeCompare(String(a.invoice_date)) || b.id - a.id)
}

/** Invoices as debits and payments as credits, oldest first, with a running balance. */
export function ledgerEntries(invoices, currency) {
  const rows = invoices.filter((invoice) => isIssued(invoice) && invoice.currency === currency).flatMap((invoice) => [
    { key: `i${invoice.id}`, date: invoice.invoice_date, order: 0, text: joinDots('Invoice', invoice.case_reference), reference: invoice.invoice_number, debit: Number(invoice.total_amount), credit: 0 },
    ...invoice.payments.map((payment) => ({
      key: `p${payment.id}`, date: payment.payment_date, order: 1, text: joinDots('Payment', payment.method), reference: payment.reference || payment.receipt_number, debit: 0, credit: Number(payment.amount),
    })),
  ])
  let balance = 0
  return rows
    .sort((a, b) => String(a.date).localeCompare(String(b.date)) || a.order - b.order)
    .map((row) => ({ ...row, balance: (balance += row.debit - row.credit) }))
}

export const yearOf = (value) => String(value || '').slice(0, 4)

/** Billed and paid for one year, and the latest payment. */
export function billingFigures(invoices, currency, year) {
  const entries = ledgerEntries(invoices, currency)
  const inYear = entries.filter((entry) => yearOf(entry.date) === year)
  const issued = inYear.filter((entry) => entry.debit)
  const paid = inYear.filter((entry) => entry.credit)
  const sum = (rows, key) => rows.reduce((total, row) => total + row[key], 0)
  return {
    billed: sum(issued, 'debit'), invoiceCount: issued.length,
    paid: sum(paid, 'credit'), paymentCount: paid.length,
    lastPayment: entries.filter((entry) => entry.credit > 0).at(-1) || null,
  }
}

export const currenciesOf = (invoices) => {
  const list = [...new Set(invoices.map((invoice) => invoice.currency))]
  return list.length ? list.sort((a, b) => (b === 'PKR') - (a === 'PKR')) : ['PKR']
}

/** The KYC papers a file can be. The server keeps only a file name, so the kind is written at its start. */
export const identityKinds = (company) => [
  company ? { name: 'Registration certificate', match: /registration|incorporation|secp|ntn/i } : { name: 'CNIC copy', match: /cnic|passport|nicop/i },
  { name: 'Address proof', match: /address|utility/i },
  { name: 'Engagement letter', match: /engagement/i },
  { name: 'Power of attorney', match: /power[ _-]*of[ _-]*attorney|vakalat/i },
]

/** "scan.pdf" kept as "CNIC copy - scan.pdf". */
export const withKind = (file, kind) => (kind ? new File([file], `${kind} - ${file.name.slice(-180)}`, { type: file.type }) : file)
