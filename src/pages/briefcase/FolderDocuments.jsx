import { AlertTriangle, ArrowLeft, Bot, Download, FileText, FolderOpen, Pencil, UploadCloud } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import { ActionMenu, Badge, EmptyState, Toolbar } from '../../components/UI'
import {
  deleteBriefcaseFile,
  downloadBriefcaseFile,
  downloadBriefcaseFolder,
  fetchBriefcaseFiles,
  fetchBriefcaseFolder,
  updateBriefcaseFile,
} from '../../services/briefcaseService'

function FolderDocuments() {
  const { folderId } = useParams()
  const [folder, setFolder] = useState(null)
  const [files, setFiles] = useState([])
  const [searchValue, setSearchValue] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [filePendingDelete, setFilePendingDelete] = useState(null)
  const [fileBeingEdited, setFileBeingEdited] = useState(null)
  const [editForm, setEditForm] = useState(null)
  const [isSavingEdit, setIsSavingEdit] = useState(false)

  const fileParams = useMemo(() => ({ folder: folderId, search: searchValue }), [folderId, searchValue])

  useEffect(() => {
    let mounted = true
    Promise.all([fetchBriefcaseFolder(folderId), fetchBriefcaseFiles(fileParams)])
      .then(([folderData, fileData]) => {
        if (!mounted) return
        setFolder(folderData)
        setFiles(Array.isArray(fileData?.results) ? fileData.results : Array.isArray(fileData) ? fileData : [])
        setError('')
      })
      .catch((err) => {
        if (mounted) setError(err.message || 'Unable to open this folder.')
      })
      .finally(() => {
        if (mounted) setIsLoading(false)
      })
    return () => { mounted = false }
  }, [fileParams, folderId])

  const handleFileDownload = async (file) => {
    try {
      await downloadBriefcaseFile(file.id, file.original_name)
    } catch (err) {
      setError(err.message || 'Unable to download document.')
    }
  }

  const handleSearchChange = (value) => {
    setIsLoading(true)
    setSearchValue(value)
  }

  const handleFolderDownload = async () => {
    try {
      await downloadBriefcaseFolder(folderId, `${folder?.name || 'briefcase-folder'}.zip`)
    } catch (err) {
      setError(err.message || 'Unable to download folder.')
    }
  }

  const handleFileAction = (action, file) => {
    if (action === 'Open document' && file.file_url) {
      window.open(file.file_url, '_blank', 'noopener,noreferrer')
    } else if (action === 'Download') {
      handleFileDownload(file)
    } else if (action === 'Edit') {
      setFileBeingEdited(file)
      setEditForm({
        document_type: file.document_type || '',
        tags: file.tags || '',
        create_ai_summary: Boolean(file.create_ai_summary),
        extract_dates_and_parties: Boolean(file.extract_dates_and_parties),
        share_with_client_portal: Boolean(file.share_with_client_portal),
      })
    } else if (action === 'Delete') {
      setFilePendingDelete(file)
    }
  }

  const updateEditField = (event) => {
    const { name, type, checked, value } = event.target
    setEditForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
  }

  const handleEditSave = async (event) => {
    event.preventDefault()
    if (!fileBeingEdited || !editForm) return
    setIsSavingEdit(true)
    try {
      const updated = await updateBriefcaseFile(fileBeingEdited.id, editForm)
      setFiles((current) => current.map((file) => file.id === updated.id ? updated : file))
      setFileBeingEdited(null)
      setEditForm(null)
      setError('')
    } catch (err) {
      setError(err.message || 'Unable to update document.')
    } finally {
      setIsSavingEdit(false)
    }
  }

  const handleDelete = async () => {
    if (!filePendingDelete) return
    try {
      await deleteBriefcaseFile(filePendingDelete.id)
      setFiles((current) => current.filter((file) => file.id !== filePendingDelete.id))
      setFolder((current) => current ? {
        ...current,
        file_count: Math.max(0, Number(current.file_count || 0) - 1),
        files_label: `${Math.max(0, Number(current.file_count || 0) - 1)} ${Number(current.file_count || 0) - 1 === 1 ? 'file' : 'files'}`,
      } : current)
      setFilePendingDelete(null)
      setError('')
    } catch (err) {
      setError(err.message || 'Unable to delete document.')
      setFilePendingDelete(null)
    }
  }

  const getAiStatus = (file) => {
    if (file.ai_processing_status === 'Completed') return ['success', 'Ready']
    if (file.ai_processing_status === 'Failed') return ['danger', 'Failed']
    if (file.ai_processing_status === 'Not requested') return ['neutral', 'Not requested']
    return ['warning', 'Processing']
  }

  return (
    <section className="briefcase-page" aria-label="Folder documents workspace">
      <PageHeader
        backLabel="Back to Briefcase"
        backTo="/documents"
        eyebrow="My Briefcase"
        title={folder?.name || 'Folder'}
        description={folder ? `${folder.folder_type} · ${folder.linked_case || 'No linked case'} · ${folder.files_label}` : 'Loading folder details...'}
        action={
          <div className="toolbar-actions">
            <button className="secondary-button" disabled={!folder} onClick={handleFolderDownload} type="button"><Download size={17} />Download Folder</button>
            <Link className="primary-button" to={`/documents/upload?folder=${folderId}`}><UploadCloud size={17} />Upload</Link>
          </div>
        }
      />

      <ContentCard title="Documents" description="Files saved in this folder.">
        <Toolbar
          placeholder="Search documents..."
          onSearchChange={handleSearchChange}
          searchValue={searchValue}
        />
        {error && <p className="form-error">{error}</p>}
        {isLoading ? (
          <EmptyState icon={FolderOpen} title="Loading documents" description="Fetching the contents of this folder." />
        ) : !files.length ? (
          <EmptyState
            icon={FileText}
            title="No documents found"
            description={searchValue ? 'Try a different search.' : 'Upload the first document to this folder.'}
            action={!searchValue && <Link className="primary-button" to={`/documents/upload?folder=${folderId}`}><UploadCloud size={17} />Upload Document</Link>}
          />
        ) : (
          <div className="data-table folder-documents-table" aria-label="Folder document table">
            <div className="data-row data-head">
              <span>Document</span><span>Type</span><span>Size</span><span>AI Status</span><span>Updated</span><span>Action</span>
            </div>
            {files.map((file) => {
              const [statusTone, statusLabel] = getAiStatus(file)
              return <div className="data-row" key={file.id}>
                <strong><FileText aria-hidden="true" size={17} />{file.original_name}</strong>
                <span>{file.document_type || 'Document'}</span>
                <span>{file.size_label}</span>
                <Badge tone={statusTone}><Bot size={13} />{statusLabel}</Badge>
                <span>{new Date(file.updated_at).toLocaleDateString()}</span>
                <ActionMenu
                  itemRoutes={{ 'View details': `/documents/${folderId}/${file.id}` }}
                  items={['Open document', 'Download', 'View details', 'Edit', 'Delete']}
                  onAction={(action) => handleFileAction(action, file)}
                />
              </div>
            })}
          </div>
        )}
      </ContentCard>

      <Link className="secondary-button" to="/documents"><ArrowLeft size={16} />Back to Briefcase</Link>

      {fileBeingEdited && editForm && (
        <div className="action-modal-backdrop" role="presentation">
          <section aria-label="Edit document" aria-modal="true" className="action-modal document-edit-modal" role="dialog">
            <div className="action-modal-heading">
              <span className="action-modal-icon"><Pencil size={21} /></span>
              <div><strong>Edit document</strong><p>Update only the information entered when this document was uploaded.</p></div>
            </div>
            <form className="document-edit-form" onSubmit={handleEditSave}>
              <label><span>Document type</span><select name="document_type" onChange={updateEditField} value={editForm.document_type}><option value="">Select type</option><option>Pleading</option><option>Evidence</option><option>Court Order</option><option>CNIC / KYC</option><option>Contract</option></select></label>
              <label><span>Tags</span><input name="tags" onChange={updateEditField} placeholder="urgent, affidavit, exhibit A" value={editForm.tags} /></label>
              <div className="document-edit-options">
                <label><input checked={editForm.create_ai_summary} name="create_ai_summary" onChange={updateEditField} type="checkbox" />Create AI summary</label>
                <label><input checked={editForm.extract_dates_and_parties} name="extract_dates_and_parties" onChange={updateEditField} type="checkbox" />Extract dates and parties</label>
                <label><input checked={editForm.share_with_client_portal} name="share_with_client_portal" onChange={updateEditField} type="checkbox" />Create client share link</label>
              </div>
              <p className="document-edit-note">The uploaded file and AI-generated results cannot be edited manually.</p>
              <div className="action-modal-actions">
                <button className="secondary-button" disabled={isSavingEdit} onClick={() => { setFileBeingEdited(null); setEditForm(null) }} type="button">Cancel</button>
                <button className="primary-button local-action-flow" disabled={isSavingEdit} type="submit">{isSavingEdit ? 'Saving…' : 'Save Changes'}</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {filePendingDelete && (
        <div className="action-modal-backdrop" role="presentation">
          <section aria-label="Delete document" aria-modal="true" className="action-modal" role="dialog">
            <div className="action-modal-heading">
              <span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span>
              <div><strong>Delete document?</strong><p>{filePendingDelete.original_name} and its saved AI results will be permanently deleted.</p></div>
            </div>
            <div className="action-modal-actions">
              <button className="secondary-button" onClick={() => setFilePendingDelete(null)} type="button">Cancel</button>
              <button className="danger-button local-action-flow" onClick={handleDelete} type="button">Delete Document</button>
            </div>
          </section>
        </div>
      )}
    </section>
  )
}

export default FolderDocuments
