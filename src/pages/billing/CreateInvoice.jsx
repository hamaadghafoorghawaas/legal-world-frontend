import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Dialog from '../../components/Dialog'
import DateInput from '../../components/DateInput'
import Sym from '../../components/Sym'
import { createInvoice, fetchExchangeRate, fetchInvoicePreview, fetchInvoiceSettings, saveInvoiceReminderPolicy, sendInvoiceReminder, updateInvoice } from '../../services/billingService'
import { showSuccessToast } from '../../utils/appToast'
import { invoiceDraft } from '../../utils/caseDraftStorage'
import { formatDateTime } from '../../utils/datePreferences'
import { formatPakistanTime, pakistanToday } from '../../utils/pakistanTime'
import { Path } from '../briefcase/BriefcaseParts'
import { fetchCases } from '../case-management/caseData'
import { amountOnly, fetchAllClients, joinDots, money, plural, shortDate, useLoad } from '../clients/clientData'
import { EmptyState, GuideLink, Segmented } from '../clients/ClientParts'
import { addDays, CURRENCIES, daysBetween, invoiceErrors, lineTotal, nameOf, newLine, payloadOf, totalsOf, valuesOf } from './billingData'
import { Field, InvoicePaper, Switch } from './BillingParts'
import { generateInvoicePdf } from './invoicePdf'

const STEPS = ['Invoice details', 'Services & charges', 'Additional charges', 'Payment instructions', 'Preview']
const caseKey = (item) => item.case_no || item.name || ''
const accountText = (account) => account?.iban_number || account?.account_number || ''
const accountsOf = (settings) => {
  if (settings?.bank_accounts?.length) return settings.bank_accounts
  const { bank_name: bank, account_holder_name: holder, iban_number: iban, account_number: number } = settings || {}
  return bank || holder || iban || number ? [settings] : []
}

function blankInvoice(settings, client, reference) {
  const account = accountsOf(settings).find((item) => item.is_default) || accountsOf(settings)[0]
  const today = pakistanToday()
  const retainer = Number(client?.opening_retainer) > 0 && !(Number(client?.outstanding_balance) > 0) ? String(Number(client.opening_retainer)) : ''
  return {
    client: client ? String(client.id) : '', caseReference: reference, invoiceDate: today, dueDate: addDays(today, Number(settings?.payment_due_days ?? 7)), currency: settings?.currency || 'PKR',
    items: [newLine(retainer ? { description: `${client.billing_type || 'Legal'} services`, amount: retainer } : {})],
    discountType: 'percent', discount: '', taxRate: Number(settings?.default_tax) ? String(Number(settings.default_tax)) : '',
    bankAccount: String(account?.id || ''), account: accountText(account), method: '', instructions: settings?.payment_note || '', otherTerms: '', notes: '', paid: 0,
  }
}

