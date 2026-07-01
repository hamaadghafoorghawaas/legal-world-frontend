import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  FolderPlus,
  Loader2,
  LockKeyhole,
  Save,
  Users,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'
import { createBriefcaseFolder } from '../../services/briefcaseService'

const sections = [
  ['folder-details', 'Folder Details', FolderPlus, 'In progress'],
  ['folder-matter', 'Link Matter', Users, 'Not started'],
  ['folder-access', 'Access & AI', LockKeyhole, 'Not started'],
  ['folder-review', 'Review', CheckCircle2, 'Not started'],
]

const reviewItems = [
  ['Folder details', 'Name and category'],
  ['Matter link', 'Client and case'],
  ['Access', 'Team permissions'],
  ['AI indexing', 'OCR and summary'],
]

function SectionCard({ id, index, title, status, icon: Icon, isOpen, onToggle, children }) {
  return (
    <section className={`case-card client-accordion add-case-ref-accordion ${isOpen ? 'is-open' : ''}`} id={id}>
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

function CreateFolder() {
  const formRef = useRef(null)
  const navigate = useNavigate()
  const [openSection, setOpenSection] = useState('folder-details')
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [pendingPayload, setPendingPayload] = useState(null)
  const [error, setError] = useState('')

  const toggleSection = (section) => {
    setOpenSection((current) => (current === section ? '' : section))
  }

  const jumpToSection = (section) => {
    setOpenSection(section)
    window.requestAnimationFrame(() => {
      document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  const scrollToFirstError = () => {
    const firstInvalid = formRef.current?.querySelector(':invalid')
    firstInvalid?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    setError('')

    if (!formRef.current?.reportValidity()) {
      scrollToFirstError()
      return
    }

    const formData = new FormData(formRef.current)
    setPendingPayload({
      name: formData.get('name'),
      folder_type: formData.get('folder_type'),
      confidentiality: formData.get('confidentiality') || 'Assigned team only',
      notes: formData.get('notes') || '',
      client_name: formData.get('client_name'),
      case_name: formData.get('case_name'),
      responsible_lawyer: formData.get('responsible_lawyer') || '',
      court_forum: formData.get('court_forum') || '',
      assigned_team_can_view: formData.has('assigned_team_can_view'),
      assigned_team_can_upload: formData.has('assigned_team_can_upload'),
      share_with_client_portal: formData.has('share_with_client_portal'),
      enable_ocr_ai_summary: formData.has('enable_ocr_ai_summary'),
    })
    setFlow('confirm')
  }

  const handleConfirm = async () => {
    setFlow('saving')
    try {
      await createBriefcaseFolder(pendingPayload)
      setFlow('success')
    } catch (err) {
      setError(err.message || 'Unable to create folder.')
      setFlow('idle')
    }
  }

  const resetFlow = () => {
    formRef.current?.reset()
    setOpenSection('folder-details')
    setPendingPayload(null)
    setError('')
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
    window.setTimeout(() => navigate(leaveTarget ?? '/documents'), 650)
  }

  const leaveWithoutSaving = () => {
    navigate(leaveTarget ?? '/documents')
  }

  return (
    <section className="add-case-page add-case-page--clean add-case-entry-page add-case-reference-page briefcase-form-page" aria-label="Create folder workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, '/documents')} to="/documents"><ArrowLeft size={14} />Back to Briefcase</Link>
          <h1>Create Folder</h1>
          <p>Create a folder for case papers, evidence, orders, contracts, or client KYC.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="CreateFolder" />
        </div>
      </header>

      <nav className="add-case-progress briefcase-form-progress" aria-label="Create folder progress">
        {sections.map(([id, title, , status], index) => (
          <button className={openSection === id ? 'is-active' : ''} key={id} onClick={() => jumpToSection(id)} type="button">
            <span>{status === 'Completed' ? <CheckCircle2 size={14} /> : index + 1}</span>
            <strong>{title}</strong>
            <small>{status}</small>
          </button>
        ))}
      </nav>

      <section className="case-create-shell">
        <form aria-label="Create folder form" className="case-create-form client-short-form" id="create-folder-form" ref={formRef} onSubmit={handleSubmit}>
          {sections.map(([id, title, Icon, status], index) => (
            <SectionCard
              icon={Icon}
              id={id}
              index={index + 1}
              isOpen={openSection === id}
              key={id}
              onToggle={() => toggleSection(id)}
              status={status}
              title={title}
            >
              {id === 'folder-details' && (
                <div className="form-grid case-form-grid">
                  <label className="case-wide"><span>Folder Name *</span><input name="name" placeholder="Evidence Bundle - June Hearing" required /></label>
                  <label><span>Folder Type *</span><select defaultValue="" name="folder_type" required><option value="" disabled>Select type</option><option>Pleadings</option><option>Evidence</option><option>Court Orders</option><option>Client KYC</option><option>Contracts</option></select></label>
                  <label><span>Confidentiality</span><select defaultValue="Assigned team only" name="confidentiality"><option>Assigned team only</option><option>Firm internal</option><option>Client shareable</option><option>Highly confidential</option></select></label>
                  <label className="case-wide"><span>Notes</span><textarea name="notes" placeholder="Short note about this folder..." /></label>
                </div>
              )}

              {id === 'folder-matter' && (
                <div className="form-grid case-form-grid">
                  <label><span>Client *</span><select defaultValue="" name="client_name" required><option value="" disabled>Select client</option><option>Ahmed Khan</option><option>Apex Textiles</option><option>Rahman Family</option></select></label>
                  <label><span>Case *</span><select defaultValue="" name="case_name" required><option value="" disabled>Select case</option><option>Khan v Federation</option><option>Corporate Advisory</option><option>Estate of Rahman</option></select></label>
                  <label><span>Responsible Lawyer</span><select defaultValue="" name="responsible_lawyer"><option value="" disabled>Select lawyer</option><option>Adv. Ahmad Khan</option><option>Sara Malik</option><option>Omar Raza</option></select></label>
                  <label><span>Court / Forum</span><input name="court_forum" placeholder="High Court, District Court..." /></label>
                </div>
              )}

              {id === 'folder-access' && (
                <div className="option-grid">
                  <label><input defaultChecked name="assigned_team_can_view" type="checkbox" />Assigned team can view</label>
                  <label><input defaultChecked name="assigned_team_can_upload" type="checkbox" />Assigned team can upload</label>
                  <label><input name="share_with_client_portal" type="checkbox" />Share with client portal</label>
                  <label><input defaultChecked name="enable_ocr_ai_summary" type="checkbox" />Enable OCR and AI summary</label>
                </div>
              )}

              {id === 'folder-review' && (
                <div className="briefcase-simple-review">
                  {reviewItems.map(([titleText, detail]) => <div key={titleText}><strong>{titleText}</strong><span>{detail}</span></div>)}
                </div>
              )}
            </SectionCard>
          ))}
        </form>
        {error && <p className="form-error">{error}</p>}
      </section>

      <footer className="client-sticky-footer add-case-reference-footer">
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/documents')} to="/documents"><ArrowLeft size={15} />Back</Link>
        <span>
          <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/documents')} to="/documents">Cancel</Link>
          <button className="secondary-button" type="button"><Save size={16} />Save Draft</button>
          <button className="primary-button local-action-flow" form="create-folder-form" type="submit">Create Folder <ArrowRight size={16} /></button>
        </span>
      </footer>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Folder action status" aria-modal="true" role="dialog">
            {flow === 'confirm' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><CircleHelp size={21} /></span>
                  <div><strong>Create Folder?</strong><p>Please confirm the folder information before creating this folder.</p></div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button>
                  <button className="primary-button local-action-flow" onClick={handleConfirm} type="button">Create Folder</button>
                </div>
              </>
            )}
            {flow === 'saving' && (
              <div className="action-modal-heading">
                <span className="action-modal-icon is-loading"><Loader2 size={21} /></span>
                <div><strong>Creating Folder...</strong><p>Please wait while Legal World creates the folder.</p></div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div><strong>Folder Created Successfully</strong><p>The folder has been created and is ready for documents.</p></div>
                </div>
                <div className="action-modal-actions">
                  <Link className="secondary-button local-action-flow" to="/documents">Open Folder</Link>
                  <button className="secondary-button local-action-flow" onClick={resetFlow} type="button">Add Another Folder</button>
                  <Link className="primary-button local-action-flow" to="/documents">Go to Briefcase</Link>
                </div>
              </>
            )}
            {flow === 'leave' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span>
                  <div><strong>Unsaved Folder Information</strong><p>You have unsaved folder details.</p></div>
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

export default CreateFolder
