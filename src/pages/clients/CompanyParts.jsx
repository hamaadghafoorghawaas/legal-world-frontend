import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Dialog from '../../components/Dialog'
import Sym from '../../components/Sym'
import { createCompanyContact, fetchCompanyContacts, fetchCompanyDocument, fetchCompanyDocuments, openDocument, removeCompanyContact, removeCompanyDocument, updateCompanyContact, uploadCompanyDocument } from '../../services/clientService'
import { COMPANY_DOCUMENT_ACCEPT, validateCompanyDocument } from '../../utils/clientIdentityDocuments'
import { displayPhone } from '../../utils/phoneNumber'
import { phoneError } from './clientForm'
import { initials, joinDots, shortDate, useLoad } from './clientData'
import { EmptyState, MoreMenu, Panel } from './ClientParts'

const rowsOf = (data) => (Array.isArray(data) ? data : data?.results || [])

export function CompanyDetails({ client }) {
  const rows = [['Registration number', client.registration_number], ['NTN / Tax ID', client.ntn_number], ['Authorized representative', client.authorized_representative], ['Business address', client.address]]
  return (
    <Panel action={<Link className="lw-link" to={`/clients/new?clientId=${client.id}`}><Sym name="edit" size={18} />Edit</Link>} title="Company details">
      <dl className="cl-facts is-plain">{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || '—'}</dd></div>)}</dl>
    </Panel>
  )
}

function RemoveDialog({ name, onClose, onRemove }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const remove = async () => {
    setBusy(true)
    try {
      await onRemove()
    } catch (reason) {
      setError(reason.message || 'Could not remove this. Try again.')
      setBusy(false)
    }
  }
  return <Dialog busy={busy} className="is-small" footer={<button className="lw-btn is-primary" disabled={busy} type="submit">{busy ? 'Removing…' : 'Remove'}</button>} onClose={onClose} onSubmit={remove} title="Remove this?"><p>{name} will be removed from this client.</p>{error && <p className="is-alert" role="alert">{error}</p>}</Dialog>
}

function ContactDialog({ contact, onClose, onSave }) {
  const [form, setForm] = useState(contact)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [phoneProblem, setPhoneProblem] = useState('')
  const field = (name, label, props, problem) => <label className="lx-field"><span>{label}</span><input aria-invalid={Boolean(problem)} onChange={(event) => setForm({ ...form, [name]: event.target.value })} value={form[name] || ''} {...props} />{problem && <small className="is-alert" role="alert">{problem}</small>}</label>
  const save = async () => {
    // As on the server, an older number that was not touched is left alone.
    const problem = form.mobile_number === contact.mobile_number ? '' : phoneError(form.mobile_number)
    setPhoneProblem(problem)
    if (problem) return
    setBusy(true)
    setError('')
    try {
      await onSave(form)
    } catch (reason) {
      setError(reason.message || 'Could not save this contact. Try again.')
      setBusy(false)
    }
  }
  return (
    <Dialog busy={busy} footer={<button className="lw-btn is-primary" disabled={busy || !form.full_name.trim()} type="submit">{busy ? 'Saving…' : 'Save contact'}</button>} onClose={onClose} onSubmit={save} title={contact.id ? 'Edit contact' : 'Add contact'}>
      {field('full_name', 'Full name *', { required: true })}
      {field('designation', 'Role')}
      <div className="cl-pair">{field('mobile_number', 'Mobile number', { type: 'tel', placeholder: '0300 1234567' }, phoneProblem)}{field('email', 'Email address', { type: 'email' })}</div>
      <label className="cl-check"><input checked={Boolean(form.is_primary)} onChange={(event) => setForm({ ...form, is_primary: event.target.checked })} type="checkbox" />Primary contact</label>
      {error && <p className="is-alert" role="alert">{error}</p>}
    </Dialog>
  )
}

