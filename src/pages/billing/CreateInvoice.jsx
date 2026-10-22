import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  FilePlus2,
  Loader2,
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
  ['invoice-summary', 'Summary', ReceiptText],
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
  items: [{ id: 1, description: '', amount: '', quantity: '1' }],
  discountAmount: '',
  taxRate: '0',
  notes: '',
  terms: '',
  paymentMethod: 'Bank transfer',
  accountIban: '',
  instructions: '',
  amountPaid: '',
  status: 'Draft',
}

const statusTone = {
  Draft: 'success',
  Unpaid: 'danger',
  'Partially Paid': 'warning',
  Paid: 'success',
  Overdue: 'warning',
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
    items,
    discountAmount: String(data.discount_amount || ''),
    taxRate: String(data.tax_rate || '0'),
    notes: data.notes || '',
    terms: data.terms || '',
    paymentMethod: 'Bank transfer',
    accountIban: '',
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
    } else if (/^account|^iban:/i.test(line)) {
      accountIban = line.replace(/^(account|iban):/i, '').trim()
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

  const title = isEdit ? (readonly ? 'Invoice Profile' : 'Edit Invoice') : 'Create New Invoice'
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
        formData.amountPaid,
      ]),
      'invoice-services': statusFromFields(
        formData.items.flatMap((item) => [item.description, item.quantity, item.amount]),
      ),
      'invoice-summary': statusFromFields([formData.taxRate, formData.discountAmount]),
      'invoice-payment': statusFromFields([
        formData.paymentMethod,
        formData.accountIban,
        formData.instructions,
        formData.notes,
        formData.terms,
      ]),
    }
    const previewStatuses = Object.values(statuses)
    statuses['invoice-preview'] = previewStatuses.every((status) => status === 'Completed')
      ? 'Completed'
      : previewStatuses.some((status) => status !== 'Not started')
        ? 'In progress'
        : 'Not started'
    return statuses
  }, [formData])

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
        accountIban: settings.iban_number || settings.account_number || current.accountIban,
        instructions: settings.payment_note || current.instructions,
      }))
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
    setFormData((current) => ({
      ...current,
      items: [...current.items, { id: Date.now(), description: '', amount: '', quantity: '1' }],
    }))
  }

  const removeItem = (id) => {
    setFormData((current) => ({
      ...current,
      items: current.items.filter((item) => item.id !== id),
    }))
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
          <SectionCard icon={FilePlus2} id="invoice-details" index={1} isOpen={openSection === 'invoice-details'} onToggle={() => toggleSection('invoice-details')} status={sectionStatuses['invoice-details']} title="Invoice Details">
            <div className="form-grid case-form-grid">
              <label><span>Client *</span>
                <select disabled={readonly || loadingInvoice} onChange={(event) => setField('client', event.target.value)} required value={formData.client}>
                  <option value="" disabled>Select client</option>
                  {clients.map((client) => <option key={client.id} value={String(client.id)}>{client.name}</option>)}
                </select>
              </label>
              <label><span>Invoice Date *</span><input disabled={readonly || loadingInvoice} onChange={(event) => setField('invoiceDate', event.target.value)} required type="date" value={formData.invoiceDate} /></label>
              <label><span>Due Date *</span><input disabled={readonly || loadingInvoice} onChange={(event) => setField('dueDate', event.target.value)} required type="date" value={formData.dueDate} /></label>
              <label><span>Case Reference</span><select disabled={readonly || loadingInvoice} onChange={(event) => setField('caseReference', event.target.value)} value={formData.caseReference}><option value="">No case selected</option>{clientCases.map((caseItem) => <option key={caseItem.id} value={caseItem.case_no || caseItem.name}>{caseItem.name} {caseItem.case_no ? `(${caseItem.case_no})` : ''}</option>)}</select></label>
              <label><span>Status</span>
                <select disabled={readonly || loadingInvoice} onChange={(event) => setField('status', event.target.value)} value={formData.status}>
                  <option>Draft</option>
                  <option>Unpaid</option>
                  <option>Paid</option>
                  <option>Partially Paid</option>
                  <option>Overdue</option>
                </select>
              </label>
              <label><span>Fee Type</span><input disabled={readonly || loadingInvoice} onChange={(event) => setField('feeType', event.target.value)} value={formData.feeType} /></label>
              <label><span>Currency</span>
                <select disabled={readonly || loadingInvoice} onChange={(event) => setField('currency', event.target.value)} value={formData.currency}>
                  <option>PKR</option>
                  <option>USD</option>
                  <option>GBP</option>
                </select>
              </label>
              <label><span>Amount Paid</span><input disabled={readonly || loadingInvoice} onChange={(event) => setField('amountPaid', event.target.value)} placeholder={`0 ${formData.currency}`} type="number" value={formData.amountPaid} /></label>
            </div>
          </SectionCard>

          <SectionCard icon={ReceiptText} id="invoice-services" index={2} isOpen={openSection === 'invoice-services'} onToggle={() => toggleSection('invoice-services')} status={sectionStatuses['invoice-services']} title="Services">
            <div className="form-grid case-form-grid">
              {formData.items.map((item) => (
                <div className="form-grid case-form-grid" key={item.id} style={{ borderBottom: '1px solid rgba(15, 23, 42, 0.08)', paddingBottom: '0.8rem', marginBottom: '0.8rem' }}>
                  <label><span>Description</span><input disabled={readonly || loadingInvoice} onChange={(event) => updateItem(item.id, 'description', event.target.value)} placeholder="Consultation / drafting / appearance" value={item.description} /></label>
                  <label><span>Quantity</span><input disabled={readonly || loadingInvoice} onChange={(event) => updateItem(item.id, 'quantity', event.target.value)} placeholder="1" type="number" value={item.quantity} /></label>
                  <label><span>Amount</span><input disabled={readonly || loadingInvoice} onChange={(event) => updateItem(item.id, 'amount', event.target.value)} placeholder="PKR" type="number" value={item.amount} /></label>
                  <label><span>Line Total</span><input disabled value={moneyFormat((toTwoDecimal(item.quantity || 0) * toTwoDecimal(item.amount || 0)), formData.currency)} readOnly type="text" /></label>
                  {!readonly && <button className="secondary-button" onClick={() => removeItem(item.id)} type="button"><Trash2 size={14} /> Remove</button>}
                </div>
              ))}
              {!readonly && (
                <button className="secondary-button" onClick={addItem} type="button"><Plus size={14} /> Add Service</button>
              )}
            </div>
          </SectionCard>

          <SectionCard icon={ReceiptText} id="invoice-summary" index={3} isOpen={openSection === 'invoice-summary'} onToggle={() => toggleSection('invoice-summary')} status={sectionStatuses['invoice-summary']} title="Summary">
            <div className="briefcase-simple-review filing-review">
              <div><strong>Subtotal</strong><span>{moneyFormat(totals.subtotal, formData.currency)}</span></div>
              <div><strong>Discount</strong><span>{moneyFormat(totals.discountAmount, formData.currency)}</span></div>
              <div><span>
                <label><span>Tax Rate (%)</span><input disabled={readonly || loadingInvoice} onChange={(event) => setField('taxRate', event.target.value)} placeholder="0" type="number" value={formData.taxRate} /></label>
              </span><span>{moneyFormat(totals.taxAmount, formData.currency)}</span></div>
              <div><strong>Total</strong><span>{moneyFormat(totals.totalAmount, formData.currency)}</span></div>
            </div>
            <div className="form-grid case-form-grid">
              <label><span>Discount Amount</span><input disabled={readonly || loadingInvoice} onChange={(event) => setField('discountAmount', event.target.value)} placeholder="0" type="number" value={formData.discountAmount} /></label>
            </div>
          </SectionCard>

          <SectionCard icon={Send} id="invoice-payment" index={4} isOpen={openSection === 'invoice-payment'} onToggle={() => toggleSection('invoice-payment')} status={sectionStatuses['invoice-payment']} title="Payment Instructions">
            <div className="form-grid case-form-grid">
              <label><span>Payment Method</span>
                <select disabled={readonly || loadingInvoice} onChange={(event) => setField('paymentMethod', event.target.value)} value={formData.paymentMethod}>
                  <option>Bank transfer</option>
                  <option>Cash</option>
                  <option>Cheque</option>
                  <option>JazzCash / Easypaisa</option>
                </select>
              </label>
              <label><span>Account / IBAN</span><input disabled={readonly || loadingInvoice} onChange={(event) => setField('accountIban', event.target.value)} placeholder="PKR account or IBAN" value={formData.accountIban} /></label>
              <label><span>Extra Instructions</span><input disabled={readonly || loadingInvoice} onChange={(event) => setField('instructions', event.target.value)} placeholder="Optional instructions" value={formData.instructions} /></label>
              <label className="case-wide"><span>Notes</span><textarea disabled={readonly || loadingInvoice} onChange={(event) => setField('notes', event.target.value)} placeholder="Internal notes" value={formData.notes} /></label>
              <label className="case-wide"><span>Terms</span><textarea disabled={readonly || loadingInvoice} onChange={(event) => setField('terms', event.target.value)} placeholder="General terms and due instructions" value={formData.terms} /></label>
            </div>
          </SectionCard>

          <SectionCard icon={ReceiptText} id="invoice-preview" index={5} isOpen={openSection === 'invoice-preview'} onToggle={() => toggleSection('invoice-preview')} status={sectionStatuses['invoice-preview']} title="Preview">
            <div className="briefcase-simple-review filing-review">
              <div><strong>Client</strong><span>{clients.find((client) => String(client.id) === String(formData.client))?.name || '--'}</span></div>
              <div><strong>Case</strong><span>{formData.caseReference || '--'}</span></div>
              <div><strong>Date</strong><span>{formData.invoiceDate || '--'}</span></div>
              <div><strong>Due</strong><span>{formData.dueDate || '--'}</span></div>
              <div><strong>Status</strong><span><span className={`badge badge-${statusTone[formData.status] || 'neutral'}`}>{formData.status || 'Draft'}</span></span></div>
              <div><strong>Total</strong><span>{moneyFormat(totals.totalAmount, formData.currency)}</span></div>
            </div>
          </SectionCard>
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
