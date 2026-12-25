import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  Loader2,
  Save,
  Share2,
  UploadCloud,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'
import { showSuccessToast } from '../../utils/appToast'
import { fetchBriefcaseFolders, uploadBriefcaseFiles } from '../../services/briefcaseService'
import { fetchClient } from '../../services/clientService'
import { formatFileSize, useUploadPolicy } from '../../utils/uploadPolicy'
import { folderContext, folderOptionLabel } from '../../utils/folderLabels'
import { DOCUMENT_TYPES } from '../../utils/documentTypes'

function UploadDocuments() {
  const formRef = useRef(null)
  const fileInputRef = useRef(null)
  const uploadControllers = useRef(new Map())
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const uploadPolicy = useUploadPolicy()
  const returnedUploadDraft = location.state?.uploadDraft
  const initialFolderId = searchParams.get('folder') || searchParams.get('selectedFolder') || returnedUploadDraft?.selectedFolderId || ''
  const initialDocumentType = searchParams.get('documentType') || ''
  const initialTags = searchParams.get('tags') || ''
  const isFolderUpload = Boolean(searchParams.get('folder'))
  // Opened from a client profile: files must go into one of that client's folders.
  const clientId = searchParams.get('clientId') || ''
  const backTarget = clientId ? `/clients/${clientId}` : '/documents'
  const [clientName, setClientName] = useState('')
  const [foldersLoaded, setFoldersLoaded] = useState(false)
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [selectedFiles, setSelectedFiles] = useState(returnedUploadDraft?.selectedFiles || [])
  const [folders, setFolders] = useState([])
  const [selectedFolderId, setSelectedFolderId] = useState(initialFolderId)
  const [documentType, setDocumentType] = useState(returnedUploadDraft?.documentType || initialDocumentType)
  const [isCustomDocumentType, setIsCustomDocumentType] = useState(Boolean(returnedUploadDraft?.isCustomDocumentType))
  const [customDocumentType, setCustomDocumentType] = useState(returnedUploadDraft?.customDocumentType || '')
  const [tags, setTags] = useState(returnedUploadDraft?.tags || initialTags)
  const [processingOptions, setProcessingOptions] = useState(returnedUploadDraft?.processingOptions || {
    run_ocr: true,
    create_ai_summary: true,
    share_with_client_portal: false,
  })
  const [uploadProgress, setUploadProgress] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    fetchBriefcaseFolders(clientId ? { client: clientId } : undefined)
      .then((data) => {
        const items = Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : []
        // Filter here too, so another client's folder is never offered.
        setFolders(clientId ? items.filter((item) => String(item.client ?? '') === String(clientId)) : items)
      })
      .catch((err) => setError(err.message || 'Unable to load folders.'))
      .finally(() => setFoldersLoaded(true))
  }, [clientId])

  useEffect(() => {
    if (!clientId) return
    fetchClient(clientId)
      .then((data) => setClientName(data?.name || data?.full_name || ''))
      .catch(() => setClientName(''))
  }, [clientId])

  // A folder chosen before (or returned from Create Folder) must belong to this client.
  useEffect(() => {
    if (!clientId || !foldersLoaded || !selectedFolderId) return
    if (!folders.some((item) => String(item.id) === String(selectedFolderId))) setSelectedFolderId('')
  }, [clientId, folders, foldersLoaded, selectedFolderId])

  const scrollToFirstError = () => {
    const firstInvalid = formRef.current?.querySelector(':invalid')
    firstInvalid?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    setError('')

    if (!selectedFiles.length) {
      setFlow('missing-files')
      return
    }

    if (!formRef.current?.reportValidity()) {
      scrollToFirstError()
      return
    }

    handleConfirm()
  }

  const handleConfirm = async () => {
    setFlow('saving')
    const uploadRows = selectedFiles.map((file, index) => ({ id: `${file.name}-${file.size}-${file.lastModified}-${index}`, name: file.name, progress: 0, status: 'uploading', error: '' }))
    setUploadProgress(uploadRows)
    try {
      for (let index = 0; index < selectedFiles.length; index += 1) {
        const file = selectedFiles[index]
        const rowId = uploadRows[index].id
        const formData = new FormData(formRef.current)
        formData.append('files', file)
        formData.set('folder', selectedFolderId)
        formData.delete('client')
        formData.delete('case')
        ;['run_ocr', 'create_ai_summary', 'share_with_client_portal'].forEach((key) => {
          formData.set(key, formData.has(key) ? 'true' : 'false')
        })
        const controller = new AbortController()
        uploadControllers.current.set(rowId, controller)
        const uploadOptions = {
          signal: controller.signal,
          requestId: rowId,
          onProgress: (progress) => setUploadProgress((current) => current.map((row) => row.id === rowId ? { ...row, progress } : row)),
        }
        try {
          await uploadBriefcaseFiles(formData, uploadOptions)
        } catch (uploadError) {
          if (uploadError.status !== 409) throw uploadError
          const newVersion = window.confirm('A file with this name exists. Upload it as a new version? Select Cancel to see keep-both options.')
          if (newVersion) formData.set('on_duplicate', 'new_version')
          else if (window.confirm('Keep both files with distinguishable names?')) formData.set('on_duplicate', 'keep_both')
          else throw new Error('Upload cancelled because a file with this name already exists.')
          await uploadBriefcaseFiles(formData, uploadOptions)
        }
        uploadControllers.current.delete(rowId)
        setUploadProgress((current) => current.map((row) => row.id === rowId ? { ...row, progress: 100, status: 'success' } : row))
      }
      showSuccessToast(`${selectedFiles.length > 1 ? 'Documents uploaded' : 'Document uploaded'} successfully.`)
      navigate(backTarget)
    } catch (err) {
      setUploadProgress((current) => current.map((row) => row.status === 'uploading' ? { ...row, status: 'error', error: err.message || 'Upload failed.' } : row))
      setError(err.message || 'Unable to save documents.')
      setFlow('idle')
    }
  }

  const cancelUpload = (rowId) => {
    uploadControllers.current.get(rowId)?.abort()
    uploadControllers.current.delete(rowId)
    setUploadProgress((current) => current.filter((row) => row.id !== rowId))
    setSelectedFiles((current) => current.filter((file, index) => `${file.name}-${file.size}-${file.lastModified}-${index}` !== rowId))
  }

  const retryUpload = (rowId) => {
    const row = uploadProgress.find((item) => item.id === rowId)
    const file = selectedFiles.find((item) => rowId.startsWith(`${item.name}-${item.size}-${item.lastModified}`))
    if (!row || !file) return
    setUploadProgress((current) => current.filter((item) => item.id !== rowId))
    setSelectedFiles([file])
    window.setTimeout(handleConfirm, 0)
  }

  const resetFlow = () => {
    formRef.current?.reset()
    if (fileInputRef.current) fileInputRef.current.value = ''
    setSelectedFiles([])
    setUploadProgress([])
    setSelectedFolderId(initialFolderId)
    setDocumentType(initialDocumentType)
    setIsCustomDocumentType(false)
    setCustomDocumentType('')
    setTags(initialTags)
    setProcessingOptions({
      run_ocr: true,
      create_ai_summary: true,
      share_with_client_portal: false,
    })
    setError('')
    setFlow('idle')
  }

  const handleFileSelection = (event) => {
    const newlySelectedFiles = Array.from(event.target.files ?? [])
    setSelectedFiles((currentFiles) => {
      const existingFiles = new Set(currentFiles.map((file) => `${file.name}-${file.size}-${file.lastModified}`))
      return [
        ...currentFiles,
        ...newlySelectedFiles.filter((file) => !existingFiles.has(`${file.name}-${file.size}-${file.lastModified}`)),
      ]
    })
    // Clear the native control so selecting the same file again still triggers onChange.
    event.target.value = ''
  }

  const updateProcessingOption = (event) => {
    const { name, checked } = event.target
    setProcessingOptions((current) => ({ ...current, [name]: checked }))
  }

  const startFolderCreation = () => {
    const returnTo = clientId ? `/documents/upload?clientId=${encodeURIComponent(clientId)}` : '/documents/upload'
    const clientParam = clientId ? `&client=${encodeURIComponent(clientId)}` : ''
    navigate(`/documents/create-folder?returnTo=${encodeURIComponent(returnTo)}&returnSelectFolder=1${clientParam}`, {
      state: {
        uploadDraft: {
          selectedFiles,
          selectedFolderId,
          documentType,
          isCustomDocumentType,
          customDocumentType,
          tags,
          processingOptions,
        },
      },
    })
  }

  // Documents take the chosen folder's client and case; say which, or that there are none.
  const selectedFolder = folders.find((item) => String(item.id) === String(selectedFolderId))
  const selectedFolderNote = !selectedFolder ? '' : folderContext(selectedFolder)
    ? `Client and case: ${folderContext(selectedFolder)}`
    : 'This folder has no client or case. Choose or create a folder linked to one if needed.'

  const handleFolderChange = (event) => {
    if (event.target.value === '__create_folder__') {
      startFolderCreation()
      return
    }
    setSelectedFolderId(event.target.value)
  }

  const handleDocumentTypeChange = (event) => {
    if (event.target.value === '__custom_document_type__') {
      setDocumentType('')
      setIsCustomDocumentType(true)
      return
    }
    setDocumentType(event.target.value)
    setIsCustomDocumentType(false)
    setCustomDocumentType('')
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

  const requestLeave = () => {}

  const saveAndLeave = () => {
    setFlow('saving')
    window.setTimeout(() => navigate(leaveTarget ?? backTarget), 650)
  }

  const leaveWithoutSaving = () => {
    navigate(leaveTarget ?? backTarget)
  }

  return (
    <section className="add-case-page add-case-page--clean add-case-entry-page add-case-reference-page briefcase-form-page" aria-label="Upload documents workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, backTarget)} to={backTarget}><ArrowLeft size={14} />{clientId ? 'Back to Client' : 'Back to Briefcase'}</Link>
          <h1>Upload Documents</h1>
          <p>{clientId ? `Upload files into one of ${clientName || 'this client'}’s folders.` : 'Upload legal files into a folder. They take the folder’s client and case.'}</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="UploadDocuments" />
        </div>
      </header>

      <section className="case-create-shell">
        <form aria-label="Upload documents form" className="case-create-form client-short-form briefcase-upload-single-card" id="upload-documents-form" ref={formRef} onSubmit={handleSubmit}>
          <div className="briefcase-upload-card-header">
            <span className="briefcase-upload-card-icon"><UploadCloud size={22} /></span>
            <div><h2>Add documents</h2><p>Select files, choose where they belong, then save them to the briefcase.</p></div>
          </div>
          <div className="briefcase-upload-layout">
            <div className="briefcase-upload-files">
              <div className="case-upload briefcase-upload-dropzone">
                <UploadCloud size={32} />
                <strong>Drag & drop files here</strong>
                <span>{uploadPolicy.help_text} · You can select more than one file.</span>
                <input accept={uploadPolicy.accept} className="visually-hidden" multiple onChange={handleFileSelection} ref={fileInputRef} type="file" />
                <button className="case-purple-button" onClick={() => fileInputRef.current?.click()} type="button">Choose Files</button>
              </div>
              {selectedFiles.length > 0 && (
                <div className="upload-preview-panel briefcase-upload-preview">
                  <strong>{selectedFiles.length} file{selectedFiles.length === 1 ? '' : 's'} selected</strong>
                  {selectedFiles.map((file) => <span key={`${file.name}-${file.size}`}>{file.name} · {formatFileSize(file.size)}</span>)}
                </div>
              )}
              {uploadProgress.length > 0 && <div aria-live="polite" className="briefcase-upload-progress-list">{uploadProgress.map((item) => <div className={`briefcase-upload-progress is-${item.status}`} key={item.id}><div><strong>{item.name}</strong><span>{item.status === 'success' ? 'Uploaded' : item.status === 'error' ? `Failed: ${item.error}` : `${item.progress}%`}</span></div><div aria-label={`${item.name}: ${item.status === 'error' ? 'upload failed' : `${item.progress}% uploaded`}`} aria-valuemax="100" aria-valuemin="0" aria-valuenow={item.status === 'error' ? 0 : item.progress} className="briefcase-upload-progress-bar" role="progressbar"><span style={{ width: `${item.status === 'error' ? 0 : item.progress}%` }} /></div><div>{item.status === 'uploading' && <button onClick={() => cancelUpload(item.id)} type="button">Cancel</button>}{item.status === 'error' && <><button onClick={() => retryUpload(item.id)} type="button">Retry</button><button onClick={() => cancelUpload(item.id)} type="button">Remove</button></>}</div></div>)}</div>}
            </div>
            <div className="upload-details-section briefcase-upload-details">
              <div className="briefcase-upload-details-heading"><FileText size={18} /><strong>Document details</strong></div>
              <div className="form-grid case-form-grid">
                {isFolderUpload
                  ? <input name="folder" readOnly type="hidden" value={initialFolderId} />
                  : <>{clientId && <label className="case-wide"><span>Client</span><input readOnly value={clientName || 'Loading client…'} /></label>}<label><span>Folder *</span><select name="folder" onChange={handleFolderChange} required value={selectedFolderId}><option value="" disabled>{clientId && foldersLoaded && !folders.length ? 'No folders for this client yet' : 'Select folder'}</option>{folders.map((folder) => <option key={folder.id} value={folder.id}>{folderOptionLabel(folder)}</option>)}<option value="__create_folder__">+ Create new folder…</option></select>{selectedFolderNote && <small className="upload-folder-context">{selectedFolderNote}</small>}{clientId && foldersLoaded && !folders.length && <small className="upload-folder-context">Choose “Create new folder” to make one for this client.</small>}</label></>}
                <label><span>Document Type</span>{isCustomDocumentType ? <input autoFocus maxLength="40" name="document_type" onChange={(event) => setCustomDocumentType(event.target.value)} placeholder="Enter document type" value={customDocumentType} /> : <select name="document_type" onChange={handleDocumentTypeChange} value={documentType}><option value="">Select type</option>{DOCUMENT_TYPES.map((type) => <option key={type}>{type}</option>)}<option value="__custom_document_type__">+ Add document type…</option></select>}{isCustomDocumentType && <small>Enter a type for these uploaded documents.</small>}</label>
                <label className="case-wide"><span>Tags</span><input name="tags" onChange={(event) => setTags(event.target.value)} placeholder="urgent, affidavit, exhibit A, hearing" value={tags} /></label>
              </div>
              <label className={`briefcase-portal-share ${processingOptions.share_with_client_portal ? 'is-enabled' : ''}`}>
                <input checked={processingOptions.share_with_client_portal} name="share_with_client_portal" onChange={updateProcessingOption} type="checkbox" />
                <span className="briefcase-portal-share-icon"><Share2 size={18} /></span>
                <span className="briefcase-portal-share-copy"><strong>Share with client portal</strong><small>Give the client secure access to these files.</small></span>
                <span aria-hidden="true" className="briefcase-portal-share-control"><i /></span>
              </label>
            </div>
          </div>
        </form>
        {error && <p className="form-error">{error}</p>}
      </section>

      <footer className="client-sticky-footer add-case-reference-footer">
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, backTarget)} to={backTarget}><ArrowLeft size={15} />Back</Link>
        <span>
          <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, backTarget)} to={backTarget}>Cancel</Link>
          <button className="secondary-button" type="button"><Save size={16} />Save Draft</button>
          <button className="primary-button local-action-flow" disabled={flow === 'saving'} form="upload-documents-form" type="submit">{flow === 'saving' ? 'Uploading…' : 'Save Documents'} <ArrowRight size={16} /></button>
        </span>
      </footer>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Upload action status" aria-modal="true" role="dialog">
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
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-loading"><Loader2 size={21} /></span>
                  <div><strong>Saving Documents...</strong><p>Please wait while Legal World saves the documents.</p></div>
                </div>
                <div aria-live="polite" className="briefcase-upload-progress-list">{uploadProgress.map((item) => <div className={`briefcase-upload-progress is-${item.status}`} key={item.id}><div><strong>{item.name}</strong><span>{item.status === 'success' ? 'Uploaded' : item.status === 'error' ? item.error : `${item.progress}%`}</span></div><div aria-label={`${item.name}: ${item.progress}% uploaded`} aria-valuemax="100" aria-valuemin="0" aria-valuenow={item.progress} className="briefcase-upload-progress-bar" role="progressbar"><span style={{ width: `${item.progress}%` }} /></div></div>)}</div>
              </>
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
