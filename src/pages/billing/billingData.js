import { fetchAllInvoices, fetchInvoices } from '../../services/billingService'
import { pakistanToday } from '../../utils/pakistanTime'
import { isPayable, plural } from '../clients/clientData'
import { readTerms } from './invoiceTerms'

export const nameOf = (invoice) => invoice?.invoice_number || `Invoice ${invoice?.id ?? ''}`.trim()

const DAY = 86_400_000
const utc = (key) => Date.parse(`${String(key).slice(0, 10)}T00:00:00Z`)
export const addDays = (key, days) => new Date(utc(key) + days * DAY).toISOString().slice(0, 10)
/** Whole days from "from" to "to"; both are YYYY-MM-DD. */
export const daysBetween = (from, to) => Math.round((utc(to) - utc(from)) / DAY)
export const daysLate = (invoice, today = pakistanToday()) => daysBetween(invoice.due_date, today)
/** The server marks invoices overdue once a day, so the due date decides here. */
export const isOverdue = (invoice, today = pakistanToday()) => isPayable(invoice) && String(invoice.due_date) < today
export const statusOf = (invoice) => (isOverdue(invoice) ? 'Overdue' : invoice.status || 'Draft')

/** "Due in 14 days", "Due today", "1 day overdue". */
export function dueText(invoice, today = pakistanToday()) {
  const late = daysLate(invoice, today)
  if (late > 0) return `${plural(late, 'day')} overdue`
  return late === 0 ? 'Due today' : `Due in ${plural(-late, 'day')}`
}

/** Every invoice that can still be paid, the oldest due date first. */
export async function fetchOpenInvoices() {
  const lists = await Promise.all(['Unpaid', 'Partially Paid', 'Overdue'].map((status) => fetchAllInvoices({ status, ordering: 'due_date' })))
  return lists.flat().filter(isPayable).sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)))
}

export const TABS = [['', 'All Invoices'], ['Draft', 'Drafts'], ['Unpaid', 'Unpaid'], ['Overdue', 'Overdue'], ['Partially Paid', 'Partially Paid'], ['Paid', 'Paid']]
export const fetchTabCounts = () => Promise.all(TABS.map(([status]) => fetchInvoices({ status, page: 1, page_size: 1 }).then((result) => result.count)))

/** The last twelve months as the server's filter wants them: "December 2026". */
export function monthOptions(count = 12) {
  const [year, month] = pakistanToday().split('-').map(Number)
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1 - index, 1))
    const text = (style) => date.toLocaleDateString('en-US', { month: style, year: 'numeric', timeZone: 'UTC' })
    return [text('long'), `Month: ${text('short')}`]
  })
}

/* ---------- The invoice form ---------- */

export const CURRENCIES = { PKR: 'Pakistani Rupee', USD: 'US Dollar', GBP: 'British Pound', AED: 'UAE Dirham', SAR: 'Saudi Riyal', EUR: 'Euro' }

/** Two decimals, half up, as the server rounds. toPrecision removes binary noise (1.005 * 100 = 100.49999…). */
export function round2(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return 0
  return (Math.sign(number) * Math.round(Number(Math.abs(number * 100).toPrecision(15)))) / 100 || 0
}

const lineReady = (item) => Boolean(item.description.trim()) && Number(item.amount) > 0 && Number(item.quantity) > 0
export const lineTotal = (item) => (Number(item.quantity) > 0 && Number(item.amount) > 0 ? round2(round2(item.quantity) * round2(item.amount)) : 0)

/** Same steps as Invoice.calculate_totals on the server. It stores a discount only as an amount, so a percentage is turned into one. */
export function totalsOf(values) {
  const subtotal = round2(values.items.reduce((sum, item) => sum + lineTotal(item), 0))
  const asked = values.discountType === 'percent' ? (subtotal * Math.min(Number(values.discount) || 0, 100)) / 100 : values.discount
  const discount = Math.min(Math.max(round2(asked), 0), subtotal)
  const taxRate = Math.min(Math.max(round2(values.taxRate), 0), 100)
  const tax = round2(((subtotal - discount) * taxRate) / 100)
  return { subtotal, discount, taxable: round2(subtotal - discount), taxRate, tax, total: round2(subtotal - discount + tax) }
}

