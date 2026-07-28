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
import useClientOptions from '../../hooks/useClientOptions'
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

const initialFolderForm = {
  name: '',
  folder_type: '',
  confidentiality: 'Assigned team only',
  notes: '',
  client: '',
  case_name: '',
  responsible_lawyer: '',
  court_forum: '',
  assigned_team_can_view: true,
  assigned_team_can_upload: true,
  share_with_client_portal: false,
  enable_ocr_ai_summary: true,
}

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
  const { clients, clientsLoading, clientsError } = useClientOptions()
  const [openSection, setOpenSection] = useState('folder-details')
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [pendingPayload, setPendingPayload] = useState(null)
  const [error, setError] = useState('')
  const [folderForm, setFolderForm] = useState(initialFolderForm)

  const updateFolderField = (field, value) => {
    setFolderForm((current) => ({ ...current, [field]: value }))
  }

  const updateFolderInput = (event) => {
    const { name, type, checked, value } = event.target
    updateFolderField(name, type === 'checkbox' ? checked : value)
  }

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

  const getMissingRequiredSection = () => {
    if (!folderForm.name || !folderForm.folder_type) return 'folder-details'
    if (!folderForm.client || !folderForm.case_name) return 'folder-matter'
    return ''
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    setError('')

    const missingSection = getMissingRequiredSection()
    if (missingSection) {
      jumpToSection(missingSection)
      window.requestAnimationFrame(() => formRef.current?.reportValidity())
      return
    }

    if (!formRef.current?.reportValidity()) {
      scrollToFirstError()
      return
    }

    setPendingPayload({ ...folderForm, client: Number(folderForm.client) })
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
    setFolderForm(initialFolderForm)
    setOpenSection('folder-details')
    setPendingPayload(null)
    setError('')
    setFlow('idle')
  }

  const hasUnsavedChanges = () => {
    return Object.entries(initialFolderForm).some(([key, value]) => folderForm[key] !== value)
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
                  <label className="case-wide"><span>Folder Name *</span><input name="name" onChange={updateFolderInput} placeholder="Evidence Bundle - June Hearing" required value={folderForm.name} /></label>
                  <label><span>Folder Type *</span><select name="folder_type" onChange={updateFolderInput} required value={folderForm.folder_type}><option value="" disabled>Select type</option><option>Pleadings</option><option>Evidence</option><option>Court Orders</option><option>Client KYC</option><option>Contracts</option></select></label>
                  <label><span>Confidentiality</span><select name="confidentiality" onChange={updateFolderInput} value={folderForm.confidentiality}><option>Assigned team only</option><option>Firm internal</option><option>Client shareable</option><option>Highly confidential</option></select></label>
                  <label className="case-wide"><span>Notes</span><textarea name="notes" onChange={updateFolderInput} placeholder="Short note about this folder..." value={folderForm.notes} /></label>
                </div>
              )}

              {id === 'folder-matter' && (
                <div className="form-grid case-form-grid">
                  <label><span>Client *</span><select disabled={clientsLoading} name="client" onChange={updateFolderInput} required value={folderForm.client}><option value="" disabled>{clientsLoading ? 'Loading clients...' : 'Select client'}</option>{clients.map((client) => <option key={client.id} value={String(client.id)}>{client.name || client.display_name || `Client ${client.id}`}</option>)}</select>{clientsError && <small role="alert">{clientsError}</small>}</label>
                  <label><span>Case *</span><select name="case_name" onChange={updateFolderInput} required value={folderForm.case_name}><option value="" disabled>Select case</option><option>Khan v Federation</option><option>Corporate Advisory</option><option>Estate of Rahman</option></select></label>
                  <label><span>Responsible Lawyer</span><select name="responsible_lawyer" onChange={updateFolderInput} value={folderForm.responsible_lawyer}><option value="" disabled>Select lawyer</option><option>Adv. Ahmad Khan</option><option>Sara Malik</option><option>Omar Raza</option></select></label>
                  <label><span>Court / Forum</span><input name="court_forum" onChange={updateFolderInput} placeholder="High Court, District Court..." value={folderForm.court_forum} /></label>
                </div>
              )}

              {id === 'folder-access' && (
                <div className="option-grid">
                  <label><input checked={folderForm.assigned_team_can_view} name="assigned_team_can_view" onChange={updateFolderInput} type="checkbox" />Assigned team can view</label>
                  <label><input checked={folderForm.assigned_team_can_upload} name="assigned_team_can_upload" onChange={updateFolderInput} type="checkbox" />Assigned team can upload</label>
                  <label><input checked={folderForm.share_with_client_portal} name="share_with_client_portal" onChange={updateFolderInput} type="checkbox" />Share with client portal</label>
                  <label><input checked={folderForm.enable_ocr_ai_summary} name="enable_ocr_ai_summary" onChange={updateFolderInput} type="checkbox" />Enable OCR and AI summary</label>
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
