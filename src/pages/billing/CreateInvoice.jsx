import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  FilePlus2,
  History,
  Loader2,
  Pencil,
  Plus,
  ReceiptText,
  Save,
  Scale,
  Send,
  Trash2,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'
import { showSuccessToast } from '../../utils/appToast'
import { fetchClients } from '../../services/clientService'
import { createInvoice, fetchExchangeRate, fetchInvoice, fetchInvoiceSettings, updateInvoice } from '../../services/billingService'
import { baseUrl, isLoggedIn } from '../../@utils/constants'
import { pakistanToday } from '../../utils/pakistanTime'
import { formatDate, formatDateTime } from '../../utils/datePreferences'
import { formatMoney } from '../../utils/money'

const sections = [
  ['invoice-details', 'Invoice Details', FilePlus2],
  ['invoice-services', 'Services', ReceiptText],
  ['invoice-summary', 'Additional Charges', ReceiptText],
  ['invoice-payment', 'Payment Instructions', Send],
  ['invoice-preview', 'Preview', ReceiptText],
]

const hasValue = (value) => value !== null && value !== undefined && String(value).trim().length > 0

const statusFromFields = (fields) => {
  if (!fields.length) return 'Not started'
  const filledFields = fields.filter(hasValue).length
  if (filledFields === fields.length) return 'Completed'
  if (filledFields > 0) return 'In progress'
  return 'Not started'
}

const initialValues = {
  client: '',
  caseReference: '',
  invoiceDate: pakistanToday(),
  dueDate: '',
  feeType: 'Fixed fee',
  currency: 'PKR',
  invoiceNumber: '',
  items: [],
  discountAmount: '',
  taxRate: '0',
  notes: '',
  terms: '',
  paymentMethod: 'Bank transfer',
  accountIban: '',
  bankAccount: null,
  instructions: '',
  amountPaid: '',
  status: 'Unpaid',
}

const DRAFT_STORAGE_PREFIX = 'legal-world:invoice-draft:'

function draftStorageKey(invoiceId) {
  return `${DRAFT_STORAGE_PREFIX}${invoiceId || 'new'}`
}

function validateInvoice(values, totals) {
  if (!values.client) return 'Choose the client to bill.'
  if (!values.invoiceDate) return 'Enter the invoice date.'
  if (!values.dueDate) return 'Enter the payment due date.'
  if (values.dueDate < values.invoiceDate) return 'The due date cannot be earlier than the invoice date.'
  if (!values.items.length) return 'Add at least one service line item.'
  const invalidItem = values.items.find((item) => !String(item.description || '').trim() || Number(item.amount) <= 0 || Number(item.quantity || 1) <= 0)
  if (invalidItem) return 'Each service needs a description, a quantity greater than zero, and an amount greater than zero.'
  if (Number(values.discountAmount || 0) < 0 || Number(values.discountAmount || 0) > totals.subtotal) return 'Discount must be between zero and the invoice subtotal.'
  if (Number(values.taxRate || 0) < 0 || Number(values.taxRate || 0) > 100) return 'Tax rate must be between 0% and 100%.'
  if (totals.totalAmount <= 0) return 'Invoice total must be greater than zero.'
  const received = Number(values.amountPaid || 0)
  if (received > totals.totalAmount) return `The new total (PKR ${totals.totalAmount.toFixed(2)}) is below payments received (PKR ${received.toFixed(2)}). Correct the payments first.`
  return ''
}

const currencies = {
  PKR: { label: 'Pakistani Rupee', symbol: 'PKR' },
  USD: { label: 'US Dollar', symbol: '$' },
  GBP: { label: 'British Pound', symbol: '£' },
  AED: { label: 'UAE Dirham', symbol: 'AED' },
  SAR: { label: 'Saudi Riyal', symbol: 'SAR' },
  EUR: { label: 'Euro', symbol: '€' },
}

function SectionCard({ id, index, title, status, icon: Icon, isOpen, onToggle, children }) {
  return (
    <section className={`case-card client-accordion add-case-ref-accordion ${isOpen ? 'is-open' : ''}`} id={id}>
      <button aria-expanded={isOpen} className="client-accordion-head" onClick={onToggle} type="button">
        <span className="case-card-title"><span><Icon size={18} /></span><div><h2>{index}. {title}</h2><p>{status}</p></div></span>
        <span className="add-case-section-actions"><small className={status === 'Completed' ? 'is-complete' : status === 'In progress' ? 'is-active' : status === 'Needs attention' ? 'is-warning' : ''}>{status}</small><ChevronDown size={18} /></span>
      </button>
      {isOpen && <div className="client-accordion-body">{children}</div>}
    </section>
  )
}

// Round to 2 decimals, half up, the way the server rounds invoice amounts.
// toPrecision first removes binary noise (1.005 * 100 = 100.49999…).
function toTwoDecimal(value) {
  const num = Number(value)
  if (!Number.isFinite(num)) return 0
  const rounded = Math.sign(num) * Math.round(Number(Math.abs(num * 100).toPrecision(15))) / 100
  return rounded === 0 ? 0 : rounded
}

// Same steps as Invoice.calculate_totals on the server: each line, the tax
// and the total are rounded to 2 decimals.
function calculateInvoiceTotals(items, discountValue, taxRateValue) {
  // Invalid inputs remain visible in the form but never produce impossible
  // negative values in the live preview.
  const subtotal = toTwoDecimal(items.reduce((acc, item) => {
    const quantity = toTwoDecimal(item.quantity || 0)
    const amount = toTwoDecimal(item.amount || 0)
    return acc + (quantity > 0 && amount > 0 ? toTwoDecimal(quantity * amount) : 0)
  }, 0))
  const discountAmount = Math.min(Math.max(toTwoDecimal(discountValue), 0), subtotal)
  const taxRate = Math.min(Math.max(toTwoDecimal(taxRateValue), 0), 100)
  const taxAmount = Math.max(toTwoDecimal(((subtotal - discountAmount) * taxRate) / 100), 0)
  const totalAmount = Math.max(toTwoDecimal(subtotal - discountAmount + taxAmount), 0)
  return { subtotal, discountAmount, taxRate, taxAmount, totalAmount }
}

