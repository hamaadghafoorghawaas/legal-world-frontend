import { useRef, useState } from 'react'
import Dialog from '../../components/Dialog'
import Sym from '../../components/Sym'
import { checkClientDuplicates, createClient } from '../../services/clientService'
import { plural } from '../clients/clientData'
import { emptyForm, formatIdentity, formErrors, IDENTIFIERS, localPhone, payloadFromForm } from '../clients/clientForm'
import { Segmented } from '../clients/ClientParts'

/** Adds a client without leaving the case form. */
function QuickClient({ onClose, onCreated }) {
  const [form, setForm] = useState(emptyForm)
  const [showErrors, setShowErrors] = useState(false)
  const [matches, setMatches] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const saving = useRef(false)
  const company = form.clientType === 'company'
  const errors = formErrors(form)

  const set = (field, value) => { setForm((current) => ({ ...current, [field]: value })); setMatches([]) }
  const changeType = (clientType) => {
    setForm((current) => ({ ...current, clientType, client_category: clientType === 'company' ? 'Company' : 'Individual', cnic_number: '' }))
    setShowErrors(false)
    setMatches([])
  }

  const save = async () => {
    setShowErrors(true)
    if (Object.keys(errors).length || saving.current) return
    saving.current = true
    setBusy(true)
    setError('')
    try {
      // A second press, after the matches were shown, saves anyway.
      if (!matches.length) {
        const found = (await checkClientDuplicates(Object.fromEntries(IDENTIFIERS.map((field) => [field, form[field]])))).matches || []
        if (found.length) { setMatches(found); return }
      }
      onCreated(await createClient(payloadFromForm(form, [])))
    } catch (reason) {
      setError(reason.status === 400 ? reason.message : 'Could not add the client. Check your connection and try again.')
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  const field = (name, label, { hint, required, wide, ...props } = {}) => {
    const problem = showErrors ? errors[name] : ''
    return (
      <label className={`lx-field ${wide ? 'is-wide' : ''}`}>
        <span>{label}{required && ' *'}</span>
        <input aria-invalid={Boolean(problem)} aria-required={required} name={name} onChange={(event) => set(name, event.target.value)} value={form[name]} {...props} />
        {(problem || hint) && <small className={problem ? 'is-alert' : undefined} role={problem ? 'alert' : undefined}>{problem || hint}</small>}
      </label>
    )
  }

  return (
    <Dialog busy={busy} footer={<button className="lw-btn is-primary" disabled={busy} type="submit"><Sym className={busy ? 'lw-spin' : ''} name={busy ? 'progress_activity' : 'person_add'} size={20} />{busy ? 'Saving…' : matches.length ? 'Add anyway' : 'Add client'}</button>} onClose={onClose} onSubmit={save} title="Quick Add Client">
      <Segmented label="Client type" name="quick-client-type" onChange={changeType} options={[['individual', 'Individual', 'person'], ['company', 'Company', 'domain']]} required value={form.clientType} />
      {field('name', company ? 'Company name' : 'Full name', { required: true, maxLength: 220, placeholder: company ? 'Raza & Co. (Pvt.) Ltd.' : 'Ahmed Raza' })}
      <div className="cl-pair">
        {field('phone', 'Phone', { required: true, hint: 'Used for calls and WhatsApp', inputMode: 'tel', value: localPhone(form.phone), placeholder: company ? '51 1234567' : '300 1234567', onChange: (event) => { const local = localPhone(event.target.value); set('phone', local && `+92 ${local}`) } })}
        {company ? field('email', 'Email', { required: true, placeholder: 'info@company.com', type: 'email' }) : field('cnic_number', 'CNIC / Passport', { required: true, autoCapitalize: 'characters', placeholder: '35202-1234567-1', onChange: (event) => set('cnic_number', formatIdentity(event.target.value)) })}
        {!company && field('email', 'Email', { placeholder: 'name@example.com', type: 'email' })}
        {field('city', 'City', { placeholder: 'e.g. Lahore', wide: company })}
      </div>
      {matches.length > 0 && <div className="cl-banner is-warning" role="alert"><Sym name="warning" size={20} /><p>{plural(matches.length, 'client')} may be the same: {matches.map((item) => `${item.name} (same ${item.matched_fields.join(', ')})`).join('; ')}. You can close this and pick the existing client instead.</p></div>}
      {error && <p className="is-alert" role="alert">{error}</p>}
      <p className="cs-hint"><Sym name="info" size={18} />You can complete the full client profile later from Clients.</p>
    </Dialog>
  )
}

export default QuickClient