function InvoiceForm({ id, duplicate, clientId, reference }) {
  const navigate = useNavigate()
  const isEdit = Boolean(id)
  const autosaves = !isEdit && !duplicate
  const [draft, setDraft] = useState(() => (autosaves ? invoiceDraft.load() : null))
  const [edited, setEdited] = useState(null)
  const [step, setStep] = useState(0)
  const [reached, setReached] = useState(isEdit || duplicate ? 4 : 0)
  const [tried, setTried] = useState({})
  const [saveError, setSaveError] = useState('')
  const [busy, setBusy] = useState('')
  const [savedAt, setSavedAt] = useState(null)
  const [leaving, setLeaving] = useState(false)
  const [after, setAfter] = useState({ email: false, remind: false })
  const [rate, setRate] = useState(null)
  const done = useRef(false)
  const card = useRef(null)

  // Without the settings the form still works, only with fewer things filled in.
  const settings = useLoad(() => fetchInvoiceSettings().catch(() => ({})))
  const source = useLoad(() => fetchInvoicePreview(id || duplicate), Boolean(id || duplicate))
  const clients = useLoad(fetchAllClients)
  const cases = useLoad(() => fetchCases(false))

  const waiting = settings.loading || ((id || duplicate) && !source.data) || (clientId && clients.loading)
  const saved = useMemo(() => {
    if (waiting) return null
    if (!id && !duplicate) return blankInvoice(settings.data, clients.data?.find((client) => String(client.id) === clientId), reference)
    const values = valuesOf(source.data)
    if (id) return values
    // A copy starts today and keeps the same number of days to pay.
    const today = pakistanToday()
    return { ...values, invoiceDate: today, dueDate: addDays(today, Math.max(0, daysBetween(values.invoiceDate, values.dueDate))), paid: 0 }
  }, [clientId, clients.data, duplicate, id, reference, settings.data, source.data, waiting])
  const values = edited || saved
  const isDirty = Boolean(edited)
  const status = isEdit ? source.data?.status : ''
  const isDraft = !isEdit || status === 'Draft'
  const locked = status === 'Paid'
  const currency = values?.currency || 'PKR'

  useEffect(() => {
    if (!autosaves || !edited) return undefined
    const timer = setTimeout(() => {
      if (done.current) return
      try { setSavedAt(invoiceDraft.save(edited).savedAt) } catch { /* Storage is off: the form still works. */ }
    }, 700)
    return () => clearTimeout(timer)
  }, [autosaves, edited])
  useEffect(() => {
    if (!isDirty) return undefined
    const warn = (event) => { if (!done.current) event.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [isDirty])
  useEffect(() => {
    if (currency === 'PKR') return undefined
    let active = true
    fetchExchangeRate(currency).then((result) => { if (active) setRate({ ...result, for: currency }) }).catch(() => { if (active) setRate({ for: currency }) })
    return () => { active = false }
  }, [currency])

  const title = isEdit ? 'Edit Invoice' : 'Create Invoice'
  const home = isEdit ? `/billing/detail?invoiceId=${id}` : '/billing'
  const steps = [['Billing & Invoices', '/billing'], ...(isEdit && source.data ? [[nameOf(source.data), home]] : [])]
  const leave = (to, options) => { done.current = true; navigate(to, options) }

  if (!values) {
    return (
      <section aria-label={title} className="lw-dash cl-page bf-page bl-page">
        <Path steps={[['Billing & Invoices', '/billing']]}>{title}</Path>
        <section className="lw-card">{source.error
          ? <EmptyState action={<button className="lw-btn is-tonal" onClick={source.reload} type="button"><Sym name="refresh" size={20} />Try again</button>} icon="cloud_off" title="We couldn’t load this invoice">Check your internet connection and try again.</EmptyState>
          : <div aria-label="Loading invoice" className="lw-skeleton-rows" role="status">{[1, 2, 3, 4, 5].map((row) => <div key={row}><span><b /><b /></span><span><b /><b /></span></div>)}</div>}</section>
      </section>
    )
  }

  const set = (next) => { setEdited((current) => ({ ...(current || saved), ...next })); setSaveError('') }
  const setLine = (key, next) => set({ items: values.items.map((item) => (item.key === key ? { ...item, ...next } : item)) })
  const errors = invoiceErrors(values)
  const wrong = (index) => Object.keys(errors[index] || {}).length > 0
  const errorOf = (field) => errors.map((group, index) => (tried[index] ? group[field] : '')).find(Boolean) || ''
  const totals = totalsOf(values)
  const accounts = accountsOf(settings.data)
  const bank = accounts.find((item) => String(item.id || '') === values.bankAccount)
    || (source.data?.bank_account && String(source.data.bank_account.id) === values.bankAccount ? source.data.bank_account : null)
  const client = clients.data?.find((item) => String(item.id) === values.client)
  const clientName = client?.name || (String(source.data?.client) === values.client ? source.data?.client_name : '') || ''
  const clientOptions = (clients.data || []).map((item) => [String(item.id), joinDots(item.name, item.phone)])
  // An archived client or case is not in the lists but stays selected on its invoice.
  if (values.client && !clientOptions.some(([key]) => key === values.client)) clientOptions.push([values.client, clientName || 'Client'])
  const caseOptions = (cases.data || []).filter((item) => String(item.client?.id || item.client || '') === values.client).map((item) => [caseKey(item), joinDots(item.name, item.case_no)])
  if (values.caseReference && !caseOptions.some(([key]) => key === values.caseReference)) caseOptions.push([values.caseReference, values.caseReference])
  const days = values.invoiceDate && values.dueDate ? daysBetween(values.invoiceDate, values.dueDate) : null
  const pkr = currency !== 'PKR' && rate?.for === currency && rate.rate ? money(Math.round(totals.total * rate.rate), 'PKR') : ''
  const items = values.items.filter((item) => item.description.trim() || Number(item.amount) > 0)
  const paper = {
    number: isEdit ? nameOf(source.data) : 'Set when you save', status: isEdit ? status : 'Draft', client: clientName, matter: values.caseReference, date: values.invoiceDate, due: values.dueDate, currency,
    items: items.map((item) => ({ key: item.key, description: item.description, quantity: item.quantity, rate: item.amount, amount: lineTotal(item) })),
    ...totals, paid: values.paid, balance: totals.total - values.paid, bank, instructions: values.instructions, notes: values.notes,
  }
  const preview = <InvoicePaper emptyText="Services you add in step 2 appear here" paper={paper} settings={settings.data || {}} />

  const goTo = (next) => {
    // Forward only past steps that are filled in.
    const stop = [0, 1, 2].find((index) => index < next && wrong(index))
    if (stop !== undefined) setTried((current) => ({ ...current, [stop]: true }))
    const target = stop ?? next
    setStep(target)
    setReached((current) => Math.max(current, target))
    setTimeout(() => {
      const bad = stop === undefined ? null : card.current?.querySelector('[aria-invalid="true"]')
      ;(bad || card.current?.querySelector('h2'))?.focus({ preventScroll: true })
      window.scrollTo({ top: 0, behavior: 'smooth' })
    })
  }

  const save = async (asDraft) => {
    if (busy) return
    if ([0, 1, 2].some(wrong)) {
      goTo(4)
      if (asDraft) setSaveError('Finish this step first. A draft needs a client, dates and at least one service.')
      return
    }
    if (isEdit && !isDirty && (asDraft || status !== 'Draft')) { showSuccessToast('No invoice changes to save.'); leave(home); return }
    setBusy(asDraft ? 'draft' : 'save')
    setSaveError('')
    try {
      const nextStatus = asDraft ? 'Draft' : isEdit ? '' : 'Unpaid'
      const invoice = isEdit ? await updateInvoice(id, payloadOf(values, nextStatus)) : await createInvoice(payloadOf(values, nextStatus))
      if (autosaves) invoiceDraft.clear()
      const problems = []
      if (!asDraft && isDraft) {
        // The invoice exists now, so a problem here is only told.
        if (after.remind) await saveInvoiceReminderPolicy(invoice.id, { enabled: true, days_before: 3, days_after: 0, include_on_due_date: false }).catch(() => problems.push('The automatic reminder was not set.'))
        if (after.email) await sendInvoiceReminder(invoice.id, { channel: 'Email', email_message: null }).catch((error) => problems.push(`The email was not sent: ${error.message}`))
      }
      showSuccessToast([asDraft ? `Draft ${nameOf(invoice)} saved.` : isDraft ? `Invoice ${nameOf(invoice)} created.` : `Invoice ${nameOf(invoice)} updated.`, ...problems].join(' '))
      leave(`/billing/detail?invoiceId=${invoice.id}`, { replace: true })
    } catch (error) {
      const message = error.message || 'The invoice could not be saved. Check your connection and try again.'
      if (/invoice date|due date/i.test(message)) setStep(0)
      setSaveError(message)
      setBusy('')
    }
  }

  const download = async () => {
    setBusy('pdf')
    setSaveError('')
    try {
      await generateInvoicePdf({
        invoice_number: isEdit ? nameOf(source.data) : 'Draft', client_name: clientName, case_reference: values.caseReference, invoice_date: values.invoiceDate, due_date: values.dueDate, currency,
        subtotal: totals.subtotal, discount_amount: totals.discount, tax_rate: totals.taxRate, tax_amount: totals.tax, total_amount: totals.total, paid_amount: values.paid, balance_amount: paper.balance,
        status: paper.status, notes: values.notes, terms: payloadOf(values).terms, bank_account: bank, invoice_settings: settings.data || {},
        items: items.map((item) => ({ description: item.description, quantity: item.quantity, unit_price: item.amount, line_total: lineTotal(item) })),
      }, `${isEdit ? nameOf(source.data) : 'invoice-draft'}.pdf`)
    } catch (error) { setSaveError(error.message || 'The PDF could not be made. Try again.') }
    setBusy('')
  }

  const saveLabel = !isEdit ? 'Create Invoice' : isDraft ? 'Issue Invoice' : 'Update Invoice'
  const state = isEdit ? ['edit', isDirty ? 'Unsaved changes' : 'No changes yet'] : savedAt ? ['check_circle', `Draft saved at ${formatPakistanTime(savedAt)}`] : ['info', !autosaves ? 'Not saved yet' : isDirty ? 'Saving the draft…' : 'Your draft saves as you type']
  const input = (field, { type, ...props } = {}) => {
    const Input = type === 'date' ? DateInput : 'input'
    return <Input aria-invalid={Boolean(errorOf(field))} name={field} onChange={(event) => set({ [field]: event.target.value })} type={type} value={values[field]} {...props} />
  }
  const checks = [
    ['Client', clientName || '—'], ['Matter', values.caseReference || 'No case linked'], ['Dates', `${shortDate(values.invoiceDate)} · due ${shortDate(values.dueDate)}`], ['Items', plural(items.length, 'service')],
    ['Discount & tax', joinDots(totals.discount ? `− ${amountOnly(totals.discount)}` : 'No discount', totals.tax ? `tax ${amountOnly(totals.tax)}` : 'no tax')], ['Total', money(totals.total, currency)],
  ]

  const forms = [
    <div className="cs-fields" key="details">
      <Field error={errorOf('client')} hint={clients.error ? 'Your clients could not be loaded. Reload the page to try again.' : clients.loading ? 'Loading your clients…' : 'Who the invoice is for'} icon="person_search" label="Client" required wide><select aria-invalid={Boolean(errorOf('client'))} name="client" onChange={(event) => set({ client: event.target.value, caseReference: '' })} value={values.client}><option value="">Select a client</option>{clientOptions.map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select></Field>
      <Field hint={!values.client ? 'Choose the client first' : caseOptions.length ? 'Only this client’s cases are listed' : 'This client has no open cases'} label="Case (optional)" wide><select disabled={!values.client} name="caseReference" onChange={(event) => set({ caseReference: event.target.value })} value={values.caseReference}><option value="">No case</option>{caseOptions.map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select></Field>
      <Field error={errorOf('invoiceDate')} label="Invoice Date" required>{input('invoiceDate', { type: 'date' })}</Field>
      <Field error={errorOf('dueDate')} hint={days === null ? '' : days ? `${plural(days, 'day')} after invoice date` : 'Same day as the invoice'} label="Due Date" required>{input('dueDate', { type: 'date', min: values.invoiceDate })}</Field>
      <Field hint={currency === 'PKR' ? '' : rate?.for !== currency ? 'Loading today’s rate…' : rate.rate ? `1 ${currency} = PKR ${amountOnly(rate.rate)} · State Bank rate` : 'Today’s PKR rate is not available'} label="Currency"><select name="currency" onChange={(event) => set({ currency: event.target.value })} value={currency}>{Object.entries(CURRENCIES).map(([key, text]) => <option key={key} value={key}>{key} – {text}</option>)}</select></Field>
      <Field hint={isEdit ? 'The number cannot be changed' : 'Given automatically when you save'} icon="lock" label="Invoice number"><input disabled value={isEdit ? nameOf(source.data) : 'Automatic'} /></Field>
    </div>,
    <div className="bl-lines" key="services">
      <div aria-hidden="true" className="bl-line is-head"><span>#</span><span>Description</span><span>Qty</span><span>Rate ({currency})</span><span>Amount</span><span /></div>
      {values.items.map((item, index) => {
        const bad = (test) => Boolean(errorOf('items')) && test
        const cell = (field, label, props) => <label><span>{label}</span><input aria-invalid={bad(props.bad)} aria-label={`${label}, line ${index + 1}`} onChange={(event) => setLine(item.key, { [field]: event.target.value })} placeholder={props.placeholder} type={props.type} min={props.type === 'number' ? 0 : undefined} step={props.type === 'number' ? '0.01' : undefined} value={item[field]} /></label>
        return <div className="bl-line" key={item.key}>
          <i>{index + 1}</i>
          {cell('description', 'Description', { bad: !item.description.trim(), placeholder: 'e.g. Court appearance' })}
          {cell('quantity', 'Qty', { bad: !(Number(item.quantity) > 0), type: 'number' })}
          {cell('amount', `Rate (${currency})`, { bad: !(Number(item.amount) > 0), type: 'number', placeholder: '0' })}
          <output><span>Amount</span>{amountOnly(lineTotal(item))}</output>
          <button aria-label={`Remove line ${index + 1}`} className="lw-icon-btn" disabled={locked} onClick={() => set({ items: values.items.filter((other) => other !== item) })} title="Remove line" type="button"><Sym name="delete" size={20} /></button>
        </div>
      })}
      <button className="lw-btn is-tonal" disabled={locked} onClick={() => set({ items: [...values.items, newLine()] })} type="button"><Sym name="add" size={20} />Add line item</button>
      <p className="bl-subtotal"><span>Subtotal · {plural(items.length, 'item')}</span><b>{money(totals.subtotal, currency)}</b></p>
    </div>,
    <div className="cs-fields" key="charges">
      <div className="cl-field"><span>Discount</span><Segmented disabled={locked} label="Discount type" name="discount-type" onChange={(discountType) => set({ discountType, discount: '' })} options={[['percent', 'Percent', 'data_usage'], ['fixed', 'Fixed amount', 'payments']]} value={values.discountType} /></div>
      <Field error={errorOf('discount')} hint={totals.discount ? `= ${money(totals.discount, currency)} off the subtotal` : 'Leave empty for no discount'} label={values.discountType === 'percent' ? 'Discount (%)' : `Discount (${currency})`}>{input('discount', { type: 'number', min: 0, step: '0.01', placeholder: '0' })}</Field>
      <Field error={errorOf('taxRate')} hint={totals.tax ? `Sales tax on services · = ${money(totals.tax, currency)}` : 'Sales tax on services. Leave empty for none.'} label="Tax (%)">{input('taxRate', { type: 'number', min: 0, max: 100, step: '0.01', placeholder: '0' })}</Field>
      <dl className="bl-box is-wide">
        <div><dt>Subtotal</dt><dd>{amountOnly(totals.subtotal)}</dd></div>
        <div><dt>Discount{values.discountType === 'percent' && totals.discount > 0 && ` (${Number(values.discount)}%)`}</dt><dd>{totals.discount ? `− ${amountOnly(totals.discount)}` : '0'}</dd></div>
        <div><dt>Taxable amount</dt><dd>{amountOnly(totals.taxable)}</dd></div>
        <div><dt>Tax ({totals.taxRate}%)</dt><dd>{amountOnly(totals.tax)}</dd></div>
        <div className="is-main"><dt>Total</dt><dd>{money(totals.total, currency)}{pkr && <small>about {pkr}</small>}</dd></div>
      </dl>
    </div>,
    <div className="cs-fields" key="payment">
      <Field hint={<>Manage accounts in <Link to="/settings?tab=invoice">Settings › Invoices</Link></>} icon="account_balance" label="Bank account" wide><select disabled={locked} name="bankAccount" onChange={(event) => { const next = accounts.find((item) => String(item.id || '') === event.target.value); set({ bankAccount: event.target.value, account: accountText(next) }) }} value={values.bankAccount}>{(!accounts.length || accounts.every((item) => item.id)) && <option value="">{accounts.length ? 'No bank account' : 'No bank account saved yet'}</option>}{accounts.map((item) => <option key={item.id || 'saved'} value={String(item.id || '')}>{joinDots(item.bank_name, item.account_holder_name) || accountText(item)}</option>)}</select></Field>
      {bank && <dl className="cl-facts is-plain is-wide">{[['Account title', bank.account_holder_name], ['Account number', bank.account_number], ['IBAN', bank.iban_number]].map(([label, text]) => <div key={label}><dt>{label}</dt><dd>{text || '—'}</dd></div>)}</dl>}
      <Field hint="Printed on the invoice under the bank details" label="Payment instructions" wide><textarea maxLength="1000" name="instructions" onChange={(event) => set({ instructions: event.target.value })} placeholder="e.g. Please send the transfer receipt on WhatsApp" rows="3" value={values.instructions} /></Field>
      <Field hint={`${values.notes.length}/300`} label="Note to client" wide><textarea disabled={locked} maxLength={Math.max(300, saved.notes.length)} name="notes" onChange={(event) => set({ notes: event.target.value })} placeholder="e.g. Thank you for your trust." rows="3" value={values.notes} /></Field>
    </div>,
  ]
  const intro = ['Fields marked * are required.', 'Add each service as a line. Amount = Qty × Rate.', 'Optional. Discount applies before tax.', 'How your client should pay you.']

  return (
    <section aria-label={title} className="lw-dash cl-page cl-add bf-page bl-page">
      <header className="cl-head">
        <div><Path steps={steps}>{title}</Path><h1>{isEdit ? `Edit ${nameOf(source.data)}` : title}</h1><p>{isEdit ? 'Changes are saved only when you choose to save them.' : `5 short steps.${autosaves ? ' Your draft saves automatically.' : ''}`}</p></div>
        <div className="cl-actions"><GuideLink /></div>
      </header>

      {draft && <div className="cl-banner cs-draft" role="status"><Sym name="edit_note" size={20} /><p>You have a saved draft{draft.savedAt && ` from ${formatDateTime(draft.savedAt, '')}`}.</p><button className="lw-link" onClick={() => { invoiceDraft.clear(); setDraft(null) }} type="button">Discard</button><button className="lw-btn is-tonal" onClick={() => { setEdited({ ...saved, ...draft.values }); setReached(4); setDraft(null) }} type="button">Continue draft</button></div>}
      {locked && <div className="cl-banner is-warning" role="status"><Sym name="lock" size={20} /><p>This invoice is paid, so it is locked. Only the payment instructions can change.</p></div>}

      <nav aria-label="Steps" className="lw-card cs-steps bf-steps bl-steps"><ol>{STEPS.map((label, index) => {
        const isDone = index !== step && index < 4 && index <= reached && !wrong(index)
        const word = index === step ? (index === 4 ? 'Review' : 'In progress') : isDone ? 'Done' : tried[index] && wrong(index) ? 'Needs attention' : 'Not started'
        return <li className={`${index === step ? 'is-current' : ''} ${isDone ? 'is-done' : ''}`} key={label}><button aria-current={index === step ? 'step' : undefined} onClick={() => goTo(index)} type="button"><i>{isDone ? <Sym name="check" size={18} /> : index + 1}</i><span><b>{label}</b><small>{word}</small></span></button></li>
      })}</ol></nav>

      {saveError && <div className="cl-banner is-error bf-error" role="alert"><Sym name="error" size={20} /><p>{saveError}</p></div>}

      <div className="cl-form-grid bl-form-grid" ref={card}>
        {step < 4 ? <>
          <form className="lw-card cs-form" noValidate onSubmit={(event) => { event.preventDefault(); goTo(step + 1) }}>
            <header><div><small>Step {step + 1} of 5</small><h2 tabIndex={-1}>{STEPS[step]}</h2><p>{intro[step]}</p></div></header>
            {step === 1 && errorOf('items') && <div className="cl-banner is-error bf-error" role="alert"><Sym name="error" size={20} /><p>{errorOf('items')}</p></div>}
            <fieldset disabled={locked && step < 3}>{forms[step]}</fieldset>
            <button className="cl-hidden" tabIndex={-1} type="submit">Next</button>
          </form>
          <aside className="lw-card bl-preview"><header><h2>Live preview</h2><small>Updates as you type</small></header>{preview}</aside>
        </> : <>
          <section className="lw-card bl-final"><h2 className="cl-hidden" tabIndex={-1}>Preview</h2>{preview}</section>
          <aside className="lw-side-cards bf-aside">
            <section className="lw-card"><h2>{isDraft ? 'Ready to create' : 'Ready to save'}</h2><ul className="cl-checks bl-checks">{checks.map(([label, text]) => <li className="is-done" key={label}><Sym fill name="check_circle" size={20} /><span><small>{label}</small>{text}</span></li>)}</ul></section>
            {isDraft && <section className="lw-card"><h2>After creating</h2>
              <Switch checked={after.email} detail={client && !client.email ? 'This client has no email address' : 'The payment email, with a link to the invoice'} disabled={Boolean(client && !client.email)} onChange={(email) => setAfter({ ...after, email })} title="Email it to the client now" />
              <Switch checked={after.remind} detail="By email, only while it is unpaid" disabled={Boolean(client && !client.email)} onChange={(remind) => setAfter({ ...after, remind })} title="Remind 3 days before due date" />
            </section>}
            <button className="lw-btn is-outline" disabled={Boolean(busy)} onClick={download} type="button"><Sym className={busy === 'pdf' ? 'lw-spin' : ''} name={busy === 'pdf' ? 'progress_activity' : 'download'} size={20} />Download PDF</button>
          </aside>
        </>}
      </div>

      <footer className="cl-savebar">
        <button className="lw-btn is-text" onClick={() => (isDirty ? setLeaving(true) : leave(home))} type="button">Cancel</button>
        <span role="status"><Sym name={state[0]} size={18} />{state[1]}</span>
        {step > 0 && <button className="lw-btn is-outline" onClick={() => goTo(step - 1)} type="button"><Sym name="arrow_back" size={20} />Back</button>}
        {isDraft && <button className="lw-btn is-text" disabled={Boolean(busy)} onClick={() => save(true)} type="button">{busy === 'draft' ? 'Saving…' : 'Save as Draft'}</button>}
        {isEdit && !isDraft && step < 4 && <button className="lw-btn is-text" disabled={Boolean(busy)} onClick={() => save(false)} type="button">{busy ? 'Saving…' : 'Save now'}</button>}
        {step < 4 ? <button className="lw-btn is-primary" onClick={() => goTo(step + 1)} type="button"><span>Next<span className="bl-next">: {STEPS[step + 1]}</span></span><Sym name="arrow_forward" size={20} /></button>
          : <button className="lw-btn is-primary" disabled={Boolean(busy)} onClick={() => save(false)} type="button"><Sym className={busy === 'save' ? 'lw-spin' : ''} name={busy === 'save' ? 'progress_activity' : 'check'} size={20} />{busy === 'save' ? 'Saving…' : saveLabel}</button>}
      </footer>

      {leaving && <Dialog cancelLabel="Keep editing" className="is-small" footer={<><button className={`lw-btn ${autosaves ? 'is-outline' : 'is-primary'}`} onClick={() => { if (autosaves) invoiceDraft.clear(); leave(home) }} type="button">Discard</button>{autosaves && <button className="lw-btn is-primary" type="submit">Keep draft</button>}</>} onClose={() => setLeaving(false)} onSubmit={() => { if (!autosaves) return; try { invoiceDraft.save(values); leave(home) } catch (error) { setLeaving(false); setSaveError(error.message) } }} title={isEdit ? 'Discard your changes?' : 'Leave this invoice?'}><p>{autosaves ? 'Keep the draft in this browser and finish it later, or discard it.' : 'What you typed will be lost.'}</p></Dialog>}
    </section>
  )
}

/** Each invoice gets a fresh form, so nothing of the last one is ever shown. */
function CreateInvoice() {
  const [params] = useSearchParams()
  const id = params.get('invoiceId') || ''
  const duplicate = id ? '' : params.get('duplicate') || ''
  return <InvoiceForm clientId={params.get('clientId') || ''} duplicate={duplicate} id={id} key={`${id}|${duplicate}`} reference={params.get('caseReference') || ''} />
}

export default CreateInvoice