function moneyFormat(value, currency = 'PKR') {
  return formatMoney(value, currencies[currency] ? currency : 'PKR')
}

function amountFormat(value, currency = 'PKR') {
  return moneyFormat(value, currency)
}

function displayDate(value) {
  return formatDate(value, '--')
}

function normalizePayload(values) {
  const parsedItems = (values.items || []).map((item) => ({
    description: item.description || 'Service',
    quantity: toTwoDecimal(item.quantity || 1),
    amount: toTwoDecimal(item.amount || 0),
  }))
  const { subtotal, discountAmount, taxRate, taxAmount, totalAmount } = calculateInvoiceTotals(parsedItems, values.discountAmount, values.taxRate)

  return {
    client: Number(values.client),
    case_reference: values.caseReference,
    invoice_date: values.invoiceDate,
    due_date: values.dueDate,
    currency: values.currency || 'PKR',
    subtotal,
    discount_amount: discountAmount,
    tax_rate: taxRate,
    tax_amount: toTwoDecimal(taxAmount),
    total_amount: toTwoDecimal(totalAmount),
    paid_amount: toTwoDecimal(values.amountPaid),
    ...(values.status ? { status: values.status } : {}),
    notes: values.notes,
    bank_account_id: values.bankAccount ? Number(values.bankAccount) : null,
    terms: [
      values.paymentMethod ? `Payment method: ${values.paymentMethod}` : '',
      values.accountIban ? `Account/IBAN: ${values.accountIban}` : '',
      values.instructions ? `Instructions: ${values.instructions}` : '',
      values.terms,
    ].filter(Boolean).join('\n'),
    items: parsedItems,
  }
}

function mapInvoiceToValues(data) {
  const items = Array.isArray(data.items) && data.items.length > 0
    ? data.items.map((item) => ({
      id: item.id,
      description: item.description || '',
      amount: item.unit_price || item.amount || '',
      quantity: String(item.quantity || 1),
    }))
    : [{ id: Date.now(), description: '', amount: '', quantity: '1' }]

  return {
    client: data.client ? String(data.client) : '',
    caseReference: data.case_reference || '',
    invoiceDate: data.invoice_date || '',
    dueDate: data.due_date || '',
    feeType: 'Fixed fee',
    currency: data.currency || 'PKR',
    invoiceNumber: data.invoice_number || '',
    items,
    discountAmount: String(data.discount_amount || ''),
    taxRate: String(data.tax_rate || '0'),
    notes: data.notes || '',
    terms: data.terms || '',
    paymentMethod: 'Bank transfer',
    accountIban: data.bank_account?.iban_number || data.bank_account?.account_number || '',
    bankAccount: data.bank_account?.id ? String(data.bank_account.id) : '',
    instructions: '',
    amountPaid: String(data.paid_amount || ''),
    status: data.status || 'Unpaid',
  }
}

function parseTermFromText(terms = '') {
  if (!terms) return { paymentMethod: 'Bank transfer', accountIban: '', instructions: '' }
  const lines = String(terms || '').split('\n').map((line) => line.trim()).filter(Boolean)
  let paymentMethod = 'Bank transfer'
  let accountIban = ''
  let instructions = ''
  const remaining = []

  lines.forEach((line) => {
    if (/^payment method:/i.test(line)) {
      paymentMethod = line.replace(/^payment method:/i, '').trim() || paymentMethod
    } else if (/^(account(?:\/iban)?|iban):/i.test(line)) {
      accountIban = line.replace(/^(account(?:\/iban)?|iban):/i, '').trim()
    } else if (/^instructions:/i.test(line)) {
      instructions = line.replace(/^instructions:/i, '').trim()
    } else {
      remaining.push(line)
    }
  })

  return {
    paymentMethod,
    accountIban,
    instructions,
    terms: remaining.join('\n'),
  }
}

