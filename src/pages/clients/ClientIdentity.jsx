import { FileText, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { previewIdentityDocument, removeIdentityDocument, updateClient, uploadIdentityDocument } from '../../services/clientService'

const methods = ['Original ID reviewed in person', 'Remote video verification', 'Electronic identity check', 'Certified copy reviewed', 'Other']

export default function ClientIdentity({ client, onChange }) {
  const [form, setForm] = useState({
    kyc_status: client.kyc_status || 'Pending',
    identity_method: client.identity_method || '',
    kyc_notes: client.kyc_notes || '',
    aml_notes: client.aml_notes || '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [preview, setPreview] = useState(null)
  const fileInput = useRef(null)
  const identityFields = client.client_type?.toLowerCase() === 'company'
    ? [
        ['Registration Number', client.registration_number],
        ['NTN', client.ntn_number],
        ['Authorized Representative', client.authorized_representative],
      ]
    : [['CNIC / Passport Number', [client.cnic_number].filter(Boolean).join(' / ')]]
  const update = (event) => setForm({ ...form, [event.target.name]: event.target.value })
  const run = async (action, message = '') => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await action()
      setNotice(message)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  const documents = client.kyc_documents || []

  return (
    <div className="client-identity local-action-flow">
      <div className="company-overview-heading">
        <div><h2>Client Identity</h2><p>Record how this client’s identity was checked.</p></div>
        <div className="client-detail-badges"><span className={client.kyc_status === 'Verified' ? 'is-verified' : 'is-review'}>{client.kyc_status || 'Pending'}</span></div>
      </div>
      <h3>Identity Details</h3>
      <div className="client-detail-grid">
        {identityFields.map(([label, value]) => (
          <article className="client-detail-field" key={label}><span>{label}</span><strong>{value || '—'}</strong></article>
        ))}
      </div>
      <form onSubmit={(event) => {
        event.preventDefault()
        if (!busy) run(async () => onChange(await updateClient(client.id, form)), 'Identity verification saved.')
      }}>
        <fieldset disabled={busy}>
          <legend>Identity Verification</legend>
          <div className="client-identity-grid">
            {['Pending', 'Verified', ...(form.kyc_status === 'Needs documents' ? ['Needs documents'] : [])].map((status) => (
              <label className="client-identity-status" key={status}>
                <input checked={form.kyc_status === status} name="kyc_status" onChange={update} type="radio" value={status} /> {status}
              </label>
            ))}
            <label>Verification Method
              <select name="identity_method" onChange={update} value={form.identity_method}>
                <option value="">Select verification method</option>
                {[...new Set([...methods, form.identity_method].filter(Boolean))].map((method) => <option key={method}>{method}</option>)}
              </select>
            </label>
            <label>Verification Notes (Optional)
              <textarea name="kyc_notes" onChange={update} placeholder="Brief details, if needed" value={form.kyc_notes} />
            </label>
          </div>
          <p className="client-identity-note">Record the checks performed and any follow-up needed.</p>
          <div className="company-modal-actions"><button className="primary-button" type="submit">Save Identity Verification</button></div>
          <details>
            <summary>Advanced KYC / AML (only when required)</summary>
            <label>Additional checks and follow-up notes
              <textarea name="aml_notes" onChange={update} value={form.aml_notes} />
            </label>
          </details>
        </fieldset>
      </form>
      {error && <p className="company-form-error" role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      <section className="company-overview-section">
        <div className="company-overview-heading">
          <div><h3>Supporting Documents (Optional)</h3><p>PDF, PNG or JPEG · up to 10 MB</p></div>
          <button className="secondary-button client-identity-upload" disabled={busy} type="button" onClick={() => fileInput.current?.click()}>
            <Upload aria-hidden="true" size={17} /> Add Document
          </button>
            <input accept=".pdf,.png,.jpg,.jpeg" disabled={busy} hidden ref={fileInput} type="file" onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) run(async () => {
                const document = await uploadIdentityDocument(client.id, file)
                onChange({ ...client, kyc_documents: [...documents, document] })
              }, 'Document added.')
            }} />
        </div>
        {documents.length ? <div className="company-document-list">{documents.map((document) => (
          <article key={document.id}>
            <strong>{document.name}</strong>
            <div className="client-identity-actions">
              <button className="secondary-button" disabled={busy} type="button" onClick={() => run(async () => {
                const blob = await previewIdentityDocument(client.id, document.id)
                if (preview) URL.revokeObjectURL(preview.url)
                setPreview({ url: URL.createObjectURL(blob), name: document.name, type: blob.type })
              })}>Preview</button>
              <button className="secondary-button" disabled={busy} type="button" onClick={() => {
                if (window.confirm('Remove this supporting document?')) run(async () => {
                  await removeIdentityDocument(client.id, document.id)
                  onChange({ ...client, kyc_documents: documents.filter((item) => item.id !== document.id) })
                }, 'Document removed.')
              }}>Remove</button>
            </div>
          </article>
        ))}</div> : <div className="client-identity-document-empty">
          <FileText aria-hidden="true" size={24} />
          <span>No supporting documents yet.</span>
        </div>}
        {preview && <div className="client-identity-preview">
          <button className="secondary-button" type="button" onClick={() => {
            URL.revokeObjectURL(preview.url)
            setPreview(null)
          }}>Close Preview</button>
          {preview.type.startsWith('image/') ? <img alt={preview.name} src={preview.url} />
            : preview.type === 'application/pdf' ? <iframe src={preview.url} title={preview.name} />
              : <a download={preview.name} href={preview.url}>Download {preview.name}</a>}
        </div>}
      </section>
    </div>
  )
}
