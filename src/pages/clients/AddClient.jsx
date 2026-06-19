import {
  ArrowLeft,
  ArrowRight,
  AlertTriangle,
  Building2,
  ChevronDown,
  CheckCircle2,
  CircleHelp,
  FileCheck2,
  FileSignature,
  Loader2,
  Mail,
  Phone,
  Save,
  ScanSearch,
  ShieldCheck,
  Trash2,
  Upload,
  UserRound,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'

const sections = [
  ['identity', 'Identity & KYC', FileCheck2, 'In progress'],
  ['contact', 'Contact Information', Phone, 'Not started'],
  ['conflict', 'Conflict Check', ScanSearch, 'Not started'],
  ['profile', 'Legal Profile', ShieldCheck, 'Not started'],
  ['billing', 'Billing Setup', FileSignature, 'Not started'],
  ['portal', 'Portal Access', Mail, 'Not started'],
]

function SectionCard({ id, index, title, status, icon: Icon, isOpen, onToggle, children }) {
  return (
    <section className={`case-card client-accordion add-case-ref-accordion ${isOpen ? 'is-open' : ''}`} id={`client-${id}`}>
      <button aria-expanded={isOpen} className="client-accordion-head" onClick={onToggle} type="button">
        <span className="case-card-title">
          <span><Icon size={18} /></span>
          <div><h2>{index}. {title}</h2><p>{status}</p></div>
        </span>
        <span className="add-case-section-actions">
          <small className={status === 'In progress' ? 'is-active' : ''}>{status}</small>
          <ChevronDown size={18} />
        </span>
      </button>
      {isOpen && <div className="client-accordion-body">{children}</div>}
    </section>
  )
}

function AddClient() {
  const formRef = useRef(null)
  const navigate = useNavigate()
  const [flow, setFlow] = useState('idle')
  const [clientType, setClientType] = useState('individual')
  const [openSection, setOpenSection] = useState('identity')
  const [uploadedFiles, setUploadedFiles] = useState([
    { name: 'CNIC-front.jpg', size: '420 KB', progress: 100 },
    { name: 'Authority-letter.pdf', size: '1.2 MB', progress: 70 },
  ])
  const [leaveTarget, setLeaveTarget] = useState(null)

  const toggleSection = (section) => {
    setOpenSection((current) => (current === section ? '' : section))
  }

  const jumpToSection = (target) => {
    if (target !== 'client-information') setOpenSection(target.replace('client-', ''))
    window.requestAnimationFrame(() => {
      document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  const handleFiles = (event) => {
    const nextFiles = Array.from(event.target.files ?? []).map((file) => ({
      name: file.name,
      size: `${Math.max(file.size / 1024, 1).toFixed(0)} KB`,
      progress: 100,
    }))

    setUploadedFiles((current) => [...current, ...nextFiles])
  }

  const removeFile = (fileName) => {
    setUploadedFiles((current) => current.filter((file) => file.name !== fileName))
  }

  const scrollToFirstError = () => {
    const firstInvalid = formRef.current?.querySelector(':invalid')
    firstInvalid?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const handleSubmit = (event) => {
    event.preventDefault()

    if (!formRef.current?.reportValidity()) {
      scrollToFirstError()
      return
    }

    setFlow('confirm')
  }

  const handleConfirm = () => {
    setFlow('saving')
    window.setTimeout(() => setFlow('success'), 750)
  }

  const resetFlow = () => {
    formRef.current?.reset()
    setUploadedFiles([])
    setClientType('individual')
    setOpenSection('identity')
    setFlow('idle')
  }

  const hasUnsavedChanges = () => {
    const form = formRef.current
    if (!form) return false

    return Array.from(form.elements).some((field) => {
      if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)) return false
      if (field.type === 'file') return field.files.length > 0
      if (field.type === 'checkbox' || field.type === 'radio') return field.checked !== field.defaultChecked
      return field.value !== field.defaultValue
    })
  }

  const requestLeave = (event, target) => {
    if (!hasUnsavedChanges()) return
    event.preventDefault()
    setLeaveTarget(target)
    setFlow('leave')
  }

  const saveAndLeave = () => {
    setFlow('saving')
    window.setTimeout(() => navigate(leaveTarget ?? '/clients'), 650)
  }

  const leaveWithoutSaving = () => {
    navigate(leaveTarget ?? '/clients')
  }

  return (
    <section className="add-case-page add-client-page add-case-page--clean add-case-entry-page add-case-reference-page" aria-label="Add client workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, '/clients')} to="/clients"><ArrowLeft size={14} />Back to Clients</Link>
          <h1>Add New Client</h1>
          <p>Create a client profile and link it with cases, billing, documents, and portal access.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="AddClient" />
        </div>
      </header>

      <nav className="add-case-progress add-client-progress" aria-label="Add client progress">
        {[
          ['client-information', 'Client Type', 'In progress'],
          ...sections.map(([id, title, , status]) => [`client-${id}`, title, status]),
        ].map(([target, title, status], index) => (
          <button className={index === 0 || target === `client-${openSection}` ? 'is-active' : ''} key={target} onClick={() => jumpToSection(target)} type="button">
            <span>{status === 'Completed' ? <CheckCircle2 size={14} /> : index + 1}</span>
            <strong>{title}</strong>
            <small>{status}</small>
          </button>
        ))}
      </nav>

      <section className="case-create-shell">
        <form aria-label="Add client form" className="case-create-form client-short-form" id="add-client-form" ref={formRef} onSubmit={handleSubmit}>
          <section className="case-card add-case-ref-accordion client-type-card" id="client-information">
            <div className="case-card-title"><span><UserRound size={18} /></span><div><h2>1. Client Type</h2><p>Select client type and basic information.</p></div></div>
            <div className="client-type-grid">
              <label>
                <input checked={clientType === 'individual'} name="clientType" onChange={() => setClientType('individual')} type="radio" />
                <span><UserRound size={18} /><strong>Individual</strong><small>Person, family member, complainant, accused, employee</small></span>
              </label>
              <label>
                <input checked={clientType === 'company'} name="clientType" onChange={() => setClientType('company')} type="radio" />
                <span><Building2 size={18} /><strong>Company / Firm</strong><small>Private company, partnership, NGO, government body</small></span>
              </label>
            </div>
            <div className="form-grid case-form-grid">
              <label><span>Client Name *</span><input placeholder="Full legal name" required /></label>
              <label><span>Display Name</span><input placeholder="Short name for dashboard" /></label>
              <label><span>Client Category *</span><select defaultValue="" required><option value="" disabled>Select category</option><option>Individual</option><option>Company</option><option>Government</option><option>Law firm referral</option></select></label>
              <label><span>Client Source</span><select defaultValue="Referral"><option>Referral</option><option>Walk-in</option><option>Website</option><option>Existing client</option><option>Court reference</option></select></label>
            </div>
          </section>

          {sections.map(([id, title, Icon, status], index) => (
            <SectionCard
              icon={Icon}
              id={id}
              index={index + 2}
              isOpen={openSection === id}
              key={id}
              onToggle={() => toggleSection(id)}
              status={status}
              title={title}
            >
              {id === 'identity' && (
                <>
                  <div className="form-grid case-form-grid">
                    {clientType === 'individual' ? (
                      <>
                        <label><span>CNIC Number *</span><input placeholder="42101-0000000-0" required /></label>
                        <label><span>Passport Number</span><input placeholder="Optional passport number" /></label>
                        <label><span>KYC Status</span><select defaultValue="Pending"><option>Pending</option><option>Verified</option><option>Needs documents</option></select></label>
                      </>
                    ) : (
                      <>
                        <label><span>NTN Number *</span><input placeholder="Company NTN" required /></label>
                        <label><span>Registration Number *</span><input placeholder="SECP registration no." required /></label>
                        <label><span>Company KYC Status</span><select defaultValue="Pending"><option>Pending</option><option>Verified</option><option>Needs documents</option></select></label>
                      </>
                    )}
                    <label className="case-wide"><span>KYC Notes</span><input placeholder="Any verification notes or missing documents" /></label>
                  </div>

                  <div className="client-kyc-upload">
                    <div>
                      <strong>KYC Documents</strong>
                      <p>Upload CNIC, Passport, NTN, authority letter, registration certificate, or other verification documents.</p>
                    </div>
                    <label className="case-upload client-upload">
                      <Upload size={22} />
                      <strong>Drag & drop upload</strong>
                      <span>PDF, JPG, PNG, DOCX supported. Multiple files allowed.</span>
                      <input accept=".pdf,.jpg,.jpeg,.png,.docx" multiple onChange={handleFiles} type="file" />
                      <em>Click to upload</em>
                    </label>
                    {clientType === 'company' && (
                      <div className="client-company-upload-hints">
                        <span>Authority Letter upload</span>
                        <span>Incorporation Documents upload</span>
                      </div>
                    )}
                    <div className="client-file-list">
                      {uploadedFiles.map((file) => (
                        <div className="client-file-item" key={file.name}>
                          <span><strong>{file.name}</strong><small>{file.size}</small></span>
                          <div className="client-progress"><i style={{ width: `${file.progress}%` }} /></div>
                          <button aria-label={`Remove ${file.name}`} onClick={() => removeFile(file.name)} type="button"><Trash2 size={15} /></button>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {id === 'contact' && (
                <div className="form-grid case-form-grid">
                  <label><span>Mobile *</span><input placeholder="+92 300 1234567" required /></label>
                  <label><span>WhatsApp</span><input placeholder="+92 300 1234567" /></label>
                  <label><span>Email</span><input placeholder="client@example.com" type="email" /></label>
                  <label><span>City *</span><input placeholder="Karachi, Lahore, Islamabad..." required /></label>
                  <label><span>Country</span><input defaultValue="Pakistan" /></label>
                  <label className="case-wide"><span>Address</span><input placeholder="Office / residence address" /></label>
                </div>
              )}

              {id === 'conflict' && (
                <div className="form-grid case-form-grid">
                  <label><span>Related Parties</span><input placeholder="Opposing party, directors, family, witnesses" /></label>
                  <label><span>Related Companies</span><input placeholder="Group companies or business names" /></label>
                  <label><span>Previous Counsel / Referral</span><input placeholder="Optional" /></label>
                  <label><span>Conflict Status</span><select defaultValue="Pending"><option>Pending</option><option>Clear</option><option>Needs review</option></select></label>
                </div>
              )}

              {id === 'profile' && (
                <div className="form-grid case-form-grid">
                  <label><span>Practice Area</span><select defaultValue=""><option value="" disabled>Select area</option><option>Civil</option><option>Criminal</option><option>Family</option><option>Corporate</option><option>Tax</option><option>Property</option></select></label>
                  <label><span>Risk Level</span><select defaultValue="Normal"><option>Low</option><option>Normal</option><option>High</option></select></label>
                  <label><span>Responsible Lawyer</span><select defaultValue=""><option value="" disabled>Select lawyer</option><option>Adv. Ahmad Khan</option><option>Sara Malik</option><option>Omar Raza</option></select></label>
                </div>
              )}

              {id === 'billing' && (
                <div className="form-grid case-form-grid">
                  <label><span>Billing Type</span><select defaultValue=""><option value="" disabled>Select billing type</option><option>Fixed fee</option><option>Hourly</option><option>Retainer</option><option>Stage-based</option></select></label>
                  <label><span>Opening Retainer</span><input placeholder="PKR amount" /></label>
                  <label><span>Tax / Withholding</span><select defaultValue="Not applicable"><option>Not applicable</option><option>Apply tax</option><option>Withholding required</option></select></label>
                </div>
              )}

              {id === 'portal' && (
                <div className="form-grid case-form-grid">
                  <label><span>Portal Invite</span><select defaultValue="Later"><option>Send now</option><option>Later</option><option>Disable</option></select></label>
                  <label><span>Preferred Updates</span><select defaultValue="WhatsApp"><option>WhatsApp</option><option>Email</option><option>Phone call</option><option>Client portal</option></select></label>
                  <label className="case-wide"><span>Internal Notes</span><textarea placeholder="Optional onboarding notes for your firm..." /></label>
                </div>
              )}
            </SectionCard>
          ))}
        </form>
      </section>

      <footer className="client-sticky-footer add-case-reference-footer">
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/clients')} to="/clients"><ArrowLeft size={15} />Back</Link>
        <span>
          <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/clients')} to="/clients">Cancel</Link>
          <button className="primary-button local-action-flow" form="add-client-form" type="submit"><Save size={16} />Save Client <ArrowRight size={16} /></button>
        </span>
      </footer>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Client action status" aria-modal="true" role="dialog">
            {flow === 'confirm' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><CircleHelp size={21} /></span>
                  <div>
                    <strong>Create Client?</strong>
                    <p>Please confirm that the client information is correct before creating the profile.</p>
                  </div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button>
                  <button className="primary-button local-action-flow" onClick={handleConfirm} type="button">Create Client</button>
                </div>
              </>
            )}
            {flow === 'saving' && (
              <div className="action-modal-heading">
                <span className="action-modal-icon is-loading"><Loader2 size={21} /></span>
                <div>
                  <strong>Saving Client...</strong>
                  <p>Please wait while Legal World creates the client profile.</p>
                </div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div>
                    <strong>Client Created Successfully</strong>
                    <p>Client profile has been created and is ready to use.</p>
                  </div>
                </div>
                <div className="action-modal-actions">
                  <Link className="secondary-button local-action-flow" to="/clients">Open Client Profile</Link>
                  <button className="secondary-button local-action-flow" onClick={resetFlow} type="button">Add Another Client</button>
                  <Link className="primary-button local-action-flow" to="/clients">Go to Clients List</Link>
                </div>
              </>
            )}
            {flow === 'leave' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span>
                  <div>
                    <strong>Unsaved Client Information</strong>
                    <p>You have unsaved client details. Do you want to save before leaving?</p>
                  </div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button>
                  <button className="secondary-button local-action-flow" onClick={leaveWithoutSaving} type="button">Leave Without Saving</button>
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

export default AddClient