function CreateInvoice() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const formRef = useRef(null)
  const saveLockRef = useRef(false)

  const invoiceId = searchParams.get('invoiceId')
  const preselectedClientId = searchParams.get('clientId')
  const readonly = searchParams.get('readonly') === '1'
  const isEdit = Boolean(invoiceId)

  const [clients, setClients] = useState([])
  const [clientCases, setClientCases] = useState([])
  const [flow, setFlow] = useState('idle')
  const [openSection, setOpenSection] = useState('invoice-details')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [loading, setLoading] = useState(false)
  const [loadingInvoice, setLoadingInvoice] = useState(false)
  const [error, setError] = useState('')
  const [clientsError, setClientsError] = useState('')
  const [initialValuesState, setInitialValuesState] = useState(initialValues)
  const [formData, setFormData] = useState(initialValues)
  const [editingServiceId, setEditingServiceId] = useState(null)
  const [bankAccounts, setBankAccounts] = useState([])
  const [reminders, setReminders] = useState([])
  const [draftStatus, setDraftStatus] = useState('')
  const [editedThisVisit, setEditedThisVisit] = useState(false)
  const [successDetail, setSuccessDetail] = useState('')
  const [invoiceSettings, setInvoiceSettings] = useState({})
  const [previewLogoFailed, setPreviewLogoFailed] = useState(false)
  const [exchangeRate, setExchangeRate] = useState(null)
  const [exchangeRateError, setExchangeRateError] = useState('')
  const previewFirmName = invoiceSettings.chamber_name || invoiceSettings.law_firm_name || 'Legal World'
  const previewFirmContact = [invoiceSettings.chamber_email || invoiceSettings.law_firm_email, invoiceSettings.chamber_phone || invoiceSettings.law_firm_phone].filter(Boolean).join(' · ') || 'Professional legal services'

  const title = isEdit ? (readonly ? 'Invoice Details' : 'Edit Invoice') : 'Create New Invoice'
  const paidLocked = isEdit && formData.status === 'Paid'
  const calculatedTotals = useMemo(() => {
    const { subtotal, discountAmount, taxAmount, totalAmount } = calculateInvoiceTotals(formData.items, formData.discountAmount, formData.taxRate)
    return { subtotal, discountAmount, taxAmount, totalAmount }
  }, [formData.items, formData.discountAmount, formData.taxRate])
  const hasIncompleteService = formData.items.some((item) => !String(item.description || '').trim() || Number(item.amount) <= 0 || Number(item.quantity || 1) <= 0)
  const invalidServiceItems = formData.items.filter((item) => !String(item.description || '').trim() || Number(item.amount) <= 0 || Number(item.quantity || 1) <= 0)
  const discountValue = Number(formData.discountAmount || 0)
  const taxRateValue = Number(formData.taxRate || 0)
  const discountInvalid = !Number.isFinite(discountValue) || discountValue < 0 || discountValue > calculatedTotals.subtotal
  const taxRateInvalid = !Number.isFinite(taxRateValue) || taxRateValue < 0 || taxRateValue > 100
  const financialInputsValid = invalidServiceItems.length === 0 && !discountInvalid && !taxRateInvalid
  const [lastValidTotals, setLastValidTotals] = useState({ subtotal: 0, discountAmount: 0, taxAmount: 0, totalAmount: 0 })
  const totals = financialInputsValid ? calculatedTotals : lastValidTotals
  const pkrEquivalent = useMemo(() => totals.totalAmount * Number(exchangeRate?.rate || 0), [exchangeRate?.rate, totals.totalAmount])

  // Invalid values must remain visible for correction, but must not turn the
  // preview into an impossible invoice. Preserve the last financially valid
  // calculation until the lawyer fixes the field.
  useEffect(() => {
    if (financialInputsValid) setLastValidTotals(calculatedTotals)
  }, [calculatedTotals, financialInputsValid])

  const sectionStatuses = useMemo(() => {
    const statuses = {
      'invoice-details': statusFromFields([
        formData.client,
        formData.invoiceDate,
        formData.dueDate,
        formData.caseReference,
        formData.status,
        formData.feeType,
        formData.currency,
      ]),
      'invoice-services': invalidServiceItems.length ? 'Needs attention' : statusFromFields(formData.items.flatMap((item) => [item.description, item.quantity, item.amount])),
      'invoice-summary': discountInvalid || taxRateInvalid ? 'Needs attention' : statusFromFields([formData.taxRate, formData.discountAmount]),
      'invoice-payment': statusFromFields([
        formData.accountIban,
        formData.instructions,
      ]),
      'invoice-reminders': reminders.length ? 'Completed' : 'Not started',
    }
    const previewStatuses = Object.values(statuses)
    statuses['invoice-preview'] = previewStatuses.includes('Needs attention') ? 'Needs attention' : previewStatuses.every((status) => status === 'Completed')
      ? 'Completed'
      : previewStatuses.some((status) => status !== 'Not started')
        ? 'In progress'
        : 'Not started'
    return statuses
  }, [formData, reminders.length])

  const hasUnsavedChanges = editedThisVisit

  const saveDraftLocally = (message = 'Draft saved on this device.') => {
    if (readonly) return
    try {
      localStorage.setItem(draftStorageKey(invoiceId), JSON.stringify({ savedAt: new Date().toISOString(), values: formData }))
      setDraftStatus(message)
    } catch {
      setDraftStatus('Your browser could not save this draft locally.')
    }
  }

  useEffect(() => {
    let active = true
    const loadClients = async () => {
      setClientsError('')
      try {
        const response = await fetchClients({ page_size: 1000 })
        if (!active) return
        setClients(response.items || [])
      } catch (errorValue) {
        if (!active) return
        setClientsError(errorValue.message || 'Unable to load clients.')
      }
    }

    loadClients()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (isEdit || !preselectedClientId || !clients.length) return
    const client = clients.find((item) => String(item.id) === String(preselectedClientId))
    if (!client) return
    const suggestedAmount = Number(client.opening_retainer || 0) > 0 && Number(client.outstanding_balance || 0) <= 0
      ? String(client.opening_retainer)
      : ''
    setFormData((current) => ({
      ...current,
      client: String(client.id),
      feeType: client.billing_type || current.feeType,
      items: current.items.map((item, index) => index === 0 ? {
        ...item,
        description: item.description || `${client.billing_type || 'Legal'} services`,
        amount: item.amount || suggestedAmount,
      } : item),
      notes: current.notes || [client.address, client.city, client.phone, client.email].filter(Boolean).join(' · '),
    }))
  }, [clients, isEdit, preselectedClientId])

  useEffect(() => {
    if (!formData.client) {
      setClientCases([])
      return
    }
    fetch(`${baseUrl}/case-management/cases/?client=${formData.client}`, { headers: { Authorization: `Bearer ${isLoggedIn()}` } })
      .then((response) => response.json())
      .then((data) => setClientCases(Array.isArray(data) ? data : data.results || []))
      .catch(() => setClientCases([]))
  }, [formData.client])

  useEffect(() => {
    let active = true
    if (isEdit) return
    fetchInvoiceSettings().then((settings) => {
      if (!active) return
      setInvoiceSettings(settings || {})
      const paymentDueDays = Number(settings.payment_due_days || 7)
      const dueDate = new Date()
      dueDate.setDate(dueDate.getDate() + paymentDueDays)
      setFormData((current) => ({
        ...current,
        currency: settings.currency || 'PKR',
        taxRate: settings.default_tax === '' || settings.default_tax === null || settings.default_tax === undefined ? '0.00' : settings.default_tax,
        dueDate: dueDate.toISOString().slice(0, 10),
        instructions: settings.payment_note || current.instructions,
      }))
    }).catch(() => {})
    return () => { active = false }
  }, [isEdit])

  useEffect(() => {
    let active = true
    fetchInvoiceSettings().then((settings) => {
      if (!active) return
      setInvoiceSettings(settings || {})
      const accounts = Array.isArray(settings.bank_accounts) && settings.bank_accounts.length > 0
        ? settings.bank_accounts
        : (settings.bank_name || settings.account_holder_name || settings.iban_number || settings.account_number)
          ? [{ bank_name: settings.bank_name || '', account_holder_name: settings.account_holder_name || '', iban_number: settings.iban_number || '', account_number: settings.account_number || '' }]
          : []
      setBankAccounts(accounts)
      const primaryAccount = accounts.find((account) => account.is_default) || accounts[0]
      if (!isEdit && primaryAccount) {
        setFormData((current) => current.bankAccount ? current : {
          ...current,
          bankAccount: primaryAccount.id ? String(primaryAccount.id) : '',
          accountIban: primaryAccount.iban_number || primaryAccount.account_number || '',
        })
      }
    }).catch(() => {})
    return () => { active = false }
  }, [isEdit])

  useEffect(() => {
    setPreviewLogoFailed(false)
  }, [invoiceSettings.chamber_logo])

  useEffect(() => {
    let active = true
    if (formData.currency === 'PKR') {
      setExchangeRate({ base: 'PKR', quote: 'PKR', rate: 1, date: '', source: 'PKR' })
      setExchangeRateError('')
      return undefined
    }
    setExchangeRate(null)
    setExchangeRateError('')
    fetchExchangeRate(formData.currency)
      .then((rate) => { if (active) setExchangeRate(rate) })
      .catch((errorValue) => { if (active) setExchangeRateError(errorValue.message || 'Current PKR rate is unavailable.') })
    return () => { active = false }
  }, [formData.currency])

  useEffect(() => {
    let active = true
    if (!isEdit) return

    const loadInvoice = async () => {
      setLoadingInvoice(true)
      setError('')
      try {
        const data = await fetchInvoice(invoiceId)
        if (!active) return
        const next = mapInvoiceToValues(data)
        const parsedTerms = parseTermFromText(next.terms)
        const serverValues = { ...next, ...parsedTerms }
        let restoredValues = serverValues
        try {
          const saved = JSON.parse(localStorage.getItem(draftStorageKey(invoiceId)) || 'null')
          if (saved?.values && saved.savedAt && Date.now() - new Date(saved.savedAt).getTime() < 14 * 24 * 60 * 60 * 1000) {
            restoredValues = { ...serverValues, ...saved.values, items: saved.values.items?.length ? saved.values.items : serverValues.items }
            setDraftStatus(`Restored local draft from ${formatDateTime(saved.savedAt)}.`)
          }
        } catch {
          // Use server values if the local draft cannot be read.
        }
        setReminders(Array.isArray(data.reminders) ? data.reminders : [])
        setFormData(restoredValues)
        setInitialValuesState(restoredValues)
        setEditedThisVisit(false)
        setOpenSection('invoice-details')
      } catch (errorValue) {
        if (!active) return
        setError(errorValue.message || 'Unable to load invoice details.')
      } finally {
        if (active) setLoadingInvoice(false)
      }
    }

    loadInvoice()
    return () => {
      active = false
    }
  }, [invoiceId, isEdit])

  useEffect(() => {
    if (isEdit || readonly) return undefined
    try {
      const saved = JSON.parse(localStorage.getItem(draftStorageKey()) || 'null')
      if (saved?.values && saved.savedAt && Date.now() - new Date(saved.savedAt).getTime() < 14 * 24 * 60 * 60 * 1000) {
        setFormData((current) => ({ ...current, ...saved.values, items: saved.values.items?.length ? saved.values.items : current.items }))
        setDraftStatus(`Restored local draft from ${formatDateTime(saved.savedAt)}.`)
      }
    } catch {
      // A malformed browser draft should never prevent invoice creation.
    }
    return undefined
  }, [isEdit, readonly])

  useEffect(() => {
    if (isEdit || readonly || !hasUnsavedChanges) return undefined
    const timer = window.setTimeout(() => saveDraftLocally('Draft saved automatically on this device.'), 700)
    return () => window.clearTimeout(timer)
  }, [formData, hasUnsavedChanges, isEdit, readonly])

  const markEdited = () => setEditedThisVisit(true)

  const setField = (field, value) => {
    if (paidLocked && field !== 'instructions') return
    markEdited()
    setFormData((current) => ({ ...current, [field]: value }))
  }

  const discardRestoredDraft = () => {
    try {
      localStorage.removeItem(draftStorageKey())
    } catch {
      // Clearing browser storage is optional; reset the visible form either way.
    }
    const primaryAccount = bankAccounts.find((account) => account.is_default) || bankAccounts[0]
    setFormData({
      ...initialValues,
      invoiceDate: pakistanToday(),
      bankAccount: primaryAccount?.id ? String(primaryAccount.id) : '',
      accountIban: primaryAccount?.iban_number || primaryAccount?.account_number || '',
    })
    setEditedThisVisit(false)
    setDraftStatus('')
  }

  const updateItem = (id, field, value) => {
    if (paidLocked) return
    markEdited()
    setFormData((current) => ({
      ...current,
      items: current.items.map((item) => (item.id === id ? { ...item, [field]: value } : item)),
    }))
  }

  const addItem = () => {
    if (paidLocked) return
    markEdited()
    const id = Date.now()
    setFormData((current) => ({
      ...current,
      items: [...current.items, { id, description: '', amount: '', quantity: '1' }],
    }))
    setEditingServiceId(id)
  }

  const removeItem = (id) => {
    if (paidLocked) return
    markEdited()
    setFormData((current) => ({
      ...current,
      items: current.items.filter((item) => item.id !== id),
    }))
    setEditingServiceId((current) => (current === id ? null : current))
  }

  const toggleSection = (section) => setOpenSection((current) => (current === section ? '' : section))
  const jumpToSection = (section) => {
    setOpenSection(section)
    window.requestAnimationFrame(() => document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  const scrollToFirstError = () => {
    formRef.current?.querySelector(':invalid')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const requestLeave = () => {}

  const handleSubmit = (event) => {
    event.preventDefault()
    const validationMessage = validateInvoice(formData, totals)
    if (validationMessage) {
      setError(validationMessage)
      setFlow('idle')
      scrollToFirstError()
      return
    }
    if (!formRef.current?.reportValidity()) {
      setError('Complete all required invoice fields before saving.')
      scrollToFirstError()
      return
    }

    if (isEdit && !editedThisVisit) {
      setError('')
      setSuccessDetail('No changes to save.')
      showSuccessToast('No invoice changes to save.')
      navigate('/billing')
      return
    }

    void saveInvoice().then((savedInvoice) => {
      if (savedInvoice) {
        showSuccessToast(`Invoice ${isEdit ? 'updated' : 'created'} successfully.`)
        navigate('/billing')
      }
    })
  }

  const saveInvoice = async (statusOverride = '') => {
    if (saveLockRef.current) return false
    const validationMessage = validateInvoice(formData, totals)
    if (validationMessage) {
      setError(validationMessage)
      setFlow('idle')
      return false
    }
    saveLockRef.current = true
    setFlow('saving')
    setError('')
    try {
      const status = statusOverride || (isEdit ? '' : 'Unpaid')
      const payload = normalizePayload({ ...formData, status })
      let savedInvoice
      if (isEdit && invoiceId) {
        savedInvoice = await updateInvoice(invoiceId, payload)
      } else {
        savedInvoice = await createInvoice(payload)
      }
      try {
        localStorage.removeItem(draftStorageKey(invoiceId))
      } catch {
        // The server save succeeded even if browser storage is unavailable.
      }
      const savedValues = { ...formData, status: savedInvoice?.status || status || formData.status }
      setFormData(savedValues)
      setInitialValuesState(savedValues)
      setEditedThisVisit(false)
      setDraftStatus('')
      setSuccessDetail(isEdit ? 'The invoice was updated successfully.' : 'Your invoice has been created successfully.')
      setFlow('success')
      return savedInvoice || true
    } catch (errorValue) {
      setFlow('idle')
      const message = errorValue.message || 'Unable to save invoice.'
      if (/invoice date/i.test(message)) setOpenSection('invoice-details')
      setError(message)
      return false
    } finally {
      saveLockRef.current = false
    }
  }

  const saveAsDraft = async () => {
    const savedInvoice = await saveInvoice('Draft')
    if (savedInvoice?.id && !isEdit) {
      navigate(`/billing/new?invoiceId=${savedInvoice.id}`, { replace: true })
    }
  }

  const saveAndLeave = async () => {
    const ok = await saveInvoice()
    if (ok) {
      navigate(leaveTarget ?? '/billing')
    }
  }

  const selectedClient = clients.find((client) => String(client.id) === String(formData.client))
  const selectedBankAccount = bankAccounts.find((account) => String(account.id) === String(formData.bankAccount)) || {}

  return (
    <section className="add-case-page add-case-page--clean add-case-entry-page add-case-reference-page invoice-form-page" aria-label="Create or edit invoice workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, '/billing')} to="/billing"><ArrowLeft size={14} />Back to Billing</Link>
          <h1>{title}</h1>
          <p>Create invoices, add service line items, and share professional billing details with clients.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="CreateInvoice" />
          {!readonly && (!isEdit || formData.status === 'Draft') && <button className="secondary-button" disabled={flow === 'saving'} onClick={saveAsDraft} type="button"><Save size={16} />Save as Draft</button>}
        </div>
      </header>

      <nav className="add-case-progress invoice-small-progress" aria-label="Invoice progress">
        {sections.map(([id, title], index) => {
          const status = sectionStatuses[id]
          return <button className={[openSection === id ? 'is-active' : '', status === 'Completed' ? 'is-complete' : ''].filter(Boolean).join(' ')} key={id} onClick={() => jumpToSection(id)} type="button">
            <span>{status === 'Completed' ? <CheckCircle2 size={14} /> : index + 1}</span>
            <strong>{title}</strong>
            <small>{status}</small>
          </button>
        })}
      </nav>

      <section className="case-create-shell">
        {(loadingInvoice || loading) ? (
          <div className="action-modal-backdrop" role="presentation">
            <section className="action-modal" aria-label="Loading invoice form">
              <div className="action-modal-heading">
                <span className="action-modal-icon is-loading"><Loader2 size={21} /></span>
                <div><strong>Loading invoice</strong><p>Please wait while we load invoice details.</p></div>
                <div className="action-loading-bar"><span /></div>
              </div>
            </section>
          </div>
        ) : null}

        <form aria-label="Invoice form" className="case-create-form client-short-form" id="create-invoice-form" ref={formRef} onSubmit={handleSubmit}>
          <div className="invoice-builder">
            <div className="invoice-editor">
          {paidLocked && <div className="invoice-paid-lock-banner" role="status"><CheckCircle2 size={18} /><div><strong>Paid — locked</strong><span>This invoice has been paid. Only Extra Instructions can be updated.</span></div></div>}
          <SectionCard icon={FilePlus2} id="invoice-details" index={1} isOpen={openSection === 'invoice-details'} onToggle={() => toggleSection('invoice-details')} status={sectionStatuses['invoice-details']} title="Invoice Details">
            <div className="form-grid case-form-grid">
              <label><span>Client *</span>
                <select disabled={readonly || paidLocked || loadingInvoice} onChange={(event) => setField('client', event.target.value)} required value={formData.client}>
                  <option value="" disabled>Select client</option>
                  {clients.map((client) => <option key={client.id} value={String(client.id)}>{client.name}</option>)}
                </select>
              </label>
              <label><span>Case (optional)</span><select disabled={readonly || paidLocked || loadingInvoice} onChange={(event) => setField('caseReference', event.target.value)} value={formData.caseReference}><option value="">No case selected</option>{clientCases.map((caseItem) => <option key={caseItem.id} value={caseItem.case_no || caseItem.name}>{caseItem.name} {caseItem.case_number ? `(${caseItem.case_number})` : ''}</option>)}</select></label>
              <label><span>Invoice Date *</span><input disabled={readonly || paidLocked || loadingInvoice} onChange={(event) => setField('invoiceDate', event.target.value)} required type="date" value={formData.invoiceDate} /></label>
              <label><span>Due Date *</span><input disabled={readonly || paidLocked || loadingInvoice} onChange={(event) => setField('dueDate', event.target.value)} required type="date" value={formData.dueDate} /></label>
              {/* <label><span>Status</span>
                <select disabled={readonly || loadingInvoice} onChange={(event) => setField('status', event.target.value)} value={formData.status}>
                  <option>Draft</option>
                  <option>Unpaid</option>
                  <option>Paid</option>
                  <option>Partially Paid</option>
                  <option>Overdue</option>
                </select>
              </label> */}
              {/* <label><span>Fee Arrangement</span><input disabled={readonly || loadingInvoice} onChange={(event) => setField('feeType', event.target.value)} value={formData.feeType} /></label> */}
              <label><span>Currency</span>
                <select disabled={readonly || paidLocked || loadingInvoice} onChange={(event) => setField('currency', event.target.value)} value={formData.currency}>
                  {Object.entries(currencies).map(([code, currency]) => <option key={code} value={code}>{code} - {currency.label}</option>)}
                </select>
              </label>
            </div>
          </SectionCard>

          <SectionCard icon={ReceiptText} id="invoice-services" index={2} isOpen={openSection === 'invoice-services'} onToggle={() => toggleSection('invoice-services')} status={sectionStatuses['invoice-services']} title="Services & Charges">
            {!formData.items.length && <p className="invoice-services-empty">No services added yet</p>}
            {formData.items.length > 0 && <div className={`invoice-services-table ${readonly || paidLocked ? 'is-readonly' : ''}`}>
              <div className="invoice-services-table-head" role="row">
                <span>#</span><span>Description</span><span>Qty</span><span>Rate ({formData.currency})</span><span>Amount ({formData.currency})</span>{!readonly && <span>Action</span>}
              </div>
              {formData.items.map((item, index) => (
                <div className={`invoice-services-table-row ${editingServiceId === item.id ? 'is-editing' : ''}`} key={item.id} role="row">
                  <span className="invoice-service-number">{index + 1}</span>
                  {editingServiceId === item.id && !readonly && !paidLocked ? <label className="invoice-service-description"><span className="sr-only">Service description</span><input autoFocus disabled={loadingInvoice} id={`invoice-service-${item.id}`} onChange={(event) => updateItem(item.id, 'description', event.target.value)} placeholder="Consultation / drafting / appearance" value={item.description} /></label> : <span className="invoice-service-text">{item.description || 'Untitled service'}</span>}
                  {editingServiceId === item.id && !readonly && !paidLocked ? <label className="invoice-service-quantity"><span className="sr-only">Quantity or hours</span><input aria-invalid={Number(item.quantity || 0) <= 0} disabled={loadingInvoice} min="0.01" onChange={(event) => updateItem(item.id, 'quantity', event.target.value)} placeholder="1" step="0.01" type="number" value={item.quantity} /></label> : <span className="invoice-service-quantity-value">{toTwoDecimal(item.quantity || 0)}</span>}
                  {editingServiceId === item.id && !readonly && !paidLocked ? <label className="invoice-service-amount"><span className="sr-only">Rate per unit</span><input aria-invalid={Number(item.amount) <= 0} disabled={loadingInvoice} min="0.01" onChange={(event) => updateItem(item.id, 'amount', event.target.value)} placeholder="0" step="0.01" type="number" value={item.amount} />{Number(item.amount) <= 0 && <small className="invoice-inline-error">Enter a rate greater than zero.</small>}</label> : <span className="invoice-service-value">{amountFormat(Math.max(Number(item.amount) || 0, 0), formData.currency)}</span>}
                  <strong className="invoice-service-total">{amountFormat(Math.max(toTwoDecimal(item.quantity || 0) * toTwoDecimal(item.amount || 0), 0), formData.currency)}</strong>
                  {!readonly && !paidLocked && <div className="invoice-service-actions">
                    <button aria-label={`Edit service ${index + 1}`} className="icon-button" disabled={loadingInvoice} onClick={() => setEditingServiceId(item.id)} type="button"><Pencil size={17} /></button>
                    <button aria-label={`Remove service ${index + 1}`} className="icon-button invoice-service-delete" disabled={loadingInvoice} onClick={() => removeItem(item.id)} type="button"><Trash2 size={17} /></button>
                  </div>}
                </div>
              ))}
            </div>}
            {!readonly && !paidLocked && (
              <button className="secondary-button invoice-add-service" disabled={loadingInvoice || hasIncompleteService} onClick={addItem} type="button"><Plus size={17} /> Add Service</button>
            )}
          </SectionCard>

          <SectionCard icon={ReceiptText} id="invoice-summary" index={3} isOpen={openSection === 'invoice-summary'} onToggle={() => toggleSection('invoice-summary')} status={sectionStatuses['invoice-summary']} title="Additional Charges (Optional)">
            <div className="additional-charges">
              {/* <div className="additional-charges-heading">
                <div><h3>Optional adjustments</h3><p>Add discounts, taxes or other charges.</p></div>
                <span className="additional-charges-status add-case-section-actions"><small className={sectionStatuses['invoice-summary'] === 'Completed' ? 'is-complete' : sectionStatuses['invoice-summary'] === 'In progress' ? 'is-active' : ''}>{sectionStatuses['invoice-summary']}</small></span>
              </div> */}
              <div className="form-grid case-form-grid additional-charges-fields">
                <label><span>Discount ({formData.currency})</span><input aria-invalid={discountInvalid} disabled={readonly || paidLocked || loadingInvoice} max={Math.max(calculatedTotals.subtotal, 0)} min="0" onChange={(event) => setField('discountAmount', event.target.value)} placeholder="0" step="0.01" type="number" value={formData.discountAmount} />{discountInvalid && <small className="invoice-inline-error">Discount must be between 0 and {moneyFormat(totals.subtotal, formData.currency)}.</small>}</label>
                <label><span>Tax Rate (%)</span><input aria-invalid={taxRateInvalid} disabled={readonly || paidLocked || loadingInvoice} max="100" min="0" onChange={(event) => setField('taxRate', event.target.value)} placeholder="0.00" step="0.01" type="number" value={formData.taxRate} />{taxRateInvalid && <small className="invoice-inline-error">Tax rate must be between 0% and 100%.</small>}</label>
                <label><span>Tax Amount ({formData.currency})</span><input disabled readOnly type="text" value={amountFormat(totals.taxAmount, formData.currency)} /></label>
              </div>
            </div>
          </SectionCard>

          <SectionCard icon={Send} id="invoice-payment" index={4} isOpen={openSection === 'invoice-payment'} onToggle={() => toggleSection('invoice-payment')} status={sectionStatuses['invoice-payment']} title="Payment Instructions">
            <div className="form-grid case-form-grid">
              <label><span>Bank Account</span>
                <select disabled={readonly || paidLocked || loadingInvoice || bankAccounts.length === 0} onChange={(event) => {
                  const account = bankAccounts.find((item) => String(item.id) === event.target.value)
                  markEdited()
                  setFormData((current) => ({ ...current, accountIban: account ? (account.iban_number || account.account_number || '') : '', bankAccount: event.target.value }))
                }} value={formData.bankAccount}>
                  <option value="">{bankAccounts.length === 0 ? 'No bank accounts configured' : 'Select bank account'}</option>
                  {bankAccounts.map((account, index) => {
                    const accountValue = String(account.id)
                    const accountLabel = [account.bank_name, account.account_holder_name, account.account_number].filter(Boolean).join(' · ') || `Bank account ${index + 1}`
                    return <option key={`${accountValue}-${index}`} value={accountValue}>{accountLabel}</option>
                  })}
                </select>
              </label>
              <label><span>Extra Instructions</span><textarea disabled={readonly || loadingInvoice} onChange={(event) => setField('instructions', event.target.value)} placeholder="Optional instructions" value={formData.instructions} /></label>
            </div>
          </SectionCard>

          {readonly && <SectionCard icon={History} id="invoice-reminders" index={5} isOpen={openSection === 'invoice-reminders'} onToggle={() => toggleSection('invoice-reminders')} status={sectionStatuses['invoice-reminders']} title="Reminder History">
            <div className="invoice-reminder-history">
              {reminders.length ? <div className="invoice-reminder-table" role="table" aria-label="Invoice reminder history">
                <div className="invoice-reminder-row invoice-reminder-head" role="row"><span>Sent on</span><span>Method</span><span>Message</span><span>Sent by</span></div>
                {reminders.map((reminder) => <div className="invoice-reminder-row" key={reminder.id} role="row"><span>{reminder.sent_at ? formatDateTime(reminder.sent_at) : '--'}</span><span>{reminder.channel || '--'}</span><span>{reminder.message || 'Payment reminder sent.'}</span><span>{reminder.sent_by_name || '--'}</span></div>)}
              </div> : <div className="invoice-reminder-empty"><History size={20} /><div><strong>No reminders sent yet</strong><p>Sent payment reminders for this invoice will appear here.</p></div></div>}
            </div>
          </SectionCard>}

            </div>

            <aside className="invoice-live-preview">
              <SectionCard icon={ReceiptText} id="invoice-preview" index={readonly ? 6 : 5} isOpen onToggle={() => {}} status={sectionStatuses['invoice-preview']} title="Preview">
                <div className="invoice-paper-preview">
                  <header className="invoice-paper-head">
                    <div className="invoice-paper-brand">
                      <div className="invoice-paper-logo-tile">
                        {invoiceSettings.chamber_logo && !previewLogoFailed
                          ? <img alt="Issuing workspace logo" className="invoice-paper-logo" onError={() => setPreviewLogoFailed(true)} src={invoiceSettings.chamber_logo} />
                          : <Scale aria-hidden="true" size={25} />}
                      </div>
                      <div>
                        <strong>{previewFirmName}</strong>
                        <small>{invoiceSettings.chamber_email || invoiceSettings.law_firm_email || previewFirmContact}</small>
                        {(invoiceSettings.chamber_phone || invoiceSettings.law_firm_phone) && <small>{invoiceSettings.chamber_phone || invoiceSettings.law_firm_phone}</small>}
                      </div>
                    </div>
                    <div className="invoice-paper-meta">
                      <div className="invoice-paper-title"><b>INVOICE</b><span>{formData.status || 'Draft'}</span></div>
                      <div className="invoice-paper-dates">
                        {isEdit && formData.invoiceNumber && <span><em>Invoice No.</em><strong>{formData.invoiceNumber}</strong></span>}
                        <span><em>Invoice Date</em><strong>{displayDate(formData.invoiceDate)}</strong></span>
                        <span><em>Due Date</em><strong>{displayDate(formData.dueDate)}</strong></span>
                      </div>
                    </div>
                  </header>
                  <div className="invoice-paper-parties"><div><span>Bill to</span><strong>{selectedClient?.name || 'Client name'}</strong>{(selectedClient?.city || selectedClient?.province) && <small>{[selectedClient.city, selectedClient.province].filter(Boolean).join(', ')}</small>}<small>{selectedClient?.email || 'Client email'}</small><small>{selectedClient?.phone || 'Client phone'}</small></div><div><span>Matter</span><strong>{formData.caseReference || 'No case selected'}</strong><small>{formData.status || 'Draft'}</small></div></div>
                  <div className="invoice-paper-lines"><div className="invoice-paper-line-head"><span>#</span><span>Description</span><span>Qty</span><span>Rate</span><span>Amount ({formData.currency})</span></div>{formData.items.map((item, index) => <div className="invoice-paper-line" key={item.id}><span>{index + 1}</span><span>{item.description || 'Untitled service'}</span><span>{toTwoDecimal(item.quantity || 0)}</span><span>{amountFormat(Math.max(toTwoDecimal(item.amount || 0), 0), formData.currency)}</span><strong>{amountFormat(Math.max(toTwoDecimal(item.quantity || 0) * toTwoDecimal(item.amount || 0), 0), formData.currency)}</strong></div>)}</div>
                  <div className="invoice-paper-totals"><div><span>Subtotal</span><strong>{moneyFormat(totals.subtotal, formData.currency)}</strong></div><div><span>Discount</span><strong>{moneyFormat(totals.discountAmount, formData.currency)}</strong></div><div><span>Tax ({new Intl.NumberFormat('en-PK', { maximumFractionDigits: 2 }).format(toTwoDecimal(formData.taxRate))}%)</span><strong>{moneyFormat(totals.taxAmount, formData.currency)}</strong></div><div className="is-total"><span>Total Amount</span><strong>{moneyFormat(totals.totalAmount, formData.currency)}</strong>{formData.currency !== 'PKR' && <small title={exchangeRate ? `1 ${formData.currency} = ${Number(exchangeRate.rate).toFixed(4)} PKR${exchangeRate.date ? ` on ${exchangeRate.date}` : ''}` : ''}>{exchangeRate ? `PKR equivalent: ${moneyFormat(pkrEquivalent, 'PKR')}` : exchangeRateError || 'Loading current PKR rate…'}</small>}</div></div>
                  <section className="invoice-paper-payment"><strong>Payment Instructions</strong><div><span>Account title</span><b>{selectedBankAccount.account_holder_name || '--'}</b></div><div><span>Bank name</span><b>{selectedBankAccount.bank_name || '--'}</b></div><div><span>IBAN / Account</span><b>{selectedBankAccount.iban_number || selectedBankAccount.account_number || formData.accountIban || '--'}</b></div><p>{formData.instructions || 'Please use the account details above and include your invoice number as the payment reference.'}</p></section>
                </div>
              </SectionCard>
              <div className="invoice-preview-total"><span>Invoice Total</span><strong>{moneyFormat(totals.totalAmount, formData.currency)}</strong>{formData.currency !== 'PKR' && <small>{exchangeRate ? `PKR equivalent: ${moneyFormat(pkrEquivalent, 'PKR')} · ${exchangeRate.source || 'Current rate'}` : exchangeRateError || 'Loading current PKR rate…'}</small>}</div>
            </aside>
          </div>
        </form>
      </section>

      <footer className="client-sticky-footer add-case-reference-footer">
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/billing')} to="/billing"><ArrowLeft size={15} />Back</Link>
        <span>
          <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/billing')} to="/billing">Cancel</Link>
          {!readonly && <button className="primary-button local-action-flow" disabled={flow === 'saving'} form="create-invoice-form" type="submit">{paidLocked ? <><Save size={16} />Save Instructions <ArrowRight size={16} /></> : isEdit ? <><Save size={16} />Update Invoice <ArrowRight size={16} /></> : <><Save size={16} />Create Invoice <ArrowRight size={16} /></>}</button>}
        </span>
      </footer>

      {clientsError ? <div role="status" className="action-toast"><AlertTriangle size={16} />{clientsError}</div> : null}
      {error ? <div role="status" className="action-toast"><AlertTriangle size={16} />{error}</div> : null}
      {draftStatus ? <div aria-live="polite" className="action-toast invoice-draft-notice" role="status"><Save size={16} /><span>{draftStatus}</span>{draftStatus.startsWith('Restored') && <button onClick={discardRestoredDraft} type="button">Discard draft</button>}</div> : null}

      {flow !== 'idle' && !loading && !loadingInvoice && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Invoice action status" aria-modal="true" role="dialog">
            {flow === 'confirm' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><CircleHelp size={21} /></span>
                  <div>
                    <strong>{isEdit ? 'Update Invoice?' : 'Create Invoice?'}</strong>
                    <p>Please confirm that invoice information is correct before saving.</p>
                  </div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button>
                  <button className="primary-button local-action-flow" disabled={flow === 'saving'} onClick={() => saveInvoice()} type="button">{isEdit ? 'Update Invoice' : 'Create Invoice'}</button>
                </div>
              </>
            )}
            {flow === 'saving' && (
              <div className="action-modal-heading">
                <span className="action-modal-icon is-loading"><Loader2 size={21} /></span>
                <div>
                  <strong>{isEdit ? 'Updating Invoice...' : 'Creating Invoice...'}</strong>
                  <p>Please wait while Legal World saves the invoice.</p>
                </div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div>
                    <strong>{isEdit ? (successDetail === 'No changes to save.' ? 'No Changes' : 'Invoice Updated') : 'Invoice Created'}</strong>
                    <p>{successDetail}</p>
                  </div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Close</button>
                  <Link className="secondary-button local-action-flow" to="/billing">Open Billing</Link>
                  <button className="primary-button local-action-flow" onClick={() => { setOpenSection('invoice-details'); setFlow('idle'); setEditedThisVisit(false); setFormData(initialValuesState); }} type="button">New Invoice</button>
                </div>
              </>
            )}
            {flow === 'leave' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span>
                  <div>
                    <strong>Unsaved Invoice Changes</strong>
                    <p>You have unsaved invoice changes. Save before leaving?</p>
                  </div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button>
                  <button className="secondary-button local-action-flow" onClick={() => navigate(leaveTarget ?? '/billing')} type="button">Leave Without Saving</button>
                  <button className="primary-button local-action-flow" onClick={saveAndLeave} type="button">Save & Leave</button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </section>
  )
}

export default CreateInvoice
