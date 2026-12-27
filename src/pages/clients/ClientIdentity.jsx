import { useRef, useState } from 'react'
import Sym from '../../components/Sym'
import { previewIdentityDocument, removeIdentityDocument, updateClient, uploadIdentityDocument } from '../../services/clientService'
import { showSuccessToast } from '../../utils/appToast'
import { CLIENT_IDENTITY_DOCUMENT_ACCEPT, CLIENT_IDENTITY_DOCUMENT_RULE, validateClientIdentityDocument } from '../../utils/clientIdentityDocuments'
import { formatDateTime } from '../../utils/datePreferences'
import { identityKinds, isArchived, isCompany, withKind } from './clientData'
import { EmptyState, Panel, StatusChip } from './ClientParts'

const METHODS = ['Original ID reviewed in person', 'Remote video verification', 'Electronic identity check', 'Certified copy reviewed', 'Other']
const formOf = (client) => ({ kyc_status: client.kyc_status || 'Pending', identity_method: client.identity_method || '', kyc_notes: client.kyc_notes || '', aml_notes: client.aml_notes || '' })

/** How the client's identity was checked. Files are added and removed on Save. */
function ClientIdentity({ client, onChange }) {
  const picker = useRef(null)
  const [form, setForm] = useState(null)
  const [added, setAdded] = useState([])
  const [removed, setRemoved] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const editing = Boolean(form)
  const values = form || formOf(client)
  const documents = client.kyc_documents || []
  const kept = documents.filter((item) => !removed.includes(item.id))
  const kinds = identityKinds(isCompany(client))
  const set = (event) => setForm({ ...form, [event.target.name]: event.target.value })
  const stop = () => { setForm(null); setAdded([]); setRemoved([]); setError('') }

  const save = async (event) => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    // What is already saved stays saved when a later file fails, and is not sent twice.
    let current = client
    let files = documents
    const waiting = [...added]
    const leaving = [...removed]
    try {
      current = await updateClient(client.id, form)
      while (waiting.length) { files = [...files, await uploadIdentityDocument(client.id, withKind(waiting[0].file, waiting[0].kind))]; waiting.shift() }
      while (leaving.length) { await removeIdentityDocument(client.id, leaving[0]); const gone = leaving.shift(); files = files.filter((item) => item.id !== gone) }
      stop()
      showSuccessToast('Identity check saved.')
    } catch (reason) {
      setAdded(waiting)
      setRemoved(leaving)
      setError(reason.message || 'Could not save. Try again.')
    } finally {
      setBusy(false)
      if (current !== client) onChange({ ...current, kyc_documents: files })
    }
  }

  const preview = async (item) => {
    setError('')
    const page = window.open('', '_blank')
    if (!page) {
      setError('Your browser blocked the document tab. Allow pop-ups and try again.')
      return
    }
    try {
      const url = URL.createObjectURL(await previewIdentityDocument(client.id, item.id))
      page.location.href = url
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (reason) {
      page.close()
      setError(reason.message || 'Could not open this document.')
    }
  }

  const facts = [
    ...(isCompany(client) ? [['Registration number', client.registration_number], ['NTN / Tax ID', client.ntn_number], ['Authorized representative', client.authorized_representative]] : [['CNIC / Passport number', [client.cnic_number, client.passport_number].filter(Boolean).join(' / ')]]),
    ...(client.kyc_status === 'Verified' ? [['Verified by', client.kyc_verified_by_name || 'Not recorded'], ['Verified on', formatDateTime(client.kyc_verified_at, 'Not recorded')]] : []),
  ]

  return (
    <form onSubmit={save}>
      <Panel action={<div className="cl-actions"><StatusChip status={client.kyc_status || 'Pending'} />{!editing && !isArchived(client) && <button className="lw-btn is-tonal" onClick={() => setForm(formOf(client))} type="button"><Sym name="edit" size={20} />Edit</button>}</div>} detail="How this client’s identity was checked" title="KYC & identity">
        <dl className="cl-facts is-plain">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || '—'}</dd></div>)}</dl>
        <fieldset className="cl-kyc" disabled={!editing || busy}>
          <div className="lx-field"><span>Status</span><div className="lx-choices">{['Pending', 'Verified', ...(values.kyc_status === 'Needs documents' ? ['Needs documents'] : [])].map((status) => <label key={status}><input checked={values.kyc_status === status} name="kyc_status" onChange={set} type="radio" value={status} />{status}</label>)}</div></div>
          <label className="lx-field"><span>How it was checked</span><select name="identity_method" onChange={set} value={values.identity_method}><option value="">Select a method</option>{[...new Set([...METHODS, values.identity_method].filter(Boolean))].map((method) => <option key={method}>{method}</option>)}</select></label>
          <label className="lx-field"><span>Notes (optional)</span><textarea name="kyc_notes" onChange={set} rows={3} value={values.kyc_notes} /></label>
          <label className="lx-field"><span>Extra KYC / AML checks (only when required)</span><textarea name="aml_notes" onChange={set} rows={3} value={values.aml_notes} /></label>
        </fieldset>

        <div className="lw-card-head cl-subhead"><div><h3>Identity documents</h3><p>{CLIENT_IDENTITY_DOCUMENT_RULE}</p></div>{editing && <button className="lw-btn is-outline" disabled={busy} onClick={() => picker.current.click()} type="button"><Sym name="upload_file" size={20} />Add document</button>}</div>
        <input accept={CLIENT_IDENTITY_DOCUMENT_ACCEPT} aria-label="Add an identity document" hidden onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (!file) return
          const problem = validateClientIdentityDocument(file)
          setError(problem || '')
          if (!problem) setAdded([...added, { file, kind: kinds.find((kind) => kind.match.test(file.name))?.name || '' }])
        }} ref={picker} type="file" />
        {kept.length + added.length ? <ul className="lw-files">
          {kept.map((item) => <li key={item.id}><span className="lw-file-icon"><Sym name="badge" size={20} /></span><span className="cl-file-name"><b>{item.name}</b></span><button className="lw-btn is-tonal" onClick={() => preview(item)} type="button">View</button>{editing && <button aria-label={`Remove ${item.name}`} className="lw-icon-btn" disabled={busy} onClick={() => setRemoved([...removed, item.id])} type="button"><Sym name="delete" size={20} /></button>}</li>)}
          {added.map(({ file, kind }, index) => <li key={`${file.name}-${index}`}><span className="lw-file-icon"><Sym name="upload_file" size={20} /></span><span className="cl-file-name"><b>{file.name}</b><small>Uploads when you save</small></span><div className="cl-control cl-kind"><select aria-label={`Type of ${file.name}`} disabled={busy} onChange={(event) => setAdded(added.map((item, other) => (other === index ? { file, kind: event.target.value } : item)))} value={kind}><option value="">Other document</option>{kinds.map(({ name }) => <option key={name}>{name}</option>)}</select></div><button aria-label={`Remove ${file.name}`} className="lw-icon-btn" disabled={busy} onClick={() => setAdded(added.filter((_, other) => other !== index))} type="button"><Sym name="delete" size={20} /></button></li>)}
        </ul> : <EmptyState icon="badge" title="No identity documents yet" />}
        {removed.length > 0 && <p>{removed.length === 1 ? '1 document' : `${removed.length} documents`} will be removed when you save. <button className="lw-link" onClick={() => setRemoved([])} type="button">Undo</button></p>}
        {error && <p className="is-alert" role="alert">{error}</p>}
        {editing && <footer className="cl-pager"><button className="lw-btn is-text" disabled={busy} onClick={stop} type="button">Cancel</button><button className="lw-btn is-primary" disabled={busy} type="submit">{busy ? 'Saving…' : 'Save'}</button></footer>}
      </Panel>
    </form>
  )
}

export default ClientIdentity
