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
  Send,
  Trash2,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'
import { fetchClients } from '../../services/clientService'
import { createInvoice, fetchInvoice, fetchInvoiceSettings, updateInvoice } from '../../services/billingService'
import { baseUrl, isLoggedIn } from '../../@utils/constants'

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
  invoiceDate: '',
  dueDate: '',
  feeType: 'Fixed fee',
  currency: 'PKR',
  invoiceNumber: '',
  items: [{ id: 1, description: '', amount: '', quantity: '1' }],
  discountAmount: '',
  taxRate: '0',
  notes: '',
  terms: '',
  paymentMethod: 'Bank transfer',
  accountIban: '',
  bankAccount: null,
  instructions: '',
  amountPaid: '',
  status: 'Draft',
}

function SectionCard({ id, index, title, status, icon: Icon, isOpen, onToggle, children }) {
  return (
    <section className={`case-card client-accordion add-case-ref-accordion ${isOpen ? 'is-open' : ''}`} id={id}>
      <button aria-expanded={isOpen} className="client-accordion-head" onClick={onToggle} type="button">
        <span className="case-card-title"><span><Icon size={18} /></span><div><h2>{index}. {title}</h2><p>{status}</p></div></span>
        <span className="add-case-section-actions"><small className={status === 'Completed' ? 'is-complete' : status === 'In progress' ? 'is-active' : ''}>{status}</small><ChevronDown size={18} /></span>
      </button>
      {isOpen && <div className="client-accordion-body">{children}</div>}
    </section>
  )
}

function toTwoDecimal(value) {
  const num = Number(value)
  if (Number.isNaN(num)) return 0
  return Number(num.toFixed(2))
}

function moneyFormat(value, currency = 'PKR') {
  const num = Number(value || 0)
  if (Number.isNaN(num)) return `${currency} 0`
  return `${currency} ${new Intl.NumberFormat('en-PK').format(num)}`
}

function amountFormat(value) {
  return new Intl.NumberFormat('en-PK', { maximumFractionDigits: 2 }).format(toTwoDecimal(value))
}

function displayDate(value) {
  if (!value) return '--'
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en-PK', { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
}