export function CompanyContacts({ client }) {
  const load = useLoad(() => fetchCompanyContacts(client.id))
  const [editing, setEditing] = useState(null)
  const [removing, setRemoving] = useState(null)
  const [error, setError] = useState('')
  const contacts = rowsOf(load.data)
  // The representative counts as a contact until one with that name is added.
  const representative = client.authorized_representative?.trim()
  const listed = contacts.some((item) => item.full_name.trim().toLowerCase() === representative?.toLowerCase())
  const shown = representative && !listed ? [{ id: 'representative', full_name: representative, designation: 'Authorized representative', is_primary: !contacts.some((item) => item.is_primary) }, ...contacts] : contacts
  const makePrimary = (contact) => {
    setError('')
    updateCompanyContact(client.id, contact.id, { is_primary: true }).then(load.reload).catch((reason) => setError(reason.message || 'Could not update this contact.'))
  }
  const save = async (form) => {
    if (form.id) await updateCompanyContact(client.id, form.id, form)
    else await createCompanyContact(client.id, form)
    setEditing(null)
    load.reload()
  }
  return (
    <>
      <Panel action={<button className="lw-btn is-tonal" onClick={() => setEditing({ full_name: '', designation: '', mobile_number: '', email: '', is_primary: !contacts.length })} type="button"><Sym name="person_add" size={20} />Add contact</button>} empty={!shown.length && <EmptyState icon="contacts" title="No contact persons yet" />} load={load} title="Contact persons">
        {error && <p className="is-alert" role="alert">{error}</p>}
        <ul className="cl-people">{shown.map((contact) => (
          <li key={contact.id}>
            <span className="cl-avatar">{initials(contact.full_name)}</span>
            <span><b>{contact.full_name}{contact.is_primary && <em className="lw-chip tone-new">Primary</em>}</b><small>{joinDots(contact.designation, displayPhone(contact.mobile_number), contact.email)}</small></span>
            {contact.id !== 'representative' && <MoreMenu items={[
              { label: 'Edit', icon: 'edit', onClick: () => setEditing(contact) },
              { label: 'Make primary', icon: 'keep', onClick: () => makePrimary(contact), hidden: contact.is_primary },
              { label: 'Remove', icon: 'delete', onClick: () => setRemoving(contact) },
            ]} label={`Actions for ${contact.full_name}`} />}
          </li>
        ))}</ul>
      </Panel>
      {/* Outside the panel: it does not render its children while the list is empty. */}
      {editing && <ContactDialog contact={editing} onClose={() => setEditing(null)} onSave={save} />}
      {removing && <RemoveDialog name={removing.full_name} onClose={() => setRemoving(null)} onRemove={async () => { await removeCompanyContact(client.id, removing.id); setRemoving(null); load.reload() }} />}
    </>
  )
}

export function CompanyDocuments({ clientId }) {
  const load = useLoad(() => fetchCompanyDocuments(clientId))
  const picker = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [removing, setRemoving] = useState(null)
  const documents = rowsOf(load.data)
  const upload = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const problem = validateCompanyDocument(file)
    setError(problem)
    if (problem) return
    setBusy(true)
    try {
      await uploadCompanyDocument(clientId, file)
      load.reload()
    } catch (reason) {
      setError(reason.message || 'Could not upload this document. Try again.')
    } finally {
      setBusy(false)
    }
  }
  const open = (item) => {
    setError('')
    openDocument(item.name, () => fetchCompanyDocument(clientId, item.id)).catch((reason) => setError(reason.message || 'Could not open this document.'))
  }
  return (
    <Panel action={<button className="lw-btn is-tonal" disabled={busy} onClick={() => picker.current.click()} type="button"><Sym className={busy ? 'lw-spin' : ''} name={busy ? 'progress_activity' : 'add'} size={20} />{busy ? 'Uploading…' : 'Add document'}</button>} detail="Registration certificate, authority letter and other company papers · PDF, Word, PNG or JPEG, up to 10 MB" load={load} title="Company documents">
      <input accept={COMPANY_DOCUMENT_ACCEPT} aria-label="Add a company document" hidden onChange={upload} ref={picker} type="file" />
      {error && <p className="is-alert" role="alert">{error}</p>}
      {documents.length ? <ul className="lw-files">{documents.map((item) => <li key={item.id}><span className="lw-file-icon"><Sym name="description" size={20} /></span><button className="cl-file-open" onClick={() => open(item)} type="button"><b>{item.name}</b><small>{shortDate(item.created_at)}</small></button><button aria-label={`Remove ${item.name}`} className="lw-icon-btn" onClick={() => setRemoving(item)} type="button"><Sym name="delete" size={20} /></button></li>)}</ul> : <EmptyState icon="description" title="No company documents yet" />}
      {removing && <RemoveDialog name={removing.name} onClose={() => setRemoving(null)} onRemove={async () => { await removeCompanyDocument(clientId, removing.id); setRemoving(null); load.reload() }} />}
    </Panel>
  )
}
