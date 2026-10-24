import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  FileText,
  Loader2,
  Save,
  UploadCloud,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'
import useCaseOptions from '../../hooks/useCaseOptions'
import useClientOptions from '../../hooks/useClientOptions'
import { fetchBriefcaseFolders, uploadBriefcaseFiles } from '../../services/briefcaseService'

const sections = [
  ['upload-files', 'Select Files', UploadCloud],
  ['upload-details', 'File Details', FileText],
  ['upload-processing', 'Processing', CheckCircle2],
]

const hasValue = (value) => value !== null && value !== undefined && value !== false && String(value).trim().length > 0

const statusFromFields = (fields) => {
  const filledFields = fields.filter(hasValue).length
  if (filledFields === fields.length) return 'Completed'
  if (filledFields > 0) return 'In progress'
  return 'Not started'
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
      <div className="client-accordion-body" hidden={!isOpen}>{children}</div>
    </section>
  )
}

function UploadDocuments() {
  const formRef = useRef(null)
  const fileInputRef = useRef(null)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const initialFolderId = searchParams.get('folder') || ''
  const initialClientId = searchParams.get('client') || ''
  const initialCaseId = searchParams.get('case') || ''
  const initialDocumentType = searchParams.get('documentType') || ''
  const initialTags = searchParams.get('tags') || ''
  const isFolderUpload = Boolean(initialFolderId)
  const { clients, clientsLoading, clientsError } = useClientOptions()
  const { cases, casesLoading, casesError } = useCaseOptions()
  const [openSection, setOpenSection] = useState('upload-files')
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [selectedFiles, setSelectedFiles] = useState([])
  const [folders, setFolders] = useState([])
  const [selectedClientId, setSelectedClientId] = useState(initialClientId)
  const [selectedCaseId, setSelectedCaseId] = useState(initialCaseId)
  const [selectedFolderId, setSelectedFolderId] = useState(initialFolderId)
  const [documentType, setDocumentType] = useState(initialDocumentType)
  const [tags, setTags] = useState(initialTags)
  const [processingOptions, setProcessingOptions] = useState({
    run_ocr: true,
    create_ai_summary: true,
    extract_dates_and_parties: true,
    share_with_client_portal: false,
  })
  const [error, setError] = useState('')

  const availableCases = useMemo(() => {
    if (!selectedClientId) return cases
    return cases.filter((caseItem) => String(caseItem.client?.id || caseItem.client || caseItem.client_id || '') === String(selectedClientId))
  }, [cases, selectedClientId])

  const selectedCase = cases.find((caseItem) => String(caseItem.id) === String(selectedCaseId))

  const availableFolders = useMemo(() => folders.filter((folder) => {
    const clientMatches = !selectedClientId || String(folder.client?.id || folder.client || '') === String(selectedClientId)
    const folderCaseId = folder.case?.id || folder.case || ''
    const caseMatches = !selectedCaseId
      || String(folderCaseId) === String(selectedCaseId)
      || (!folderCaseId && selectedCase && String(folder.case_name || '').toLowerCase() === String(selectedCase.name || '').toLowerCase())
    return clientMatches && caseMatches
  }), [folders, selectedCase, selectedCaseId, selectedClientId])

  const sectionStatuses = useMemo(() => {
    return {
      'upload-files': statusFromFields([selectedFiles.length ? selectedFiles : '']),
      'upload-details': statusFromFields([
        selectedClientId,
        selectedCaseId,
        selectedFolderId,
        documentType,
        tags,
      ]),
      'upload-processing': statusFromFields([
        processingOptions.run_ocr,
        processingOptions.create_ai_summary,
        processingOptions.extract_dates_and_parties,
        processingOptions.share_with_client_portal,
      ]),
    }
  }, [documentType, processingOptions, selectedCaseId, selectedClientId, selectedFiles, selectedFolderId, tags])

  useEffect(() => {
    fetchBriefcaseFolders()
      .then((data) => {
        const items = Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : []
        setFolders(items)
        const initialFolder = items.find((folder) => String(folder.id) === String(initialFolderId))
        if (initialFolder) {
          setSelectedClientId(String(initialFolder.client?.id || initialFolder.client || initialClientId))
          setSelectedCaseId(String(initialFolder.case?.id || initialFolder.case || initialCaseId))
        }
      })
      .catch((err) => setError(err.message || 'Unable to load folders.'))
  }, [initialCaseId, initialClientId, initialFolderId])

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

    if (!selectedFiles.length) {
      setOpenSection('upload-files')
      setFlow('missing-files')
      return
    }

    if (!formRef.current?.reportValidity()) {
      scrollToFirstError()
      return
    }

    setFlow('confirm')
  }

  const handleConfirm = () => {
    setFlow('saving')
    const formData = new FormData(formRef.current)
    selectedFiles.forEach((file) => formData.append('files', file))
    formData.set('folder', selectedFolderId)
    formData.delete('client')
    formData.delete('case')
    ;['run_ocr', 'create_ai_summary', 'extract_dates_and_parties', 'share_with_client_portal'].forEach((key) => {
      formData.set(key, formData.has(key) ? 'true' : 'false')
    })

    uploadBriefcaseFiles(formData)
      .then(() => setFlow('success'))
      .catch((err) => {
        setError(err.message || 'Unable to save documents.')
        setFlow('idle')
      })
  }

  const resetFlow = () => {
    formRef.current?.reset()
    if (fileInputRef.current) fileInputRef.current.value = ''
    setSelectedFiles([])
    const initialFolder = folders.find((folder) => String(folder.id) === String(initialFolderId))
    setSelectedClientId(String(initialFolder?.client?.id || initialFolder?.client || initialClientId))
    setSelectedCaseId(String(initialFolder?.case?.id || initialFolder?.case || initialCaseId))
    setSelectedFolderId(initialFolderId)
    setDocumentType(initialDocumentType)
    setTags(initialTags)
    setProcessingOptions({
      run_ocr: true,
      create_ai_summary: true,
      extract_dates_and_parties: true,
      share_with_client_portal: false,
    })
    setError('')
    setOpenSection('upload-files')
    setFlow('idle')
  }

  const handleFileSelection = (event) => {
    const files = Array.from(event.target.files ?? [])
    setSelectedFiles(files)
  }

  const updateProcessingOption = (event) => {
    const { name, checked } = event.target
    setProcessingOptions((current) => ({ ...current, [name]: checked }))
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
    <section className="add-case-page add-case-page--clean add-case-entry-page add-case-reference-page briefcase-form-page" aria-label="Upload documents workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, '/documents')} to="/documents"><ArrowLeft size={14} />Back to Briefcase</Link>
          <h1>Upload Documents</h1>
          <p>Upload legal files and link them to the correct client, case, and folder.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="UploadDocuments" />
        </div>
      </header>

      <nav className="add-case-progress briefcase-form-progress upload-documents-progress" aria-label="Upload documents progress">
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
        <form aria-label="Upload documents form" className="case-create-form client-short-form" id="upload-documents-form" ref={formRef} onSubmit={handleSubmit}>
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
              {id === 'upload-files' && (
                <div className="case-upload">
                  <UploadCloud size={32} />
                  <strong>Drag & drop files here</strong>
                  <span>or click below to browse from your computer</span>
                  <input
                    accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                    className="visually-hidden"
                    multiple
                    onChange={handleFileSelection}
                    ref={fileInputRef}
                    type="file"
                  />
                  <button className="case-purple-button" onClick={() => fileInputRef.current?.click()} type="button">Choose Files</button>
                  {selectedFiles.length > 0 && (
                    <div className="upload-preview-panel">
                      <strong>Selected Files</strong>
                      {selectedFiles.map((file) => (
                        <span key={`${file.name}-${file.size}`}>{file.name} · {(file.size / 1024 / 1024).toFixed(2)} MB</span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {id === 'upload-details' && (
                <div className="form-grid case-form-grid">
                  <label><span>Client *</span><select disabled={clientsLoading} name="client" onChange={(event) => { setSelectedClientId(event.target.value); setSelectedCaseId(''); if (!isFolderUpload) setSelectedFolderId('') }} required value={selectedClientId}><option value="" disabled>{clientsLoading ? 'Loading clients...' : 'Select client'}</option>{clients.map((client) => <option key={client.id} value={String(client.id)}>{client.name || client.display_name || `Client ${client.id}`}</option>)}</select>{clientsError && <small role="alert">{clientsError}</small>}</label>
                  <label><span>Case *</span><select disabled={casesLoading || !selectedClientId} name="case" onChange={(event) => { setSelectedCaseId(event.target.value); if (!isFolderUpload) setSelectedFolderId('') }} required value={selectedCaseId}><option value="" disabled>{casesLoading ? 'Loading cases...' : selectedClientId ? 'Select case' : 'Select client first'}</option>{availableCases.map((caseItem) => <option key={caseItem.id} value={String(caseItem.id)}>{caseItem.name || caseItem.case_no || `Case ${caseItem.id}`}</option>)}</select>{casesError && <small role="alert">{casesError}</small>}</label>
                  {isFolderUpload
                    ? <input name="folder" readOnly type="hidden" value={initialFolderId} />
                    : <label><span>Folder *</span><select disabled={!selectedCaseId} name="folder" onChange={(event) => setSelectedFolderId(event.target.value)} required value={selectedFolderId}><option value="" disabled>{selectedCaseId ? 'Select folder' : 'Select case first'}</option>{availableFolders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}</select></label>}
                  <label><span>Document Type</span><select name="document_type" onChange={(event) => setDocumentType(event.target.value)} value={documentType}><option value="" disabled>Select type</option><option>Pleading</option><option>Evidence</option><option>Court Order</option><option>CNIC / KYC</option><option>Contract</option></select></label>
                  <label className="case-wide"><span>Tags</span><input name="tags" onChange={(event) => setTags(event.target.value)} placeholder="urgent, affidavit, exhibit A, hearing" value={tags} /></label>
                </div>
              )}

              {id === 'upload-processing' && (
                <div className="option-grid">
                  <label><input checked={processingOptions.run_ocr} name="run_ocr" onChange={updateProcessingOption} type="checkbox" />Run OCR on scans/images</label>
                  <label><input checked={processingOptions.create_ai_summary} name="create_ai_summary" onChange={updateProcessingOption} type="checkbox" />Create AI summary</label>
                  <label><input checked={processingOptions.extract_dates_and_parties} name="extract_dates_and_parties" onChange={updateProcessingOption} type="checkbox" />Extract dates and parties</label>
                  <label><input checked={processingOptions.share_with_client_portal} name="share_with_client_portal" onChange={updateProcessingOption} type="checkbox" />Share selected files with client portal</label>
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
          <button className="primary-button local-action-flow" form="upload-documents-form" type="submit">Save Documents <ArrowRight size={16} /></button>
        </span>
      </footer>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Upload action status" aria-modal="true" role="dialog">
            {flow === 'confirm' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><CircleHelp size={21} /></span>
                  <div><strong>Save Documents?</strong><p>Please confirm the document information before saving these documents.</p></div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button>
                  <button className="primary-button local-action-flow" onClick={handleConfirm} type="button">Save Documents</button>
                </div>
              </>
            )}
            {flow === 'missing-files' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span>
                  <div><strong>No Files Selected</strong><p>Please choose at least one document before saving.</p></div>
                </div>
                <div className="action-modal-actions">
                  <button className="primary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Choose Files</button>
                </div>
              </>
            )}
            {flow === 'saving' && (
              <div className="action-modal-heading">
                <span className="action-modal-icon is-loading"><Loader2 size={21} /></span>
                <div><strong>Saving Documents...</strong><p>Please wait while Legal World saves the documents.</p></div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div><strong>Documents Saved Successfully</strong><p>The documents have been saved and linked to the briefcase.</p></div>
                </div>
                <div className="action-modal-actions">
                  <Link className="secondary-button local-action-flow" to="/documents">Open Documents</Link>
                  <button className="secondary-button local-action-flow" onClick={resetFlow} type="button">Upload More</button>
                  <Link className="primary-button local-action-flow" to="/documents">Go to Briefcase</Link>
                </div>
              </>
            )}
            {flow === 'leave' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span>
                  <div><strong>Unsaved Document Information</strong><p>You have unsaved document details.</p></div>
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

export default UploadDocuments
