import { ArrowLeft, FilePlus2, Pencil, Plus, Upload, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ClientIdentity from './ClientIdentity'
import ClientActivity from './ClientActivity'
import { ClientBillingTab, ClientDocumentsTab, ClientHearingsTab, ClientTasksTab, ClientWorkSummary } from './ClientWorkTabs'
import { createCompanyContact, removeCompanyContact, updateCompanyContact, fetchClient, fetchClientCases, fetchClientOverview, fetchCompanyContacts, fetchCompanyDocuments, removeCompanyDocument, updateClient, uploadCompanyDocument } from '../../services/clientService'
import { formatDate as formatPreferredDate } from '../../utils/datePreferences'
import { displayCaseNumber } from '../../utils/caseNumber'
import { displayClientNumber } from '../../utils/clientNumber'
import { displayPhone } from '../../utils/phoneNumber'

const formatDate = (value) => formatPreferredDate(value, '—')

const initials = (name) => String(name || 'Client').split(' ').filter(Boolean).map((part) => part[0]).join('').slice(0, 2).toUpperCase()

function DetailCard({ label, children }) {
  const isAddress = /address/i.test(label)
  return <article className={`client-detail-field ${isAddress ? 'is-address' : ''}`}><span>{label}</span><strong>{children || '—'}</strong></article>
}

function ClientDetails() {
  const { id } = useParams()
  const [client, setClient] = useState(null)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState('Overview')
  const [contacts, setContacts] = useState([])
  const [documents, setDocuments] = useState([])
  const [linkedCases, setLinkedCases] = useState([])
  const [casesLoading, setCasesLoading] = useState(false)
  // Billing, hearings, tasks and documents, loaded once for the summary and tabs.
  const [overviewState, setOverviewState] = useState({ id: null, data: null })
  const overview = overviewState.id === id ? overviewState.data : null
  const overviewLoading = overviewState.id !== id
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const fileInput = useRef(null)

  useEffect(() => {
    let active = true
    fetchClient(id)
      .then((data) => active && setClient(data))
      .catch((requestError) => active && setError(requestError.message || 'Unable to load client details.'))
    return () => { active = false }
  }, [id])

  useEffect(() => {
    let active = true
    fetchClientOverview(id)
      .then((data) => active && setOverviewState({ id, data }))
      .catch(() => active && setOverviewState({ id, data: null }))
    return () => { active = false }
  }, [id])

  const loadCompanyResources = async () => {
    const [contactData, documentData] = await Promise.all([fetchCompanyContacts(id), fetchCompanyDocuments(id)])
    setContacts(Array.isArray(contactData) ? contactData : contactData.results || [])
    setDocuments(Array.isArray(documentData) ? documentData : documentData.results || [])
  }

  useEffect(() => {
    if (client?.client_type?.toLowerCase() === 'company') {
      Promise.resolve().then(loadCompanyResources).catch((requestError) => setError(requestError.message || 'Unable to load company details.'))
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client?.id, client?.client_type])

  useEffect(() => {
    if (activeTab !== 'Cases') return undefined
    let active = true
    setCasesLoading(true)
    fetchClientCases(id)
      .then((items) => active && setLinkedCases(Array.isArray(items) ? items : []))
      .catch((requestError) => active && setError(requestError.message || 'Unable to load linked cases.'))
      .finally(() => active && setCasesLoading(false))
    return () => { active = false }
  }, [activeTab, id])

  const clientType = useMemo(() => client?.client_type || 'Individual', [client])
  if (error) return <section className="client-detail-page"><Link className="client-detail-back" to="/clients"><ArrowLeft size={20} />Back to Clients</Link><p className="client-detail-error" role="alert">{error}</p></section>
  if (!client) return <section className="client-detail-page"><Link className="client-detail-back" to="/clients"><ArrowLeft size={20} />Back to Clients</Link><p className="client-detail-loading">Loading client profile…</p></section>

  const tabs = ['Overview', 'Cases', 'Hearings', 'Tasks', 'Documents', 'Billing', 'Client Identity', 'Activity History']
  const isCompany = clientType.toLowerCase() === 'company'
  const identityStatus = client.kyc_status || 'Pending'
  const representative = client.authorized_representative?.trim()
  const representativeAlreadyListed = contacts.some(
    (contact) => contact.full_name.trim().toLowerCase() === representative?.toLowerCase(),
  )
  const visibleContacts = representative && !representativeAlreadyListed
    ? [{
        id: 'authorized-representative',
        full_name: representative,
        designation: 'Authorized Representative',
        is_primary: !contacts.some((contact) => contact.is_primary),
      }, ...contacts]
    : contacts
  const openCompanyModal = (type, contact) => {
    setFormError('')
    setForm(type === 'company' ? {
      registration_number: client.registration_number || '', ntn_number: client.ntn_number || '',
      authorized_representative: client.authorized_representative || '', address: client.address || '',
    } : contact || { full_name: '', designation: '', mobile_number: '', email: '', is_primary: contacts.length === 0 })
    setModal(type)
  }
  const closeModal = () => !saving && setModal(null)
  const updateField = (field, value) => setForm((current) => ({ ...current, [field]: value }))
  const saveModal = async (event) => {
    event.preventDefault()
    setFormError('')
    setSaving(true)
    try {
      if (modal === 'company') {
        const updated = await updateClient(id, form)
        setClient(updated)
      } else {
        if (modal === 'edit-contact') await updateCompanyContact(id, form.id, form)
        else await createCompanyContact(id, form)
        await loadCompanyResources()
      }
      setModal(null)
    } catch (requestError) { setFormError(requestError.message || 'Unable to save changes.') } finally { setSaving(false) }
  }
  const manageContact = async (contact, remove) => {
    if (remove && !window.confirm(`Remove ${contact.full_name}?`)) return
    setSaving(true)
    setFormError('')
    try {
      if (remove) await removeCompanyContact(id, contact.id)
      else await updateCompanyContact(id, contact.id, { is_primary: true })
      await loadCompanyResources()
    } catch (err) {
      setFormError(err.message || 'Unable to update contacts.')
    } finally {
      setSaving(false)
    }
  }
  const handleUpload = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    setFormError('')
    setSaving(true)
    try { await uploadCompanyDocument(id, file); await loadCompanyResources() } catch (requestError) { setFormError(requestError.message || 'Unable to upload document.') } finally { setSaving(false); event.target.value = '' }
  }
  const handleRemoveDocument = async (documentId) => {
    if (!window.confirm('Remove this company document?')) return
    try { await removeCompanyDocument(id, documentId); await loadCompanyResources() } catch (requestError) { setError(requestError.message || 'Unable to remove document.') }
  }

  return (
    <section className="client-detail-page" aria-label="Client details">
      <Link className="client-detail-back" to="/clients"><ArrowLeft size={20} />Back to Clients</Link>

      <header className="client-detail-hero">
        <span className="client-detail-avatar">{initials(client.name)}</span>
        <div className="client-detail-heading">
          <p>{displayClientNumber(client)} · {clientType.toUpperCase()} CLIENT</p>
          <h1>{client.name || 'Client'}</h1>
          <div className="client-detail-badges"><span className="is-status">{client.status || 'Active'}</span><span className={identityStatus.toLowerCase() === 'verified' ? 'is-verified' : 'is-review'}>KYC: {identityStatus}</span></div>
        </div>
        <div className="client-detail-actions">
          <Link className="secondary-button" to={`/clients/new?clientId=${client.id}`}><Pencil size={19} />Edit Client</Link>
          <Link className="primary-button local-action-flow" to={`/cases/new?clientId=${client.id}`}><Plus size={20} />Create Case</Link>
          <Link className="secondary-button" to={`/documents/upload?clientId=${client.id}`}><FilePlus2 size={19} />Add Document</Link>
        </div>
      </header>

      <section className="client-detail-stats" aria-label="Client summary">
        <DetailCard label="Linked Cases">{client.linked_cases ?? client.active_cases ?? 0}</DetailCard>
        <DetailCard label="Client Type">{clientType}</DetailCard>
        <DetailCard label="Last Activity">{formatDate(client.last_activity)}</DetailCard>
        <DetailCard label="Last Updated">{formatDate(client.updated_at || client.last_updated || client.created_at)}</DetailCard>
      </section>

      <ClientWorkSummary onOpen={setActiveTab} overview={overview} />

      <section className="client-detail-content">
        <nav className="client-detail-tabs" aria-label="Client detail sections">
          {tabs.map((tab) => <button className={activeTab === tab ? 'is-active' : ''} key={tab} onClick={() => setActiveTab(tab)} type="button">{tab}</button>)}
        </nav>
        {activeTab === 'Overview' ? isCompany ? <div className="company-overview">
          <div className="client-detail-overview">
            <section className="client-detail-section">
              <div className="client-detail-section-heading"><div><p>Organisation record</p><h2>Company Information</h2></div><span>Company</span></div>
              <div className="client-detail-grid">
                <DetailCard label="Company / Firm Name">{client.name}</DetailCard>
                <DetailCard label="Registration Number">{client.registration_number}</DetailCard>
                <DetailCard label="NTN Number">{client.ntn_number}</DetailCard>
                <DetailCard label="Client Source">{client.source}</DetailCard>
                <DetailCard label="Client Since">{formatDate(client.created_at)}</DetailCard>
                <DetailCard label="Primary Matter">{client.primary_case}</DetailCard>
              </div>
            </section>
            <section className="client-detail-section">
              <div className="client-detail-section-heading"><div><p>How to reach them</p><h2>Contact Information</h2></div></div>
              <div className="client-detail-grid">
                <DetailCard label="Mobile Number">{displayPhone(client.phone)}</DetailCard>
                <DetailCard label="Email Address">{client.email}</DetailCard>
                <DetailCard label="Address">{client.address}</DetailCard>
              </div>
            </section>
          </div>
          <section className="company-overview-section">
            <div className="company-overview-heading"><div><h2>Company Details</h2><p>Registration and legal representative details.</p></div><button className="secondary-button" onClick={() => openCompanyModal('company')} type="button"><Pencil size={17} /> Edit Company Details</button></div>
            <div className="company-detail-list"><DetailCard label="Registration Number">{client.registration_number}</DetailCard><DetailCard label="NTN">{client.ntn_number}</DetailCard><DetailCard label="Authorized Representative">{client.authorized_representative}</DetailCard><DetailCard label="Business Address">{client.address}</DetailCard></div>
          </section>
          <section className="company-overview-section">
            <div className="company-overview-heading"><div><h2>Contact Persons</h2><p>Keep several contacts and select one primary person.</p></div><button className="primary-button" onClick={() => openCompanyModal('contact')} type="button"><Plus size={18} /> Add Contact</button></div>
            {!modal && formError && <p className="company-form-error" role="alert">{formError}</p>}
            {visibleContacts.length ? <div className="company-contact-list local-action-flow">
              {visibleContacts.map((contact) => <article key={contact.id}>
                <div>
                  <strong>{contact.full_name} {contact.is_primary && <span>Primary Contact</span>}</strong>
                  <p>{[contact.designation, displayPhone(contact.mobile_number), contact.email].filter(Boolean).join(' · ')}</p>
                </div>
                {contact.id !== 'authorized-representative' && <div className="company-contact-actions">
                  {!contact.is_primary && <button className="secondary-button" disabled={saving} onClick={() => manageContact(contact, false)} type="button">Set Primary</button>}
                  <button className="secondary-button" disabled={saving} onClick={() => openCompanyModal('edit-contact', contact)} type="button">Edit</button>
                  <button className="secondary-button" disabled={saving} onClick={() => manageContact(contact, true)} type="button">Remove</button>
                </div>}
              </article>)}
            </div> : <p className="company-empty">No contact persons added yet.</p>}
          </section>
          <section className="company-overview-section">
            <div className="company-overview-heading"><div><h2>Company Documents</h2><p>Registration certificate, authority letter and other references.</p></div><button className="secondary-button" disabled={saving} onClick={() => fileInput.current?.click()} type="button"><Upload size={17} /> Add Document</button><input accept=".pdf,.doc,.docx,.png,.jpg,.jpeg" hidden onChange={handleUpload} ref={fileInput} type="file" /></div>
            {formError && <p className="company-form-error" role="alert">{formError}</p>}
            {documents.length ? <div className="company-document-list">{documents.map((document) => <article key={document.id}><div><a href={document.file_url || document.file} rel="noreferrer" target="_blank">{document.name}</a><p>Company Document · {formatDate(document.created_at)}</p></div><button className="secondary-button" onClick={() => handleRemoveDocument(document.id)} type="button">Remove</button></article>)}</div> : <p className="company-empty">No company documents yet.</p>}
          </section>
        </div> : <div className="client-detail-overview">
          <section className="client-detail-section">
            <div className="client-detail-section-heading"><div><p>{isCompany ? 'Organisation record' : 'Client record'}</p><h2>{isCompany ? 'Company Information' : 'Personal Information'}</h2></div><span>{isCompany ? 'Company' : 'Individual'}</span></div>
            {isCompany ? <div className="client-detail-grid">
              <DetailCard label="Company / Firm Name">{client.name}</DetailCard>
              <DetailCard label="Registration Number">{client.registration_number}</DetailCard>
              <DetailCard label="NTN Number">{client.ntn_number}</DetailCard>
              <DetailCard label="Client Source">{client.source}</DetailCard>
              <DetailCard label="Client Since">{formatDate(client.created_at)}</DetailCard>
              <DetailCard label="Primary Matter">{client.primary_case}</DetailCard>
            </div> : <div className="client-detail-grid">
              <DetailCard label="Full Name">{client.name}</DetailCard>
              <DetailCard label="CNIC Number">{client.cnic_number}</DetailCard>
              <DetailCard label="Passport Number">{client.passport_number}</DetailCard>
              <DetailCard label="Client Source">{client.source}</DetailCard>
              <DetailCard label="Client Since">{formatDate(client.created_at)}</DetailCard>
              <DetailCard label="Primary Matter">{client.primary_case}</DetailCard>
            </div>}
          </section>
          <section className="client-detail-section">
            <div className="client-detail-section-heading"><div><p>How to reach them</p><h2>Contact Information</h2></div></div>
            <div className="client-detail-grid">
              <DetailCard label="Mobile Number">{displayPhone(client.phone)}</DetailCard>
              <DetailCard label="Email Address">{client.email}</DetailCard>
              <DetailCard label="Address">{client.address}</DetailCard>
            </div>
          </section>
        </div> : activeTab === 'Cases' ? <section className="client-linked-cases" aria-label="Linked cases">
          <div className="client-linked-cases-heading"><div><p>Matters connected to this client</p><h2>Linked Cases</h2></div><Link className="primary-button local-action-flow" to={`/cases/new?clientId=${client.id}`}><Plus size={17} />Create Case</Link></div>
          {casesLoading ? <p className="client-linked-cases-empty">Loading linked cases…</p> : linkedCases.length ? <>{[['Open', linkedCases.filter((caseItem) => !caseItem.is_archived)], ['Archived', linkedCases.filter((caseItem) => caseItem.is_archived)]].filter(([, items]) => items.length).map(([group, items]) => <div className="client-linked-cases-group" key={group}>{group === 'Archived' && <h3 className="client-linked-cases-group-title">Archived ({items.length})</h3>}<div className="client-linked-cases-list">{items.map((caseItem) => <article key={caseItem.id}><div><strong>{caseItem.name || 'Untitled case'}</strong><p>{[`Case No. ${displayCaseNumber(caseItem)}`, caseItem.case_type, caseItem.court].filter(Boolean).join(' · ') || 'Case details pending'}</p></div><div><span className={`client-case-status is-${String(caseItem.status || 'active').toLowerCase().replace(/\s+/g, '-')}`}>{caseItem.status || 'Active'}</span><small>Updated {formatDate(caseItem.updated_at || caseItem.created_at)}</small></div><Link className="secondary-button" to={`/cases/view/${caseItem.id}`}>Open Case</Link></article>)}</div></div>)}</> : <div className="client-linked-cases-empty"><h2>No linked cases yet</h2><p>Create a case for this client to see it here.</p><Link className="secondary-button local-action-flow" to={`/cases/new?clientId=${client.id}`}>Create Case</Link></div>}
        </section> : activeTab === 'Hearings' ? <ClientHearingsTab loading={overviewLoading} overview={overview} /> : activeTab === 'Tasks' ? <ClientTasksTab loading={overviewLoading} overview={overview} /> : activeTab === 'Documents' ? <ClientDocumentsTab clientId={client.id} loading={overviewLoading} overview={overview} /> : activeTab === 'Billing' ? <ClientBillingTab clientId={client.id} loading={overviewLoading} overview={overview} /> : activeTab === 'Client Identity' ? <ClientIdentity client={client} key={client.id} onChange={setClient} /> : activeTab === 'Activity History' ? <ClientActivity clientId={client.id} key={client.id} /> : <div className="client-detail-empty"><h2>{activeTab}</h2><p>This client does not have any {activeTab.toLowerCase()} to display yet.</p></div>}
      </section>
      {modal && <div className="company-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && closeModal()}><form className="company-modal local-action-flow" onSubmit={saveModal}><button aria-label="Close" className="company-modal-close" onClick={closeModal} type="button"><X size={21} /></button><h2>{modal === 'company' ? 'Edit Company Details' : modal === 'edit-contact' ? 'Edit Contact Person' : 'Add Contact Person'}</h2><p>{modal === 'company' ? 'These fields are optional and can be completed after registration.' : 'Add a contact person for this company.'}</p>{formError && <div className="company-form-error" role="alert">{formError}</div>}<div className="company-form-grid">{modal === 'company' ? <><label>Registration Number<input value={form.registration_number} onChange={(event) => updateField('registration_number', event.target.value)} /></label><label>NTN<input value={form.ntn_number} onChange={(event) => updateField('ntn_number', event.target.value)} /></label><label>Authorized Representative<input value={form.authorized_representative} onChange={(event) => updateField('authorized_representative', event.target.value)} /></label><label>Business Address<input value={form.address} onChange={(event) => updateField('address', event.target.value)} /></label></> : <><label>Full Name *<input required value={form.full_name} onChange={(event) => updateField('full_name', event.target.value)} /></label><label>Designation / Role<input value={form.designation} onChange={(event) => updateField('designation', event.target.value)} /></label><label>Mobile Number<input value={form.mobile_number} onChange={(event) => updateField('mobile_number', event.target.value)} /></label><label>Email Address<input type="email" value={form.email} onChange={(event) => updateField('email', event.target.value)} /></label></>}</div>{modal !== 'company' && <label className="company-primary-toggle"><input checked={Boolean(form.is_primary)} onChange={(event) => updateField('is_primary', event.target.checked)} type="checkbox" /> Set as Primary Contact</label>}<div className="company-modal-actions"><button className="secondary-button" onClick={closeModal} type="button">Cancel</button><button className="primary-button" disabled={saving} type="submit">{saving ? 'Saving…' : modal === 'company' ? 'Save Details' : 'Save Contact'}</button></div></form></div>}
    </section>
  )
}

export default ClientDetails
