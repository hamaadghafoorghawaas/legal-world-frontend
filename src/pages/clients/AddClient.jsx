import { cloneElement, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useBlocker, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import Dialog from '../../components/Dialog'
import Sym from '../../components/Sym'
import { isFirmWorkspace } from '../../data/workspaceAccess'
import { checkClientDuplicates, createClient, fetchClient, openDocument, previewIdentityDocument, updateClient, uploadClientKycDocument } from '../../services/clientService'
import { showSuccessToast } from '../../utils/appToast'
import { CLIENT_IDENTITY_DOCUMENT_ACCEPT, CLIENT_IDENTITY_DOCUMENT_RULE, validateClientIdentityDocument } from '../../utils/clientIdentityDocuments'
import { displayClientNumber } from '../../utils/clientNumber'
import { CLIENT_SOURCES, joinDots, plural } from './clientData'
import { emptyForm, formatIdentity, formErrors, formFromClient, IDENTIFIERS, localPhone, payloadFromForm, sameIdentifier } from './clientForm'
import { Breadcrumb, EmptyState, GuideLink, Segmented } from './ClientParts'

const SAVE_FAILED = 'Could not save the client. Check your connection and try again.'
const tips = [
  ['shield', 'Private by default', 'CNIC and documents are visible only to your team.'],
  ['content_copy', 'Duplicate check', 'We match mobile, email and CNIC against existing clients as you type.'],
  ['upload_file', 'Documents later', 'You can add more documents from the client profile anytime.'],
]

/** A labelled field with its help, error or "no duplicates" line below. Its one child is the input. */
function Field({ label, required, hint, error, ok, wide, prefix, children }) {
  return (
    <label className={`cl-field ${error ? 'has-error' : ok ? 'is-ok' : ''} ${wide ? 'is-wide' : ''}`}>
      <span>{label}{required && ' *'}</span>
      <div className="cl-control">{prefix && <em>{prefix}</em>}{cloneElement(children, { 'aria-required': required })}{(error || ok) && <Sym name={error ? 'error' : 'check_circle'} size={20} />}</div>
      <small role={error ? 'alert' : undefined}>{error || ok || hint}</small>
    </label>
  )
}

function ClientForm() {
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const formRef = useRef(null)
  const matchRef = useRef(null)
  // A state update is too late for a second Enter press; this ref is not.
  const saving = useRef(false)
  const latest = useRef({})
  const done = useRef(false)

  const clientId = searchParams.get('clientId')
  const returnTo = searchParams.get('returnTo')
  const isEdit = Boolean(clientId)
  const isFirm = isFirmWorkspace()

  const [form, setForm] = useState(emptyForm)
  const [saved, setSaved] = useState({ form: emptyForm, documents: [] })
  // The same list as in "saved", so an untouched form does not count as changed.
  const [documents, setDocuments] = useState(saved.documents)
  const [load, setLoad] = useState(isEdit ? 'loading' : 'ready')
  const [attempt, setAttempt] = useState(0)
  const [touched, setTouched] = useState({})
  const [showProblems, setShowProblems] = useState(false)
  const [checked, setChecked] = useState({})
  const [matches, setMatches] = useState([])
  const [busy, setBusy] = useState('')
  const [error, setError] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [nextType, setNextType] = useState('')

  const company = form.clientType === 'company'
  const errors = useMemo(() => formErrors(form), [form])
  const problems = Object.keys(errors)
  const shown = (field) => (touched[field] ? errors[field] : '')
  const changed = Object.keys(form).some((field) => form[field] !== saved.form[field]) || documents !== saved.documents
  useEffect(() => { latest.current = form })

  useEffect(() => {
    if (!clientId) return undefined
    let active = true
    fetchClient(clientId)
      .then((client) => {
        if (!active) return
        const values = formFromClient(client)
        const files = client.kyc_documents || []
        setForm(values)
        setDocuments(files)
        setSaved({ form: values, documents: files })
        setLoad('ready')
      })
      .catch(() => { if (active) setLoad('error') })
    return () => { active = false }
  }, [clientId, attempt])

  // Closing or reloading the tab would lose the details as well.
  useEffect(() => {
    if (!changed) return undefined
    const warn = (event) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [changed])

  // Any way out of the form asks first: Cancel, a link, or the browser's Back.
  // A session that has ended goes to the login page without asking.
  const blocker = useBlocker(({ currentLocation, nextLocation }) => changed && !done.current
    && Boolean(window.localStorage.getItem('access_token'))
    && `${currentLocation.pathname}${currentLocation.search}` !== `${nextLocation.pathname}${nextLocation.search}`)

  const setField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }))
    setChecked((current) => ({ ...current, [field]: false }))
    if (IDENTIFIERS.includes(field)) setMatches([])
  }
  const touch = (field) => setTouched((current) => ({ ...current, [field]: true }))

  const findMatches = async (fields) => {
    const result = await checkClientDuplicates({ ...Object.fromEntries(fields.map((field) => [field, form[field]])), ...(isEdit ? { exclude_client_id: clientId } : {}) })
    return result.matches || []
  }

  // A hint while typing: it never blocks the form, so a failed check stays quiet.
  const leaveField = async (field) => {
    touch(field)
    const value = form[field]
    if (!value || errors[field] || sameIdentifier(value, saved.form[field])) return
    try {
      const found = await findMatches([field])
      if (saving.current || latest.current[field] !== value) return
      if (found.length) setMatches((current) => [...current, ...found.filter((item) => !current.some((other) => other.id === item.id))])
      else setChecked((current) => ({ ...current, [field]: true }))
    } catch { /* The check runs again on save. */ }
  }
  const identifier = (field) => ({ error: shown(field), ok: checked[field] ? 'No duplicates found' : '' })

  const applyType = (type) => {
    setForm((current) => ({
      ...current, clientType: type, client_category: type === 'company' ? 'Company' : 'Individual',
      ...(type === 'company' ? { cnic_number: '', passport_number: '' } : { ntn_number: '', registration_number: '', authorized_representative: '' }),
    }))
    setTouched({})
    setChecked({})
    setMatches([])
    setShowProblems(false)
    setNextType('')
  }

  const addFiles = async (list) => {
    const files = Array.from(list || [])
    if (!files.length || uploading) return
    const invalid = files.map(validateClientIdentityDocument).find(Boolean)
    if (invalid) {
      setError({ message: invalid })
      return
    }
    setUploading(true)
    setError(null)
    // Files that were uploaded are kept when another one fails.
    const results = await Promise.allSettled(files.map(async (file) => {
      const stored = await uploadClientKycDocument(file)
      return { name: file.name, size: file.size, local: file, file: stored.storage_path || stored.path || stored.full_url || stored.url, path: stored.path || stored.full_url || stored.url, full_url: stored.full_url }
    }))
    const added = results.filter((item) => item.status === 'fulfilled').map((item) => item.value)
    if (added.length) setDocuments((current) => [...current, ...added])
    const failed = files.filter((_, index) => results[index].status === 'rejected')
    if (failed.length) setError({ message: `Could not upload ${failed.map((file) => file.name).join(', ')}. Try again.` })
    setUploading(false)
  }

  // A file added just now opens from this computer; a saved one is fetched with the session.
  const openFile = (item) => {
    setError(null)
    openDocument(item.name, async () => item.local || previewIdentityDocument(clientId, item.id)).catch((reason) => setError({ message: reason.message }))
  }

  const goToProblem = () => {
    const field = formRef.current?.querySelector(`[name="${problems[0]}"]`)
    field?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    field?.focus({ preventScroll: true })
  }

  /** Saves the form. "known" are the matches the person has already seen;
      "leaving" goes on to where the person was heading. */
  const save = async ({ known = null, leaving = false } = {}) => {
    if (saving.current) return
    if (uploading) {
      setError({ message: 'Wait for the documents to finish uploading.' })
      if (leaving) blocker.reset()
      return
    }
    if (problems.length) {
      setTouched((current) => ({ ...current, ...Object.fromEntries(problems.map((field) => [field, true])) }))
      setShowProblems(true)
      if (leaving) blocker.reset()
      goToProblem()
      return
    }
    saving.current = true
    setError(null)
    setShowProblems(false)
    try {
      if (!isEdit || IDENTIFIERS.some((field) => !sameIdentifier(form[field], saved.form[field]))) {
        setBusy('Checking…')
        const found = await findMatches(IDENTIFIERS)
        if (found.some((item) => !known?.includes(item.id)) || found.some(sharesIdentity)) {
          setMatches(found)
          requestAnimationFrame(() => matchRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
          return
        }
      }
      setBusy('Saving…')
      const payload = payloadFromForm(form, documents)
      const client = isEdit ? await updateClient(clientId, payload) : await createClient(payload)
      done.current = true
      if (!isEdit && returnTo && client?.id && (!leaving || blocker.location.pathname === returnTo.split('?')[0])) {
        showSuccessToast('Client created successfully.')
        navigate(`${returnTo}${returnTo.includes('?') ? '&' : '?'}newClientId=${encodeURIComponent(client.id)}`, { state: { newClientId: client.id, caseQuickAddDraft: location.state?.caseQuickAddDraft } })
      } else if (leaving) {
        showSuccessToast(`Client ${isEdit ? 'updated' : 'created'} successfully.`)
        blocker.proceed()
      } else {
        const id = client?.id || clientId
        navigate(id ? `/clients/${id}` : '/clients', { state: { savedClient: isEdit ? 'updated' : 'created' } })
      }
    } catch (reason) {
      // A refusal (400) says what is wrong; sending it again cannot work.
      setError(reason.status === 400 ? { message: reason.message } : { message: SAVE_FAILED, retry: true })
    } finally {
      if (leaving && !done.current) blocker.reset()
      saving.current = false
      setBusy('')
    }
  }

  // The server refuses a second client with the same CNIC or passport, so
  // those matches cannot be saved anyway. Shared phones and emails can.
  const identityChanged = !isEdit || ['cnic_number', 'passport_number'].some((field) => !sameIdentifier(form[field], saved.form[field]))
  const sharesIdentity = (item) => identityChanged && Boolean(item.matched_fields?.includes('CNIC / Passport'))
  const blocked = matches.some(sharesIdentity)

  if (searchParams.get('readonly') === '1' && clientId) return <Navigate replace to={`/clients/${clientId}`} />

  const home = isEdit ? `/clients/${clientId}` : returnTo || '/clients'
  const input = (field, props = {}) => <input aria-invalid={Boolean(shown(field))} name={field} onChange={(event) => setField(field, event.target.value)} value={form[field]} {...props} />
  const title = isEdit ? 'Edit Client' : 'Add New Client'

  return (
    <section aria-label={title} className="lw-dash cl-page cl-add">
      <header className="cl-head">
        <div><Breadcrumb parent="Clients" to="/clients">{title}</Breadcrumb><h1>{title}</h1><p>{isEdit ? 'Update this client’s details.' : 'Takes about a minute. Documents can be added later.'}</p></div>
        <div className="cl-actions"><GuideLink /></div>
      </header>

      {load !== 'ready' ? (
        <section className="lw-card">{load === 'error'
          ? <EmptyState action={<button className="lw-btn is-tonal" onClick={() => { setLoad('loading'); setAttempt(attempt + 1) }} type="button"><Sym name="refresh" size={20} />Try again</button>} icon="cloud_off" title="We couldn’t load this client">Check your internet connection and try again.</EmptyState>
          : <div aria-label="Loading client" className="lw-skeleton-rows" role="status">{[1, 2, 3, 4, 5].map((row) => <div key={row}><span><b /><b /></span><span><b /><b /></span></div>)}</div>}</section>
      ) : (
        <div className="cl-form-grid">
          <form className="lw-card cl-form" id="client-form" noValidate onSubmit={(event) => { event.preventDefault(); save() }} ref={formRef}>
            <div className="is-wide"><h2>{company ? 'Company / firm details' : 'Client details'}</h2><p>Fields marked * are required.</p></div>
            <div className="cl-field is-wide"><span>Client type *</span>
              <Segmented label="Client type" name="clientType" onChange={(type) => (isEdit ? setNextType(type) : applyType(type))} options={[['individual', 'Individual', 'person'], ['company', 'Company / Firm', 'domain']]} required value={form.clientType} />
            </div>

            {showProblems && problems.length > 0 && <div className="cl-banner is-error is-wide" role="alert"><Sym name="warning" size={20} /><p>{problems.length === 1 ? '1 field needs' : `${problems.length} fields need`} attention before you save.</p><button className="lw-link" onClick={goToProblem} type="button">Review now</button><button aria-label="Dismiss" className="lw-icon-btn" onClick={() => setShowProblems(false)} type="button"><Sym name="close" size={20} /></button></div>}
            {error && <div className="cl-banner is-error is-wide" role="alert"><Sym name="warning" size={20} /><p>{error.message}</p>{error.retry && <button className="lw-link" onClick={() => save()} type="button">Try again</button>}<button aria-label="Dismiss" className="lw-icon-btn" onClick={() => setError(null)} type="button"><Sym name="close" size={20} /></button></div>}
            {matches.length > 0 && <div className="cl-banner is-warning is-wide" ref={matchRef} role="alert"><Sym name="warning" size={20} />
              <div>
                <p>{blocked ? 'This CNIC / passport number already belongs to a client, so it cannot be saved again. Open that profile or correct the number.' : 'Possible duplicate. Open the existing profile, or save anyway if this is a different client.'}</p>
                <ul>{matches.map((item) => <li key={item.id}><span><b>{item.name}</b> ({joinDots(displayClientNumber(item), item.status)}) · same {item.matched_fields.join(', ')}</span><a className="lw-link" href={`/clients/${item.id}`} rel="noreferrer" target="_blank"><Sym name="open_in_new" size={18} />View client</a></li>)}</ul>
              </div>
              {!blocked && <button className="lw-btn is-tonal" disabled={Boolean(busy)} onClick={() => save({ known: matches.map((item) => item.id) })} type="button">Save anyway</button>}
            </div>}

            {company ? <>
              <Field error={shown('name')} hint="As registered" label="Company / Firm Name" required>{input('name', { autoComplete: 'organization', maxLength: 220, onBlur: () => touch('name'), placeholder: 'Raza & Co. (Pvt.) Ltd.' })}</Field>
              <Field hint="Optional" label="Authorized Representative">{input('authorized_representative', { maxLength: 220, placeholder: 'Usman Malik, Company Secretary' })}</Field>
              <Field hint="Optional" label="Registration Number">{input('registration_number', { placeholder: 'SECP registration number' })}</Field>
              <Field error={shown('ntn_number')} hint="Optional" label="NTN / Tax ID">{input('ntn_number', { inputMode: 'numeric', maxLength: 9, onBlur: () => touch('ntn_number'), placeholder: '1234567-8' })}</Field>
            </> : <>
              <Field error={shown('name')} hint="As written on the CNIC or passport" label="Full Name" required>{input('name', { autoComplete: 'name', maxLength: 220, onBlur: () => touch('name'), placeholder: 'Ahmed Raza' })}</Field>
              <Field {...identifier('cnic_number')} hint="13-digit CNIC, or a passport number" label="CNIC / Passport Number" required>{input('cnic_number', { autoCapitalize: 'characters', onBlur: () => leaveField('cnic_number'), onChange: (event) => setField('cnic_number', formatIdentity(event.target.value)), placeholder: '35202-1234567-1', value: formatIdentity(form.cnic_number) })}</Field>
            </>}
            {company && <Field {...identifier('email')} hint="Invoices and updates go here" label="Official Email" required>{input('email', { autoComplete: 'email', onBlur: () => leaveField('email'), placeholder: 'info@company.com', type: 'email' })}</Field>}
            <Field {...identifier('phone')} hint={company ? 'Landline or mobile' : 'Used for calls and WhatsApp'} label={company ? 'Office Number' : 'Mobile Number'} prefix="+92" required>
              {input('phone', { autoComplete: 'tel-national', inputMode: 'tel', onBlur: () => leaveField('phone'), onChange: (event) => { const local = localPhone(event.target.value); setField('phone', local && `+92 ${local}`) }, placeholder: company ? '51 1234567' : '300 1234567', value: localPhone(form.phone) })}
            </Field>
            {!company && <Field {...identifier('email')} hint="Optional · invoices and updates go here" label="Email Address">{input('email', { autoComplete: 'email', onBlur: () => leaveField('email'), placeholder: 'name@example.com', type: 'email' })}</Field>}
            <Field hint="Optional" label={company ? 'Business Address' : 'Residential Address'} wide><textarea name="address" onChange={(event) => setField('address', event.target.value)} placeholder={company ? 'Office 4, 3rd Floor, Blue Area, Islamabad' : 'House 14, Street 7, Model Town, Lahore'} rows={3} value={form.address} /></Field>
            <Field hint="How this client came to you" label="Client Source"><select name="source" onChange={(event) => setField('source', event.target.value)} value={form.source}>{[...new Set([...CLIENT_SOURCES, form.source])].map((source) => <option key={source}>{source}</option>)}</select></Field>
            {isFirm && <>
              <Field hint="Optional" label="Practice Area"><select name="practice_area" onChange={(event) => setField('practice_area', event.target.value)} value={form.practice_area}><option value="">Select area</option>{[...new Set(['Civil', 'Criminal', 'Family', 'Corporate', 'Tax', 'Property', form.practice_area].filter(Boolean))].map((area) => <option key={area}>{area}</option>)}</select></Field>
              <Field label="Risk Level"><select name="risk_level" onChange={(event) => setField('risk_level', event.target.value)} value={form.risk_level}><option>Low</option><option>Normal</option><option>High</option></select></Field>
            </>}

            <div className="cl-field is-wide"><span>Supporting documents</span>
              <label className={`cl-drop ${dragging ? 'is-over' : ''}`} onDragLeave={() => setDragging(false)} onDragOver={(event) => { event.preventDefault(); setDragging(true) }} onDrop={(event) => { event.preventDefault(); setDragging(false); addFiles(event.dataTransfer.files) }}>
                <Sym className={uploading ? 'lw-spin' : ''} name={uploading ? 'progress_activity' : 'upload_file'} size={28} /><b>{uploading ? 'Uploading…' : 'Drag files here or browse'}</b><small>{CLIENT_IDENTITY_DOCUMENT_RULE}</small>
                <input accept={CLIENT_IDENTITY_DOCUMENT_ACCEPT} aria-label="Add supporting documents" disabled={uploading} multiple onChange={(event) => { const files = [...event.target.files]; event.target.value = ''; addFiles(files) }} type="file" />
              </label>
              {documents.length > 0 && <ul className="cl-files">{documents.map((item, index) => <li key={item.id || item.file || index}><Sym name="description" /><button className="cl-file-open" onClick={() => openFile(item)} type="button"><b>{item.name}</b><small>{typeof item.size === 'number' ? (item.size < 1_048_576 ? `${Math.max(1, Math.round(item.size / 1024))} KB · uploaded` : `${(item.size / 1_048_576).toFixed(1)} MB · uploaded`) : 'Uploaded document'}</small></button><button aria-label={`Remove ${item.name}`} className="lw-icon-btn" onClick={() => setDocuments(documents.filter((_, other) => other !== index))} type="button"><Sym name="delete" size={20} /></button></li>)}</ul>}
              <small>Optional · CNIC copy, engagement letter, authority letter</small>
            </div>
          </form>
          <aside className="lw-card cl-tips"><h3>Good to know</h3><ul>{tips.map(([icon, name, text]) => <li key={name}><Sym name={icon} size={20} /><span><b>{name}</b><small>{text}</small></span></li>)}</ul></aside>
        </div>
      )}

      {load === 'ready' && <footer className="cl-savebar">
        <button className="lw-btn is-text" onClick={() => navigate(home)} type="button">Cancel</button>
        <span role="status"><Sym name={problems.length ? 'info' : 'check_circle'} size={18} />{problems.length ? `${plural(problems.length, 'field')} left to complete` : 'All required fields complete'}</span>
        <button className="lw-btn is-outline" onClick={() => navigate(home)} type="button"><Sym name="arrow_back" size={20} />Back</button>
        <button className="lw-btn is-primary" disabled={Boolean(busy) || uploading} form="client-form" type="submit"><Sym className={busy ? 'lw-spin' : ''} name={busy ? 'progress_activity' : 'check'} size={20} />{busy || (isEdit ? 'Save Changes' : 'Save Client')}</button>
      </footer>}

      {blocker.state === 'blocked' && !busy && <Dialog cancelLabel="Keep editing" className="is-small" footer={<><button className="lw-btn is-outline" onClick={() => blocker.proceed()} type="button">Discard</button><button className="lw-btn is-primary" type="submit">Save</button></>} onClose={() => blocker.reset()} onSubmit={() => save({ leaving: true })} title="Save before you leave?"><p>You have client details that are not saved yet.</p></Dialog>}
      {nextType && <Dialog className="is-small" footer={<button className="lw-btn is-primary" type="submit">Change type</button>} onClose={() => setNextType('')} onSubmit={() => applyType(nextType)} title="Change client type?"><p>Changing to {nextType === 'company' ? 'Company / Firm' : 'Individual'} clears the identity details that do not apply to it. Review and save the client afterwards.</p></Dialog>}
    </section>
  )
}

/** Each client starts fresh, so "Add client" never shows the one being edited. */
function AddClient() {
  const [searchParams] = useSearchParams()
  return <ClientForm key={searchParams.get('clientId') || 'new'} />
}

export default AddClient
