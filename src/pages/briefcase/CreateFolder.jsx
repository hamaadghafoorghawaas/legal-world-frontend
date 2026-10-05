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
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'
import useCaseOptions from '../../hooks/useCaseOptions'
import useClientOptions from '../../hooks/useClientOptions'
import { fetchResponsibleLawyers } from '../../services/clientService'
import { createBriefcaseFolder } from '../../services/briefcaseService'
import { isIndividualWorkspace } from '../../data/workspaceAccess'
console.log('isIndividualWorkspace', isIndividualWorkspace())
const sections = [
  ['folder-details', 'Folder Details', FolderPlus],
  ['folder-matter', 'Link Matter', Users],
  ['folder-access', 'Access & AI', LockKeyhole],
  ['folder-review', 'Review', CheckCircle2],
]

const hasValue = (value) => value !== null && value !== undefined && value !== false && String(value).trim().length > 0

const statusFromFields = (fields) => {
  const filledFields = fields.filter(hasValue).length
  if (filledFields === fields.length) return 'Completed'
  if (filledFields > 0) return 'In progress'
  return 'Not started'
}

const initialFolderForm = {
  name: '',
  folder_type: '',
  confidentiality: 'Assigned team only',
  notes: '',
  client: '',
  case: '',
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
          <small className={status === 'Completed' ? 'is-complete' : status === 'In progress' ? 'is-active' : ''}>{status}</small>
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
  const isIndividualUser = isIndividualWorkspace()
  const { clients, clientsLoading, clientsError } = useClientOptions()
  const { cases, casesLoading, casesError } = useCaseOptions()
  const [openSection, setOpenSection] = useState('folder-details')
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [pendingPayload, setPendingPayload] = useState(null)
  const [error, setError] = useState('')
  const [folderForm, setFolderForm] = useState(initialFolderForm)
  const [lawyers, setLawyers] = useState([])
  const [lawyersLoading, setLawyersLoading] = useState(true)
  const [lawyersError, setLawyersError] = useState('')

  const availableCases = useMemo(() => {
    if (!folderForm.client) return cases
    return cases.filter((caseItem) => String(caseItem.client?.id || caseItem.client || caseItem.client_id || '') === String(folderForm.client))
  }, [cases, folderForm.client])
  const selectedClient = clients.find((client) => String(client.id) === String(folderForm.client))
  const selectedCase = cases.find((caseItem) => String(caseItem.id) === String(folderForm.case))
  const selectedLawyer = lawyers.find((lawyer) => String(lawyer.id) === String(folderForm.responsible_lawyer))

  const reviewItems = [
    ['Folder details', [folderForm.name, folderForm.folder_type].filter(Boolean).join(' · ') || 'Not completed'],
    ['Matter link', [selectedClient?.name || selectedClient?.display_name, selectedCase?.name || selectedCase?.case_no].filter(Boolean).join(' · ') || 'Not selected'],
    ['Responsible lawyer', selectedLawyer?.name || selectedLawyer?.full_name || selectedLawyer?.email || 'Not selected'],
    ['Access', [
      !isIndividualUser && (folderForm.assigned_team_can_view ? 'View' : 'No view'),
      !isIndividualUser && (folderForm.assigned_team_can_upload ? 'Upload' : 'No upload'),
      folderForm.share_with_client_portal ? 'Client shared' : 'Internal',
    ].filter(Boolean).join(' · ')],
    ['AI indexing', folderForm.enable_ocr_ai_summary ? 'OCR and AI summary enabled' : 'Disabled'],
  ]

  useEffect(() => {
    let active = true
    fetchResponsibleLawyers()
      .then((items) => {
        if (active) setLawyers(items)
      })
      .catch((errorValue) => {
        if (active) setLawyersError(errorValue.message || 'Unable to load lawyers.')
      })
      .finally(() => {
        if (active) setLawyersLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const sectionStatuses = useMemo(() => {
    const statuses = {
      'folder-details': statusFromFields([
        folderForm.name,
        folderForm.folder_type,
        folderForm.confidentiality,
        folderForm.notes,
      ]),
      'folder-matter': statusFromFields([
        folderForm.client,
        folderForm.case,
        folderForm.responsible_lawyer,
        folderForm.court_forum,
      ]),
      'folder-access': statusFromFields([
        ...(!isIndividualUser ? [folderForm.assigned_team_can_view, folderForm.assigned_team_can_upload] : []),
        folderForm.share_with_client_portal,
        folderForm.enable_ocr_ai_summary,
      ]),
    }
    const reviewStatuses = Object.values(statuses)
    statuses['folder-review'] = reviewStatuses.every((status) => status === 'Completed')
      ? 'Completed'
      : reviewStatuses.some((status) => status !== 'Not started')
        ? 'In progress'
        : 'Not started'
    return statuses
  }, [folderForm, isIndividualUser])

  const updateFolderField = (field, value) => {
    setFolderForm((current) => ({ ...current, [field]: value }))
  }

  const updateFolderInput = (event) => {
    const { name, type, checked, value } = event.target
    if (name === 'client') {
      setFolderForm((current) => ({ ...current, client: value, case: '' }))
      return
    }
    if (name === 'case') {
      const nextCase = cases.find((caseItem) => String(caseItem.id) === String(value))
      setFolderForm((current) => ({
        ...current,
        case: value,
        court_forum: current.court_forum || nextCase?.court || '',
      }))
      return
    }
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

    const {
      client,
      case: caseId,
      responsible_lawyer: responsibleLawyer,
      court_forum: courtForum,
      ...folderFields
    } = folderForm
    const payload = {
      ...folderFields,
      ...(client ? { client: Number(client) } : {}),
      ...(caseId ? { case: Number(caseId) } : {}),
      ...(responsibleLawyer ? { responsible_lawyer: Number(responsibleLawyer) } : {}),
      ...(courtForum.trim() ? { court_forum: courtForum.trim() } : {}),
    }
    if (isIndividualUser) {
      delete payload.assigned_team_can_view
      delete payload.assigned_team_can_upload
    }
    setPendingPayload(payload)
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
        {sections.map(([id, title], index) => {
          const status = sectionStatuses[id]
          return <button className={[openSection === id ? 'is-active' : '', status === 'Completed' ? 'is-complete' : ''].filter(Boolean).join(' ')} key={id} onClick={() => jumpToSection(id)} type="button">
            <span>{status === 'Completed' ? <CheckCircle2 size={14} /> : index + 1}</span>
            <strong>{title}</strong>
            <small>{status}</small>
          </button>
        })}
      </nav>

      <section className="case-create-shell">
        <form aria-label="Create folder form" className="case-create-form client-short-form" id="create-folder-form" ref={formRef} onSubmit={handleSubmit}>
          {sections.map(([id, title, Icon], index) => (
            <SectionCard
              icon={Icon}
              id={id}
              index={index + 1}
              isOpen={openSection === id}
              key={id}
              onToggle={() => toggleSection(id)}
              status={sectionStatuses[id]}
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
                  <label><span>Client</span><select disabled={clientsLoading} name="client" onChange={updateFolderInput} value={folderForm.client}><option value="">{clientsLoading ? 'Loading clients...' : 'Select client'}</option>{clients.map((client) => <option key={client.id} value={String(client.id)}>{client.name || client.display_name || `Client ${client.id}`}</option>)}</select>{clientsError && <small role="alert">{clientsError}</small>}</label>
                  <label><span>Case</span><select disabled={casesLoading} name="case" onChange={updateFolderInput} value={folderForm.case}><option value="">{casesLoading ? 'Loading cases...' : 'Select case'}</option>{availableCases.map((caseItem) => <option key={caseItem.id} value={String(caseItem.id)}>{caseItem.name || caseItem.case_no || `Case ${caseItem.id}`}</option>)}</select>{casesError && <small role="alert">{casesError}</small>}</label>
                  <label><span>Responsible Lawyer</span><select disabled={lawyersLoading} name="responsible_lawyer" onChange={updateFolderInput} value={folderForm.responsible_lawyer}><option value="">{lawyersLoading ? 'Loading lawyers...' : 'Select lawyer'}</option>{lawyers.map((lawyer) => <option key={lawyer.id || lawyer.email} value={String(lawyer.id)}>{lawyer.name || lawyer.full_name || lawyer.email}</option>)}</select>{lawyersError && <small role="alert">{lawyersError}</small>}</label>
                  <label><span>Court / Forum</span><input name="court_forum" onChange={updateFolderInput} placeholder="High Court, District Court..." value={folderForm.court_forum} /></label>
                </div>
              )}

              {id === 'folder-access' && (
                <div className="option-grid">
                  {!isIndividualUser && <label><input checked={folderForm.assigned_team_can_view} name="assigned_team_can_view" onChange={updateFolderInput} type="checkbox" />Assigned team can view</label>}
                  {!isIndividualUser && <label><input checked={folderForm.assigned_team_can_upload} name="assigned_team_can_upload" onChange={updateFolderInput} type="checkbox" />Assigned team can upload</label>}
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