function normalizePayload(values) {
  const parsedItems = (values.items || []).map((item) => ({
    description: item.description || 'Service',
    quantity: toTwoDecimal(item.quantity || 1),
    amount: toTwoDecimal(item.amount || 0),
  }))
  const subtotal = parsedItems.reduce((acc, item) => acc + (item.quantity || 0) * (item.amount || 0), 0)
  const discountAmount = toTwoDecimal(values.discountAmount)
  const taxRate = toTwoDecimal(values.taxRate)
  const taxAmount = ((subtotal - discountAmount) * taxRate) / 100
  const totalAmount = Math.max(subtotal - discountAmount + taxAmount, 0)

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
    status: values.status || 'Draft',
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
    status: data.status || 'Draft',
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

  const title = isEdit ? (readonly ? 'Invoice Details' : 'Edit Invoice') : 'Create New Invoice'
  const totals = useMemo(() => {
    const subtotal = formData.items.reduce((acc, item) => acc + toTwoDecimal(item.quantity || 0) * toTwoDecimal(item.amount || 0), 0)
    const discountAmount = toTwoDecimal(formData.discountAmount)
    const taxRate = toTwoDecimal(formData.taxRate)
    const taxAmount = ((subtotal - discountAmount) * taxRate) / 100
    const totalAmount = Math.max(subtotal - discountAmount + taxAmount, 0)
    return { subtotal, discountAmount, taxAmount, totalAmount }
  }, [formData.items, formData.discountAmount, formData.taxRate])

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
      'invoice-services': statusFromFields(
        formData.items.flatMap((item) => [item.description, item.quantity, item.amount]),
      ),
      'invoice-summary': statusFromFields([formData.taxRate, formData.discountAmount]),
      'invoice-payment': statusFromFields([
        formData.accountIban,
        formData.instructions,
      ]),
      'invoice-reminders': reminders.length ? 'Completed' : 'Not started',
    }
    const previewStatuses = Object.values(statuses)
    statuses['invoice-preview'] = previewStatuses.every((status) => status === 'Completed')
      ? 'Completed'
      : previewStatuses.some((status) => status !== 'Not started')
        ? 'In progress'
        : 'Not started'
    return statuses
  }, [formData, reminders.length])

  const hasUnsavedChanges = useMemo(() => JSON.stringify(formData) !== JSON.stringify(initialValuesState), [formData, initialValuesState])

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
      const accounts = Array.isArray(settings.bank_accounts) && settings.bank_accounts.length > 0
        ? settings.bank_accounts
        : (settings.bank_name || settings.account_holder_name || settings.iban_number || settings.account_number)
          ? [{ bank_name: settings.bank_name || '', account_holder_name: settings.account_holder_name || '', iban_number: settings.iban_number || '', account_number: settings.account_number || '' }]
          : []
      setBankAccounts(accounts)
    }).catch(() => {})
    return () => { active = false }
  }, [isEdit])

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
        setReminders(Array.isArray(data.reminders) ? data.reminders : [])
        setFormData({ ...next, ...parsedTerms })
        setInitialValuesState({ ...next, ...parsedTerms })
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

  const setField = (field, value) => {
    setFormData((current) => ({ ...current, [field]: value }))
  }

  const updateItem = (id, field, value) => {
    setFormData((current) => ({
      ...current,
      items: current.items.map((item) => (item.id === id ? { ...item, [field]: value } : item)),
    }))
  }

  const addItem = () => {
    const id = Date.now()
    setFormData((current) => ({
      ...current,
      items: [...current.items, { id, description: '', amount: '', quantity: '1' }],
    }))
    setEditingServiceId(id)
  }

  const removeItem = (id) => {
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

  const requestLeave = (event, target) => {
    if (readonly || !hasUnsavedChanges) return
    event.preventDefault()
    setLeaveTarget(target)
    setFlow('leave')
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!formRef.current?.reportValidity()) {
      scrollToFirstError()
      return
    }

    if (hasUnsavedChanges === false && isEdit) {
      setFlow('success')
      return
    }

    setFlow('confirm')
  }

  const saveInvoice = async () => {
    setFlow('saving')
    setError('')
    try {
      const payload = normalizePayload(formData)
      if (isEdit && invoiceId) {
        await updateInvoice(invoiceId, payload)
      } else {
        await createInvoice(payload)
      }
      setFlow('success')
      return true
    } catch (errorValue) {
      setFlow('idle')
      const message = errorValue.message || 'Unable to save invoice.'
      if (/invoice date/i.test(message)) setOpenSection('invoice-details')
      setError(message)
      return false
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
          <SectionCard icon={FilePlus2} id="invoice-details" index={1} isOpen={openSection === 'invoice-details'} onToggle={() => toggleSection('invoice-details')} status={sectionStatuses['invoice-details']} title="Invoice Details">
            <div className="form-grid case-form-grid">
              <label><span>Client *</span>
                <select disabled={readonly || loadingInvoice} onChange={(event) => setField('client', event.target.value)} required value={formData.client}>
                  <option value="" disabled>Select client</option>
                  {clients.map((client) => <option key={client.id} value={String(client.id)}>{client.name}</option>)}
                </select>
              </label>
              <label><span>Case (optional)</span><select disabled={readonly || loadingInvoice} onChange={(event) => setField('caseReference', event.target.value)} value={formData.caseReference}><option value="">No case selected</option>{clientCases.map((caseItem) => <option key={caseItem.id} value={caseItem.case_no || caseItem.name}>{caseItem.name} {caseItem.case_no ? `(${caseItem.case_no})` : ''}</option>)}</select></label>
              <label><span>Invoice Date *</span><input disabled={readonly || loadingInvoice} onChange={(event) => setField('invoiceDate', event.target.value)} required type="date" value={formData.invoiceDate} /></label>
              <label><span>Due Date *</span><input disabled={readonly || loadingInvoice} onChange={(event) => setField('dueDate', event.target.value)} required type="date" value={formData.dueDate} /></label>
              <label><span>Status</span>
                <select disabled={readonly || loadingInvoice} onChange={(event) => setField('status', event.target.value)} value={formData.status}>
                  <option>Draft</option>
                  <option>Unpaid</option>
                  <option>Paid</option>
                  <option>Partially Paid</option>
                  <option>Overdue</option>
                </select>
              </label>
              <label><span>Fee Arrangement</span><input disabled={readonly || loadingInvoice} onChange={(event) => setField('feeType', event.target.value)} value={formData.feeType} /></label>
              <label><span>Currency</span>
                <select disabled={readonly || loadingInvoice} onChange={(event) => setField('currency', event.target.value)} value={formData.currency}>
                  <option>PKR</option>
                  <option>USD</option>
                  <option>GBP</option>
                </select>
              </label>
            </div>
          </SectionCard>

          <SectionCard icon={ReceiptText} id="invoice-services" index={2} isOpen={openSection === 'invoice-services'} onToggle={() => toggleSection('invoice-services')} status={sectionStatuses['invoice-services']} title="Services">
            <div className={`invoice-services-table ${readonly ? 'is-readonly' : ''}`}>
              <div className="invoice-services-table-head" role="row">
                <span>#</span><span>Description</span><span>Amount ({formData.currency})</span>{!readonly && <span>Action</span>}
              </div>
              {formData.items.map((item, index) => (
                <div className={`invoice-services-table-row ${editingServiceId === item.id ? 'is-editing' : ''}`} key={item.id} role="row">
                  <span className="invoice-service-number">{index + 1}</span>
                  {editingServiceId === item.id && !readonly ? <label className="invoice-service-description"><span className="sr-only">Service description</span><input autoFocus disabled={loadingInvoice} id={`invoice-service-${item.id}`} onChange={(event) => updateItem(item.id, 'description', event.target.value)} placeholder="Consultation / drafting / appearance" value={item.description} /></label> : <span className="invoice-service-text">{item.description || 'Untitled service'}</span>}
                  {editingServiceId === item.id && !readonly ? <label className="invoice-service-amount"><span className="sr-only">Service amount</span><input disabled={loadingInvoice} min="0" onChange={(event) => updateItem(item.id, 'amount', event.target.value)} placeholder="0" type="number" value={item.amount} /></label> : <span className="invoice-service-value">{amountFormat(item.amount)}</span>}
                  {!readonly && <div className="invoice-service-actions">
                    <button aria-label={`Edit service ${index + 1}`} className="icon-button" disabled={loadingInvoice} onClick={() => setEditingServiceId(item.id)} type="button"><Pencil size={17} /></button>
                    <button aria-label={`Remove service ${index + 1}`} className="icon-button invoice-service-delete" disabled={loadingInvoice} onClick={() => removeItem(item.id)} type="button"><Trash2 size={17} /></button>
                  </div>}
                </div>
              ))}
            </div>
            {!readonly && (
              <button className="secondary-button invoice-add-service" disabled={loadingInvoice} onClick={addItem} type="button"><Plus size={17} /> Add Service</button>
            )}
          </SectionCard>

          <SectionCard icon={ReceiptText} id="invoice-summary" index={3} isOpen={openSection === 'invoice-summary'} onToggle={() => toggleSection('invoice-summary')} status={sectionStatuses['invoice-summary']} title="Additional Charges (Optional)">
            <div className="additional-charges">
              {/* <div className="additional-charges-heading">
                <div><h3>Optional adjustments</h3><p>Add discounts, taxes or other charges.</p></div>
                <span className="additional-charges-status add-case-section-actions"><small className={sectionStatuses['invoice-summary'] === 'Completed' ? 'is-complete' : sectionStatuses['invoice-summary'] === 'In progress' ? 'is-active' : ''}>{sectionStatuses['invoice-summary']}</small></span>
              </div> */}
              <div className="form-grid case-form-grid additional-charges-fields">
                <label><span>Discount ({formData.currency})</span><input disabled={readonly || loadingInvoice} min="0" onChange={(event) => setField('discountAmount', event.target.value)} placeholder="0" type="number" value={formData.discountAmount} /></label>
                <label><span>Tax Rate (%)</span><input disabled={readonly || loadingInvoice} min="0" onChange={(event) => setField('taxRate', event.target.value)} placeholder="0.00" step="0.01" type="number" value={formData.taxRate} /></label>
                <label><span>Tax Amount ({formData.currency})</span><input disabled readOnly type="text" value={amountFormat(totals.taxAmount)} /></label>
              </div>
            </div>
          </SectionCard>

          <SectionCard icon={Send} id="invoice-payment" index={4} isOpen={openSection === 'invoice-payment'} onToggle={() => toggleSection('invoice-payment')} status={sectionStatuses['invoice-payment']} title="Payment Instructions">
            <div className="form-grid case-form-grid">
              <label><span>Bank Account</span>
                <select disabled={readonly || loadingInvoice || bankAccounts.length === 0} onChange={(event) => {
                  const account = bankAccounts.find((item) => String(item.id) === event.target.value)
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
              <label><span>Extra Instructions</span><input disabled={readonly || loadingInvoice} onChange={(event) => setField('instructions', event.target.value)} placeholder="Optional instructions" value={formData.instructions} /></label>
            </div>
          </SectionCard>

          {readonly && <SectionCard icon={History} id="invoice-reminders" index={5} isOpen={openSection === 'invoice-reminders'} onToggle={() => toggleSection('invoice-reminders')} status={sectionStatuses['invoice-reminders']} title="Reminder History">
            <div className="invoice-reminder-history">
              {reminders.length ? <div className="invoice-reminder-table" role="table" aria-label="Invoice reminder history">
                <div className="invoice-reminder-row invoice-reminder-head" role="row"><span>Sent on</span><span>Method</span><span>Message</span><span>Sent by</span></div>
                {reminders.map((reminder) => <div className="invoice-reminder-row" key={reminder.id} role="row"><span>{reminder.sent_at ? new Intl.DateTimeFormat('en-PK', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(reminder.sent_at)) : '--'}</span><span>{reminder.channel || '--'}</span><span>{reminder.message || 'Payment reminder sent.'}</span><span>{reminder.sent_by_name || '--'}</span></div>)}
              </div> : <div className="invoice-reminder-empty"><History size={20} /><div><strong>No reminders sent yet</strong><p>Sent payment reminders for this invoice will appear here.</p></div></div>}
            </div>
          </SectionCard>}

            </div>

            <aside className="invoice-live-preview">
              <SectionCard icon={ReceiptText} id="invoice-preview" index={readonly ? 6 : 5} isOpen onToggle={() => {}} status={sectionStatuses['invoice-preview']} title="Preview">
                <div className="invoice-paper-preview">
                  <header className="invoice-paper-head"><div><strong>LEGAL WORLD</strong><small>AI Powered Legal Operating System</small></div><div className="invoice-paper-meta"><b>INVOICE</b>{isEdit && formData.invoiceNumber && <span><em>Invoice No.</em>{formData.invoiceNumber}</span>}<span><em>Invoice Date</em>{displayDate(formData.invoiceDate)}</span><span><em>Due Date</em>{displayDate(formData.dueDate)}</span></div></header>
                  <div className="invoice-paper-parties"><div><span>Bill to</span><strong>{selectedClient?.name || 'Client name'}</strong>{(selectedClient?.city || selectedClient?.province) && <small>{[selectedClient.city, selectedClient.province].filter(Boolean).join(', ')}</small>}<small>{selectedClient?.email || 'Client email'}</small><small>{selectedClient?.phone || 'Client phone'}</small></div><div><span>Matter</span><strong>{formData.caseReference || 'No case selected'}</strong><small>{formData.status || 'Draft'}</small></div></div>
                  <div className="invoice-paper-lines"><div className="invoice-paper-line-head"><span>#</span><span>Description</span><span>Amount</span></div>{formData.items.map((item, index) => <div className="invoice-paper-line" key={item.id}><span>{index + 1}</span><span>{item.description || 'Untitled service'}</span><strong>{amountFormat(toTwoDecimal(item.quantity || 0) * toTwoDecimal(item.amount || 0))}</strong></div>)}</div>
                  <div className="invoice-paper-totals"><div><span>Subtotal</span><strong>{moneyFormat(totals.subtotal, formData.currency)}</strong></div><div><span>Discount</span><strong>{moneyFormat(totals.discountAmount, formData.currency)}</strong></div><div><span>Tax ({amountFormat(formData.taxRate)}%)</span><strong>{moneyFormat(totals.taxAmount, formData.currency)}</strong></div><div className="is-total"><span>Total Amount</span><strong>{moneyFormat(totals.totalAmount, formData.currency)}</strong></div></div>
                  <section className="invoice-paper-payment"><strong>Payment Instructions</strong><div><span>Account title</span><b>{selectedBankAccount.account_holder_name || '--'}</b></div><div><span>Bank name</span><b>{selectedBankAccount.bank_name || '--'}</b></div><div><span>IBAN / Account</span><b>{selectedBankAccount.iban_number || selectedBankAccount.account_number || formData.accountIban || '--'}</b></div><div><span>Payment method</span><b>Bank transfer</b></div><p>{formData.instructions || 'Please use the account details above and include your invoice number as the payment reference.'}</p></section>
                </div>
              </SectionCard>
              <div className="invoice-preview-total"><span>Invoice Total</span><strong>{moneyFormat(totals.totalAmount, formData.currency)}</strong></div>
            </aside>
          </div>
        </form>
      </section>

      <footer className="client-sticky-footer add-case-reference-footer">
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/billing')} to="/billing"><ArrowLeft size={15} />Back</Link>
        <span>
          <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/billing')} to="/billing">Cancel</Link>
          {!readonly && <button className="primary-button local-action-flow" form="create-invoice-form" type="submit">{isEdit ? <><Save size={16} />Update Invoice <ArrowRight size={16} /></> : <><Save size={16} />Create Invoice <ArrowRight size={16} /></>}</button>}
        </span>
      </footer>

      {clientsError ? <div role="status" className="action-toast"><AlertTriangle size={16} />{clientsError}</div> : null}
      {error ? <div role="status" className="action-toast"><AlertTriangle size={16} />{error}</div> : null}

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
                  <button className="primary-button local-action-flow" onClick={saveInvoice} type="button">{isEdit ? 'Update Invoice' : 'Create Invoice'}</button>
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
                    <strong>{isEdit ? 'Invoice Updated' : 'Invoice Created'}</strong>
                    <p>{isEdit ? 'The invoice was updated successfully.' : 'Your invoice has been created successfully.'}</p>
                  </div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Close</button>
                  <Link className="secondary-button local-action-flow" to="/billing">Open Billing</Link>
                  <button className="primary-button local-action-flow" onClick={() => { setOpenSection('invoice-details'); setFlow('idle'); setFormData(initialValuesState); }} type="button">New Invoice</button>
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