/** What stops each step, by field name. Step 0: details, 1: services, 2: charges. */
export function invoiceErrors(values) {
  const { subtotal, total } = totalsOf(values)
  const errors = [{}, {}, {}]
  if (!values.client) errors[0].client = 'Choose the client to bill'
  if (!values.invoiceDate) errors[0].invoiceDate = 'Enter the invoice date'
  if (!values.dueDate) errors[0].dueDate = 'Enter the due date'
  else if (values.invoiceDate && values.dueDate < values.invoiceDate) errors[0].dueDate = 'The due date cannot be before the invoice date'
  if (!values.items.length) errors[1].items = 'Add at least one service'
  else if (!values.items.every(lineReady)) errors[1].items = 'Each line needs a description, a quantity and a rate above zero'
  const discount = Number(values.discount || 0)
  if (!Number.isFinite(discount) || discount < 0) errors[2].discount = 'The discount cannot be below zero'
  else if (values.discountType === 'percent' ? discount > 100 : discount > subtotal) errors[2].discount = values.discountType === 'percent' ? 'Enter 100% or less' : 'The discount is more than the subtotal'
  const tax = Number(values.taxRate || 0)
  if (!Number.isFinite(tax) || tax < 0 || tax > 100) errors[2].taxRate = 'Enter a tax rate from 0 to 100'
  if (!errors[1].items && !errors[2].discount && !errors[2].taxRate) {
    if (total <= 0) errors[2].discount = 'The invoice total must be above zero'
    else if (Number(values.paid) > total) errors[2].discount = 'The total is below the payments already received. Correct the payments first.'
  }
  return errors
}

export function payloadOf(values, status) {
  const { subtotal, discount, taxRate, tax, total } = totalsOf(values)
  return {
    client: Number(values.client), case_reference: values.caseReference, invoice_date: values.invoiceDate, due_date: values.dueDate, currency: values.currency,
    subtotal, discount_amount: discount, tax_rate: taxRate, tax_amount: tax, total_amount: total, paid_amount: round2(values.paid),
    ...(status ? { status } : {}),
    notes: values.notes, bank_account_id: values.bankAccount ? Number(values.bankAccount) : null,
    // The other lines come first: instructions may run to the end of the text.
    terms: [values.otherTerms, `Payment method: ${values.method || 'Bank transfer'}`, values.account && `Account/IBAN: ${values.account}`, values.instructions.trim() && `Instructions: ${values.instructions.trim()}`].filter(Boolean).join('\n'),
    items: values.items.map((item) => ({ description: item.description.trim(), quantity: round2(item.quantity), amount: round2(item.amount) })),
  }
}

let lines = 0
export const newLine = (item = {}) => ({ key: `${Date.now()}-${lines += 1}`, description: '', quantity: '1', amount: '', ...item })
const plain = (value) => (Number(value) ? String(Number(value)) : '')

export function valuesOf(invoice) {
  const terms = readTerms(invoice.terms)
  return {
    client: String(invoice.client || ''), caseReference: invoice.case_reference || '', invoiceDate: invoice.invoice_date || '', dueDate: invoice.due_date || '', currency: invoice.currency || 'PKR',
    items: (invoice.items || []).map((item) => newLine({ description: item.description || '', quantity: plain(item.quantity) || '1', amount: plain(item.unit_price) })),
    discountType: 'fixed', discount: plain(invoice.discount_amount), taxRate: plain(invoice.tax_rate),
    bankAccount: String(invoice.bank_account?.id || ''), account: terms.account, method: terms.method, instructions: terms.instructions, otherTerms: terms.other, notes: invoice.notes || '',
    paid: Number(invoice.paid_amount) || 0,
  }
}

/** Who may do what with an invoice. */
export const can = {
  pay: (invoice) => !invoice.is_archived && !['Draft', 'Paid', 'Void'].includes(invoice.status) && Number(invoice.balance_amount) > 0,
  void: (invoice) => !invoice.is_archived && !['Draft', 'Paid', 'Void'].includes(invoice.status) && !(Number(invoice.paid_amount) > 0),
  edit: (invoice) => !invoice.is_archived && invoice.status !== 'Void',
}
