import { ArrowLeft, Check, ChevronDown, ChevronRight, Download, FileText, FolderOpen, History, MoveRight, Share2, Trash2, Upload, UploadCloud, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ActionMenu, Badge, EmptyState } from '../../components/UI'
import { deleteBriefcaseFile, downloadBriefcaseFile, fetchBriefcaseFileVersions, fetchBriefcaseFiles, fetchBriefcaseFolder, fetchBriefcaseFolderActivity, fetchBriefcaseFolders, moveBriefcaseFile, openBriefcaseFile, recordBriefcaseFolderActivity, updateBriefcaseFile, updateBriefcaseFolder, uploadBriefcaseFileVersion, uploadBriefcaseFiles } from '../../services/briefcaseService'

const fileKind = (name = '') => {
  const extension = name.split('.').pop()?.toLowerCase()
  if (extension === 'pdf') return 'PDF Document'
  if (['doc', 'docx'].includes(extension)) return 'Word Document'
  if (['xls', 'xlsx'].includes(extension)) return 'Spreadsheet'
  if (['jpg', 'jpeg', 'png', 'webp'].includes(extension)) return 'Image'
  return 'Document'
}

const folderTreeOptions = (folders = []) => {
  const children = folders.reduce((map, item) => ({ ...map, [item.parent_id || 'root']: [...(map[item.parent_id || 'root'] || []), item] }), {})
  const walk = (parent = 'root', depth = 0) => (children[parent] || []).flatMap((item) => [{ ...item, treeLabel: `${'— '.repeat(depth)}${item.name}` }, ...walk(item.id, depth + 1)])
  return walk()
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text)
    return
  }
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()
  const copied = document.execCommand('copy')
  textarea.remove()
  if (!copied) throw new Error('Unable to copy the link. Please copy it manually.')
}

function FolderDocuments() {
  const { folderId } = useParams()
  const navigate = useNavigate()
  const inputRef = useRef(null)
  const uploadControllers = useRef(new Map())
  const downloadControllers = useRef(new Map())
  const [folder, setFolder] = useState(null)
  const [files, setFiles] = useState([])
  const [searchValue, setSearchValue] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState([])
  const [uploadNotice, setUploadNotice] = useState('')
  const [downloadProgress, setDownloadProgress] = useState({})
  const [error, setError] = useState('')
  const [selectedIds, setSelectedIds] = useState([])
  const [folderOptions, setFolderOptions] = useState([])
  const [moveDialogOpen, setMoveDialogOpen] = useState(false)
  const [moveTarget, setMoveTarget] = useState('')
  const [expandedMoveFolderIds, setExpandedMoveFolderIds] = useState(() => new Set())
  const [bulkWorking, setBulkWorking] = useState(false)
  const [documentShareFile, setDocumentShareFile] = useState(null)
  const [documentShareDays, setDocumentShareDays] = useState('7')
  const [requireAccessCode, setRequireAccessCode] = useState(false)
  const [accessCode, setAccessCode] = useState('')
  const [documentShareLink, setDocumentShareLink] = useState('')
  const [copiedShareLink, setCopiedShareLink] = useState('')
  const [copyToast, setCopyToast] = useState('')
  const [versionFile, setVersionFile] = useState(null)
  const [versions, setVersions] = useState([])
  const [versionDialogFile, setVersionDialogFile] = useState(null)
  const [versionUploading, setVersionUploading] = useState(false)
  const [detailFile, setDetailFile] = useState(null)
  const [detailTab, setDetailTab] = useState('details')
  const [detailVersions, setDetailVersions] = useState([])
  const [renameFile, setRenameFile] = useState(null)
  const [renameValue, setRenameValue] = useState('')
  const [renaming, setRenaming] = useState(false)
  const [shareDialogOpen, setShareDialogOpen] = useState(false)
  const [shareExpiryDays, setShareExpiryDays] = useState('7')
  const [shareLink, setShareLink] = useState('')
  const [folderRequireAccessCode, setFolderRequireAccessCode] = useState(false)
  const [folderAccessCode, setFolderAccessCode] = useState('')
  const [filePendingRecycle, setFilePendingRecycle] = useState(null)
  const [isRecyclingFile, setIsRecyclingFile] = useState(false)
  const [folderActivity, setFolderActivity] = useState([])
  const [activityLoading, setActivityLoading] = useState(true)
  const [activityExpanded, setActivityExpanded] = useState(false)
  const params = useMemo(() => ({ folder: folderId, search: searchValue }), [folderId, searchValue])

  const loadFolder = async (showLoading = true) => {
    if (showLoading) setIsLoading(true)
    try {
      const [folderData, fileData, activityData] = await Promise.all([fetchBriefcaseFolder(folderId), fetchBriefcaseFiles(params), fetchBriefcaseFolderActivity(folderId)])
      setFolder(folderData)
      setFiles(Array.isArray(fileData?.results) ? fileData.results : Array.isArray(fileData) ? fileData : [])
      setFolderActivity(Array.isArray(activityData) ? activityData : activityData.results || [])
      setActivityLoading(false)
      setSelectedIds([])
      setError('')
    } catch (err) { setError(err.message || 'Unable to open this folder.') } finally { if (showLoading) setIsLoading(false) }
  }

  useEffect(() => {
    let mounted = true
    Promise.all([fetchBriefcaseFolder(folderId), fetchBriefcaseFiles(params), fetchBriefcaseFolderActivity(folderId)])
      .then(([folderData, fileData, activityData]) => {
        if (!mounted) return
        setFolder(folderData)
        setFiles(Array.isArray(fileData?.results) ? fileData.results : Array.isArray(fileData) ? fileData : [])
        setFolderActivity(Array.isArray(activityData) ? activityData : activityData.results || [])
        setError('')
      })
      .catch((err) => { if (mounted) setError(err.message || 'Unable to open this folder.') })
      .finally(() => { if (mounted) { setIsLoading(false); setActivityLoading(false) } })
    return () => { mounted = false }
  }, [params, folderId])

  const upload = async (selectedFiles) => {
    const documents = Array.from(selectedFiles || [])
    if (!documents.length) return
    setIsUploading(true)
    setError('')
    setUploadNotice('')
    const uploadRows = documents.map((file, index) => ({ id: `${file.name}-${file.size}-${file.lastModified}-${index}`, name: file.name, file, progress: 0, status: 'uploading', error: '' }))
    setUploadProgress(uploadRows)
    try {
      for (let index = 0; index < documents.length; index += 1) {
        const file = documents[index]
        const rowId = uploadRows[index].id
        const payload = new FormData()
        payload.append('folder', folderId)
        payload.append('files', file)
        const controller = new AbortController()
        uploadControllers.current.set(rowId, controller)
        const uploadOptions = { signal: controller.signal, requestId: rowId, onProgress: (progress) => setUploadProgress((current) => current.map((row) => row.id === rowId ? { ...row, progress } : row)) }
        try {
          await uploadBriefcaseFiles(payload, uploadOptions)
        } catch (uploadError) {
          if (uploadError.status !== 409) throw uploadError
          const newVersion = window.confirm('A file with this name exists. Upload it as a new version? Select Cancel to keep both instead.')
          payload.set('on_duplicate', newVersion ? 'new_version' : 'keep_both')
          await uploadBriefcaseFiles(payload, uploadOptions)
        }
        uploadControllers.current.delete(rowId)
        setUploadProgress((current) => current.map((row) => row.id === rowId ? { ...row, progress: 100, status: 'success' } : row))
      }
      await loadFolder(false)
      setUploadNotice(`${documents.length} document${documents.length === 1 ? '' : 's'} uploaded successfully.`)
    } catch (err) {
      if (err.name === 'AbortError') return
      setUploadProgress((current) => current.map((row) => row.status === 'uploading' ? { ...row, status: 'error', error: err.message || 'Upload failed.' } : row))
      setError(err.message || 'Unable to upload documents.')
    } finally { setIsUploading(false) }
  }

  const cancelUpload = (rowId) => {
    uploadControllers.current.get(rowId)?.abort()
    uploadControllers.current.delete(rowId)
    setUploadProgress((current) => current.filter((row) => row.id !== rowId))
  }

  const retryUpload = (rowId) => {
    const row = uploadProgress.find((item) => item.id === rowId)
    if (!row?.file) return
    setUploadProgress((current) => current.map((item) => item.id === rowId ? { ...item, progress: 0, status: 'uploading', error: '' } : item))
    upload([row.file])
  }

  const downloadFile = async (file) => {
    const key = `file-${file.id}`
    const controller = new AbortController()
    downloadControllers.current.set(key, controller)
    setDownloadProgress((current) => ({ ...current, [key]: { progress: 0, status: 'downloading' } }))
    try {
      await downloadBriefcaseFile(file.id, file.original_name, { signal: controller.signal, onProgress: (progress) => setDownloadProgress((current) => ({ ...current, [key]: { progress, status: 'downloading' } })) })
      setDownloadProgress((current) => ({ ...current, [key]: { progress: 100, status: 'success' } }))
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message || 'Unable to download document.')
      setDownloadProgress((current) => ({ ...current, [key]: { progress: 0, status: err.name === 'AbortError' ? 'cancelled' : 'error' } }))
    } finally { downloadControllers.current.delete(key) }
  }

  const shareFolder = async () => {
    if (folderRequireAccessCode && !folderAccessCode.trim()) { setError('Enter an access code or turn off access-code protection.'); return }
    try {
      const expires = new Date()
      expires.setDate(expires.getDate() + Number(shareExpiryDays))
      const updated = await updateBriefcaseFolder(folderId, { share_with_client_portal: true, require_code: folderRequireAccessCode, share_expires_at: expires.toISOString(), share_access_code: folderRequireAccessCode ? folderAccessCode : '' })
      setFolder(updated)
      setShareLink(updated.share_url || '')
    } catch (err) { setError(err.message || 'Unable to generate the client link.') }
  }

  const handleFileAction = async (action, file) => {
    try {
      if (action === 'Open') {
        openFile(file)
        return
      }
      if (action === 'Analyze with Ask Lex AI') {
        navigate('/ask-lex-ai', { state: { briefcaseAttachment: { id: file.id, name: file.original_name, type: file.mime_type || file.content_type || '' } } })
        return
      }
      if (action === 'Share with Client') { setDocumentShareFile(file); setDocumentShareLink(''); setCopiedShareLink(''); setAccessCode(''); setRequireAccessCode(false) }
      if (action === 'Stop Sharing') {
        const updated = await updateBriefcaseFile(file.id, { share_with_client_portal: false, share_access_code: '' })
        setFiles((items) => items.map((item) => item.id === updated.id ? updated : item))
      }
      if (action === 'Download') await downloadFile(file)
      if (action === 'View Details & Activity') {
        setDetailFile(file)
        setDetailTab('details')
        setDetailVersions(await fetchBriefcaseFileVersions(file.id))
      }
      if (action === 'Version History') {
        const history = await fetchBriefcaseFileVersions(file.id)
        setVersions(history)
        setVersionFile(null)
        setVersionDialogFile(file)
      }
      if (action === 'Edit') { setRenameFile(file); setRenameValue(file.original_name) }
      if (action === 'Move') { await openMoveDialog([file.id]) }
      if (action === 'Move to Recycle Bin') setFilePendingRecycle(file)
    } catch (err) { setError(err.message || 'Unable to complete document action.') }
  }

  const openFile = async (file) => {
    try {
      await openBriefcaseFile(file)
      recordBriefcaseFolderActivity(folderId, { event: 'document_preview_opened', file_id: file.id })
        .then(() => fetchBriefcaseFolderActivity(folderId))
        .then((items) => setFolderActivity(Array.isArray(items) ? items : items.results || []))
        .catch(() => {})
    } catch (err) { setError(err.message || 'Unable to open document.') }
  }

  const openVersion = async (version) => {
    try {
      await openBriefcaseFile(versionDialogFile, { versionId: version.id, name: version.original_name })
    } catch (err) { setError(err.message || 'Unable to open this document version.') }
  }

  const shareDocument = async () => {
    if (!documentShareFile || (requireAccessCode && !accessCode.trim())) { setError('Enter an access code or turn off access-code protection.'); return }
    try {
      const expires = new Date()
      expires.setDate(expires.getDate() + Number(documentShareDays))
      const updated = await updateBriefcaseFile(documentShareFile.id, { share_with_client_portal: true, require_code: requireAccessCode, share_expires_at: expires.toISOString(), share_access_code: requireAccessCode ? accessCode : '' })
      setDocumentShareLink(updated.share_url || '')
    } catch (err) { setError(err.message || 'Unable to share this document.') }
  }
  const copyShareLink = async (link, type) => {
    try {
      await copyText(link)
      setCopiedShareLink(type)
      setCopyToast('Link copied to clipboard.')
      window.setTimeout(() => {
        setCopiedShareLink('')
        setCopyToast('')
      }, 2500)
    } catch (err) { setError(err.message || 'Unable to copy the link.') }
  }
  const uploadVersion = async () => {
    if (!versionFile || !versionDialogFile) return
    setVersionUploading(true)
    try {
      const updated = await uploadBriefcaseFileVersion(versionDialogFile.id, versionFile)
      setFiles((items) => items.map((item) => item.id === updated.id ? updated : item))
      setVersions(await fetchBriefcaseFileVersions(updated.id))
      setVersionFile(null)
      setVersionDialogFile(updated)
    } catch (err) { setError(err.message || 'Unable to upload this version.') } finally { setVersionUploading(false) }
  }
  const revokeDocumentShare = async () => {
    if (!detailFile) return
    try {
      const updated = await updateBriefcaseFile(detailFile.id, { share_with_client_portal: false, share_access_code: '' })
      setDetailFile(updated)
      setFiles((items) => items.map((item) => item.id === updated.id ? updated : item))
    } catch (err) { setError(err.message || 'Unable to revoke access.') }
  }
  const saveRename = async (event) => {
    event.preventDefault()
    if (!renameFile || !renameValue.trim()) return
    setRenaming(true)
    try {
      const updated = await updateBriefcaseFile(renameFile.id, { original_name: renameValue.trim() })
      setFiles((items) => items.map((item) => item.id === updated.id ? updated : item))
      if (detailFile?.id === updated.id) setDetailFile(updated)
      setRenameFile(null)
    } catch (err) { setError(err.message || 'Unable to rename this document.') } finally { setRenaming(false) }
  }

  const visibleFiles = files.filter((file) => {
    const query = searchValue.trim().toLowerCase()
    return !query || `${file.original_name} ${fileKind(file.original_name)} ${file.document_type || ''}`.toLowerCase().includes(query)
  })
  const selectedFiles = visibleFiles.filter((file) => selectedIds.includes(file.id))
  const toggleFile = (fileId) => setSelectedIds((current) => current.includes(fileId) ? current.filter((id) => id !== fileId) : [...current, fileId])
  const toggleAll = () => setSelectedIds(selectedFiles.length === visibleFiles.length ? [] : visibleFiles.map((file) => file.id))
  const openMoveDialog = async (fileIds = null) => {
    try {
      const data = await fetchBriefcaseFolders()
      setFolderOptions(folderTreeOptions((Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : []).filter((item) => String(item.id) !== String(folderId))))
      if (fileIds) setSelectedIds(fileIds)
      setMoveTarget('')
      setMoveDialogOpen(true)
    } catch (err) { setError(err.message || 'Unable to load destination folders.') }
  }
  const moveFolderChildren = folderOptions.reduce((map, item) => ({ ...map, [item.parent_id || 'root']: [...(map[item.parent_id || 'root'] || []), item] }), {})
  const toggleMoveFolder = (folderId) => setExpandedMoveFolderIds((current) => { const next = new Set(current); if (next.has(folderId)) next.delete(folderId); else next.add(folderId); return next })
  const renderMoveFolders = (parent = 'root', depth = 0) => (moveFolderChildren[parent] || []).flatMap((item) => [
    <div className="folder-move-tree-row" key={item.id} style={{ paddingInlineStart: `${depth * 18}px` }}>
      {moveFolderChildren[item.id]?.length ? <button aria-expanded={expandedMoveFolderIds.has(item.id)} aria-label={`${expandedMoveFolderIds.has(item.id) ? 'Collapse' : 'Expand'} ${item.name}`} className="briefcase-tree-toggle" onClick={() => toggleMoveFolder(item.id)} type="button"><ChevronRight className={expandedMoveFolderIds.has(item.id) ? 'is-expanded' : ''} size={15} /></button> : <span className="briefcase-tree-toggle-spacer" />}
      <button className={moveTarget === String(item.id) ? 'folder-move-option is-selected' : 'folder-move-option'} onClick={() => setMoveTarget(String(item.id))} type="button">{item.name}</button>
    </div>,
    ...(expandedMoveFolderIds.has(item.id) ? renderMoveFolders(item.id, depth + 1) : []),
  ])
  const moveSelected = async () => {
    if (!moveTarget || !selectedIds.length) return
    setBulkWorking(true)
    try {
      await Promise.all(selectedIds.map((id) => moveBriefcaseFile(id, { folder: Number(moveTarget) })))
      setMoveDialogOpen(false)
      await loadFolder(false)
    } catch (err) { setError(err.message || 'Unable to move selected documents.') } finally { setBulkWorking(false) }
  }
  const recycleSelected = async () => {
    if (!selectedIds.length || !window.confirm(`Move ${selectedIds.length} selected document(s) to Recycle Bin?`)) return
    setBulkWorking(true)
    try {
      await Promise.all(selectedIds.map((id) => deleteBriefcaseFile(id)))
      await loadFolder(false)
    } catch (err) { setError(err.message || 'Unable to move selected documents to Recycle Bin.') } finally { setBulkWorking(false) }
  }
  const recycleFile = async () => {
    if (!filePendingRecycle) return
    setIsRecyclingFile(true)
    try {
      await deleteBriefcaseFile(filePendingRecycle.id)
      setFilePendingRecycle(null)
      await loadFolder(false)
    } catch (err) { setError(err.message || 'Unable to move document to Recycle Bin.') } finally { setIsRecyclingFile(false) }
  }

  return <section className="folder-workspace" aria-label="Folder documents workspace">
    <nav className="folder-workspace-back" aria-label="Folder path"><Link to="/documents"><ArrowLeft size={15} />My Briefcase</Link>{folder?.path?.map((part, index) => <span key={part.id}> / {index === folder.path.length - 1 ? part.name : <Link to={`/documents/${part.id}`}>{part.name}</Link>}</span>)}</nav>
    <header className="folder-workspace-header"><div><span className="folder-workspace-eyebrow">MY BRIEFCASE / FOLDERS</span><h1><FolderOpen size={36} />{folder?.name || 'Folder'}</h1><p>My Briefcase</p></div><div className="folder-workspace-actions"><Link className="secondary-button local-action-flow" to={`/documents/create-folder?parent=${folderId}`}><FolderOpen size={16} />New Subfolder</Link><Link className="secondary-button local-action-flow" to={`/documents/create-folder?edit=${folderId}`}>Edit Folder</Link><button className="secondary-button local-action-flow" disabled={!folder} onClick={() => { setShareLink(''); setCopiedShareLink(''); setFolderRequireAccessCode(false); setFolderAccessCode(''); setShareDialogOpen(true) }} type="button"><Share2 size={16} />Share with Client</button><button className="primary-button local-action-flow" onClick={() => inputRef.current?.click()} type="button"><UploadCloud size={17} />Upload File</button></div></header>
    {folder && <div className="folder-workspace-meta"><span>Type: <b>{folder.folder_type || 'General'}</b></span><span>Client: <b>{folder.client_name || 'Not linked'}</b></span><span>Case: <b>{folder.linked_case || 'Not linked'}</b></span><Badge tone={folder.share_with_client_portal ? 'success' : 'neutral'}>{folder.share_with_client_portal ? 'Shared' : 'Private'}</Badge></div>}
    <section className="folder-documents-panel"><div><h2>Documents <small>{folder?.file_count || 0}</small></h2><p>Files saved in this folder.</p></div><input accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.txt" hidden multiple onChange={(event) => upload(event.target.files)} ref={inputRef} type="file" /><div className={`folder-upload-zone ${isUploading ? 'is-uploading' : ''}`} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); upload(event.dataTransfer.files) }} role="button" tabIndex="0"><div><strong><UploadCloud size={16} />{isUploading ? 'Uploading documents…' : 'Add documents to this folder'}</strong><span>Drag files here or choose them from your computer · PDF, Word, images or text · 20 MB each</span></div><button className="primary-button local-action-flow" disabled={isUploading} onClick={() => inputRef.current?.click()} type="button"><Upload size={16} />Upload</button></div>{uploadProgress.length > 0 && <div aria-live="polite" className="briefcase-upload-progress-list folder-upload-progress-list">{uploadProgress.map((item) => <div className={`briefcase-upload-progress is-${item.status}`} key={item.id}><div><strong>{item.name}</strong><span>{item.status === 'success' ? 'Uploaded' : item.status === 'error' ? item.error : `${item.progress}%`}</span></div><div aria-label={`${item.name}: ${item.progress}% uploaded`} aria-valuemax="100" aria-valuemin="0" aria-valuenow={item.progress} className="briefcase-upload-progress-bar" role="progressbar"><span style={{ width: `${item.progress}%` }} /></div></div>)}</div>}{uploadNotice && <p className="briefcase-upload-notice" role="status">{uploadNotice}</p>}<label className="folder-document-search"><FileText size={15} /><input onChange={(event) => setSearchValue(event.target.value)} placeholder="Search documents..." value={searchValue} /></label>{selectedIds.length > 0 && <div className="folder-selection-bar"><strong><Check size={18} />{selectedIds.length} documents selected</strong><span><button className="secondary-button local-action-flow" disabled={bulkWorking} onClick={openMoveDialog} type="button"><MoveRight size={16} />Move to Folder</button><button className="danger-button local-action-flow" disabled={bulkWorking} onClick={recycleSelected} type="button"><Trash2 size={16} />Move to Recycle Bin</button><button className="secondary-button" onClick={() => setSelectedIds([])} type="button">Clear Selection</button></span></div>}{error && <p className="form-error">{error}</p>}{isLoading ? <EmptyState icon={FolderOpen} title="Loading documents" description="Fetching the contents of this folder." /> : !visibleFiles.length ? <EmptyState icon={FileText} title={searchValue ? 'No matching documents' : 'No documents yet'} description={searchValue ? 'Try another search term.' : 'Upload files directly into this folder.'} /> : <div className="folder-document-table"><div className="folder-document-row folder-document-head"><span className="folder-row-checkbox"><input aria-label="Select all documents" checked={visibleFiles.length > 0 && selectedFiles.length === visibleFiles.length} onChange={toggleAll} type="checkbox" /></span><span>Document</span><span>Type</span><span>Size</span><span>Sharing</span><span>Updated</span><span>Action</span></div>{visibleFiles.map((file) => <div className={`folder-document-row ${selectedIds.includes(file.id) ? 'is-selected' : ''}`} key={file.id}><span className="folder-row-checkbox"><input aria-label={`Select ${file.original_name}`} checked={selectedIds.includes(file.id)} onChange={() => toggleFile(file.id)} type="checkbox" /></span><strong><FileText size={18} /><button aria-label={`Open ${file.original_name}`} className="document-file-name document-file-name-button" onClick={() => openFile(file)} type="button">{file.original_name}</button>{file.version_count > 0 && <small className="document-version-badge">V{Number(file.version_count) + 1}</small>}</strong><span>{fileKind(file.original_name)}</span><span>{file.size_label}</span><span><Badge tone={file.share_with_client_portal ? 'success' : 'neutral'}>{file.share_with_client_portal ? 'Shared' : 'Private'}</Badge></span><span>{new Date(file.updated_at).toLocaleDateString()}</span><ActionMenu itemRoutes={{ Move: `/documents/${folderId}` }} items={['Open', 'Analyze with Ask Lex AI', file.share_with_client_portal ? 'Stop Sharing' : 'Share with Client', 'Download', 'View Details & Activity', 'Version History', 'Edit', 'Move', 'Move to Recycle Bin']} onAction={(action) => handleFileAction(action, file)} /></div>)}</div>}</section>
    {uploadProgress.length > 0 && <div className="folder-upload-controls" aria-live="polite">{uploadProgress.filter((item) => item.status === 'uploading').map((item) => <button className="secondary-button" key={`cancel-${item.id}`} onClick={() => cancelUpload(item.id)} type="button">Cancel {item.name}</button>)}{uploadProgress.filter((item) => item.status === 'error').map((item) => <span key={`retry-${item.id}`}><button className="secondary-button" onClick={() => retryUpload(item.id)} type="button">Retry {item.name}</button><button className="secondary-button" onClick={() => setUploadProgress((current) => current.filter((row) => row.id !== item.id))} type="button">Remove</button></span>)}</div>}
    {Object.entries(downloadProgress).some(([, item]) => item.status === 'downloading') && <div className="folder-download-progress" aria-live="polite">{Object.entries(downloadProgress).filter(([, item]) => item.status === 'downloading').map(([key, item]) => <div key={key}><span>Downloading… {item.progress}%</span><progress max="100" value={item.progress} /><button className="secondary-button" onClick={() => downloadControllers.current.get(key)?.abort()} type="button">Cancel</button></div>)}</div>}
    <section className={`folder-activity-panel${activityExpanded ? ' is-expanded' : ''}`} aria-label="Folder activity">
      <button aria-controls="folder-activity-content" aria-expanded={activityExpanded} className="folder-activity-header" onClick={() => setActivityExpanded((current) => !current)} type="button">
        <span><strong>Folder Activity</strong><small>Recent activity for this folder and its documents.</small></span>
        <ChevronDown aria-hidden="true" size={21} />
      </button>
      {activityExpanded && <div id="folder-activity-content">{activityLoading ? <p className="folder-activity-empty">Loading activity…</p> : folderActivity.length ? <div className="folder-activity-list">{folderActivity.map((item) => <article className="folder-activity-item" key={item.id}><div className="folder-activity-field folder-activity-field--title"><span>Activity</span><strong>{item.title}</strong></div><div className="folder-activity-field"><span>Performed by</span><strong>{item.actor_name || 'System'}</strong></div><div className="folder-activity-field"><span>Date &amp; time</span><time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString()}</time></div></article>)}</div> : <p className="folder-activity-empty">No activity has been recorded for this folder yet.</p>}</div>}
    </section>
    {moveDialogOpen && <div className="action-modal-backdrop" role="presentation"><section aria-label="Move selected documents" aria-modal="true" className="action-modal" role="dialog"><div className="action-modal-heading"><span className="action-modal-icon"><MoveRight size={21} /></span><div><strong>Move to Folder</strong><p>Select where to move the {selectedIds.length} selected documents.</p></div></div><div aria-label="Destination folder tree" className="folder-move-tree"><p className="folder-move-tree-placeholder">Select destination folder</p>{renderMoveFolders()}</div><div className="action-modal-actions"><button className="secondary-button" disabled={bulkWorking} onClick={() => setMoveDialogOpen(false)} type="button">Cancel</button><button className="primary-button" disabled={!moveTarget || bulkWorking} onClick={moveSelected} type="button">{bulkWorking ? 'Moving…' : 'Move Documents'}</button></div></section></div>}
    {copyToast && <div className="action-toast" role="status"><Check size={16} />{copyToast}</div>}
    {shareDialogOpen && <div className="action-modal-backdrop" role="presentation"><section aria-label="Share folder with client" aria-modal="true" className="action-modal document-share-modal" role="dialog"><div className="action-modal-heading"><span className="action-modal-icon"><Share2 size={21} /></span><div><strong>Share Folder with Client</strong><p>Choose who may view this folder and for how long.</p></div></div>{shareLink ? <div className="folder-share-link"><strong>Client preview link created</strong><input readOnly value={shareLink} /><button className="secondary-button" onClick={() => copyShareLink(shareLink, 'folder')} type="button">{copiedShareLink === 'folder' ? <><Check size={16} />Copied!</> : 'Copy Link'}</button></div> : <><div className="folder-share-summary"><strong><FolderOpen size={22} />{folder?.name}</strong><span>{folder?.client_name || 'No linked client'} · {folder?.file_count || 0} document(s)</span></div><label className="folder-share-expiry"><span>Client name *</span><input readOnly value={folder?.client_name || 'No linked client'} /></label><label className="folder-share-expiry"><span>Link expires after</span><select onChange={(event) => setShareExpiryDays(event.target.value)} value={shareExpiryDays}><option value="7">7 days</option><option value="30">30 days</option><option value="90">90 days</option></select></label><label className="document-code-toggle"><input checked={folderRequireAccessCode} onChange={(event) => setFolderRequireAccessCode(event.target.checked)} type="checkbox" />Require access code</label>{folderRequireAccessCode && <input className="document-access-code" maxLength="64" onChange={(event) => setFolderAccessCode(event.target.value)} placeholder="Enter an access code for client" value={folderAccessCode} />}</>}<div className="action-modal-actions"><button className="secondary-button" onClick={() => setShareDialogOpen(false)} type="button">{shareLink ? 'Close' : 'Cancel'}</button>{!shareLink && <button className="primary-button local-action-flow" onClick={shareFolder} type="button">Generate Preview Link </button>}</div></section></div>}
    {documentShareFile && <div className="action-modal-backdrop" role="presentation"><section aria-label="Share document with client" aria-modal="true" className="action-modal document-share-modal" role="dialog"><div className="action-modal-heading"><span className="action-modal-icon"><Share2 size={21} /></span><div><strong>Share Document with Client</strong><p>Choose who may view this document and for how long.</p></div></div>{documentShareLink ? <div className="folder-share-link"><strong>Client preview link created</strong><input readOnly value={documentShareLink} /><button className="secondary-button" onClick={() => copyShareLink(documentShareLink, 'document')} type="button">{copiedShareLink === 'document' ? <><Check size={16} />Copied!</> : 'Copy Link'}</button></div> : <><div className="folder-share-summary"><strong><FileText size={22} />{documentShareFile.original_name}</strong><span>{folder?.client_name || 'No linked client'} · {documentShareFile.size_label}</span></div><label className="folder-share-expiry"><span>Client name *</span><input readOnly value={folder?.client_name || 'No linked client'} /></label><label className="folder-share-expiry"><span>Link expires after</span><select onChange={(event) => setDocumentShareDays(event.target.value)} value={documentShareDays}><option value="7">7 days</option><option value="30">30 days</option><option value="90">90 days</option></select></label><label className="document-code-toggle"><input checked={requireAccessCode} onChange={(event) => setRequireAccessCode(event.target.checked)} type="checkbox" />Require access code</label>{requireAccessCode && <input className="document-access-code" maxLength="64" onChange={(event) => setAccessCode(event.target.value)} placeholder="Enter an access code for client" value={accessCode} />}</>}<div className="action-modal-actions"><button className="secondary-button" onClick={() => setDocumentShareFile(null)} type="button">{documentShareLink ? 'Close' : 'Cancel'}</button>{!documentShareLink && <button className="primary-button local-action-flow" onClick={shareDocument} type="button">Generate Preview Link</button>}</div></section></div>}
    {detailFile && <div className="action-modal-backdrop" role="presentation"><section aria-label="Document Details" aria-modal="true" className="action-modal document-details-modal" role="dialog"><h2>Document Details</h2><div className="document-detail-summary"><strong>{detailFile.original_name}</strong><span>{fileKind(detailFile.original_name)} · {detailFile.size_label}</span></div><nav className="document-detail-tabs">{['details', 'versions', 'activity', 'sharing'].map((tab) => <button className={detailTab === tab ? 'is-active' : ''} key={tab} onClick={() => setDetailTab(tab)} type="button">{tab}</button>)}</nav>{detailTab === 'details' && <div className="document-detail-grid"><div><span>Folder</span><strong>{folder?.name || 'My Briefcase'}</strong></div><div><span>Updated</span><strong>{new Date(detailFile.updated_at).toLocaleDateString()}</strong></div><div><span>Type</span><strong>{fileKind(detailFile.original_name)}</strong></div><div><span>Size</span><strong>{detailFile.size_label}</strong></div><div><span>Linked Case</span><strong>{folder?.linked_case || 'Not linked'}</strong></div><div><span>AI Status</span><strong>{detailFile.ai_processing_status || 'Not requested'}</strong></div></div>}{detailTab === 'versions' && <div className="document-detail-panel">{[...detailVersions].reverse().map((version, index) => <p key={version.id}>Version {index + 1} — {new Date(version.created_at).toLocaleDateString()}</p>)}<p>Version {detailVersions.length + 1} — {new Date(detailFile.updated_at).toLocaleDateString()} <b>Current</b></p><button className="secondary-button" onClick={() => { setDetailFile(null); setVersionDialogFile(detailFile); setVersions(detailVersions) }} type="button">Manage Versions</button></div>}{detailTab === 'activity' && <div className="document-detail-panel"><p><strong>Uploaded from computer</strong><br />{new Date(detailFile.created_at).toLocaleString()}</p><p><strong>{detailFile.ai_indexed ? 'Automatic indexing complete' : 'Document processing'}</strong><br />{detailFile.ai_indexed ? 'Indexed and ready for search.' : 'Processing is pending.'}</p>{detailFile.share_with_client_portal && <p><strong>Preview access created</strong><br />{folder?.client_name || 'Client'} · Shared document</p>}</div>}{detailTab === 'sharing' && <div className="document-detail-panel">{detailFile.share_with_client_portal ? <><p><strong>{folder?.client_name || 'Client'} <b>Active</b></strong><br />Expires {detailFile.share_expires_at ? new Date(detailFile.share_expires_at).toLocaleString() : 'Never'}</p><button className="danger-button" onClick={revokeDocumentShare} type="button">Revoke Access</button></> : <p>This document is private. Use Share with Client from the document menu to create access.</p>}</div>}<div className="action-modal-actions"><button className="secondary-button" onClick={() => setDetailFile(null)} type="button">Cancel</button><button className="primary-button" onClick={() => setDetailFile(null)} type="button">Done</button></div></section></div>}
    {versionDialogFile && <div className="action-modal-backdrop" role="presentation"><section aria-label="Document version history" aria-modal="true" className="action-modal document-version-modal" role="dialog"><div className="action-modal-heading"><span className="action-modal-icon"><History size={21} /></span><div><strong>Document Version History</strong><p>Every revision is retained. Select a filename to open that exact version.</p></div></div><p className="folder-type-help">The main document list always shows the latest uploaded filename and extension.</p><div className="document-version-table"><div><span>Version & file</span><span>Uploaded</span><span>Size</span><span>Open</span></div><div><strong><span>v{versions.length + 1} <small>Current</small></span><button className="document-version-name" onClick={() => openFile(versionDialogFile)} type="button">{versionDialogFile.original_name}</button></strong><span>{new Date(versionDialogFile.updated_at).toLocaleDateString()}</span><span>{versionDialogFile.size_label}</span><button className="secondary-button document-version-open" onClick={() => openFile(versionDialogFile)} type="button">Open</button></div>{versions.map((version, index) => <div key={version.id}><strong><span>v{versions.length - index}</span><button className="document-version-name" onClick={() => openVersion(version)} type="button">{version.original_name}</button></strong><span>{new Date(version.created_at).toLocaleDateString()}</span><span>{version.size_label}</span><button className="secondary-button document-version-open" onClick={() => openVersion(version)} type="button">Open</button></div>)}</div><input accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.txt" className="document-version-input" onChange={(event) => setVersionFile(event.target.files?.[0] || null)} type="file" /><p className="folder-type-help">Maximum 20 MB per revision.</p><div className="action-modal-actions"><button className="secondary-button" onClick={() => setVersionDialogFile(null)} type="button">Cancel</button><button className="primary-button local-action-flow" disabled={!versionFile || versionUploading} onClick={uploadVersion} type="button">{versionUploading ? 'Uploading…' : 'Upload New Version'}</button></div></section></div>}
    {renameFile && <div className="action-modal-backdrop" role="presentation"><section aria-label="Rename document" aria-modal="true" className="action-modal document-rename-modal" role="dialog"><form onSubmit={saveRename}><div className="action-modal-heading"><span className="action-modal-icon"><FileText size={21} /></span><div><strong>Rename Document</strong><p>Update the name shown in your briefcase. The file and versions stay unchanged.</p></div></div><label className="document-rename-field"><span>Document name</span><input autoFocus maxLength="255" onChange={(event) => setRenameValue(event.target.value)} value={renameValue} /></label><div className="action-modal-actions"><button className="secondary-button" disabled={renaming} onClick={() => setRenameFile(null)} type="button">Cancel</button><button className="primary-button local-action-flow" disabled={!renameValue.trim() || renaming} type="submit">{renaming ? 'Saving…' : 'Save Name'}</button></div></form></section></div>}
    {filePendingRecycle && <div className="action-modal-backdrop" role="presentation"><section aria-modal="true" className="action-modal recycle-confirm-modal" role="dialog"><h2>Move Document to Recycle Bin</h2><p>Move <strong>{filePendingRecycle.original_name}</strong> to Recycle Bin?</p><p className="modal-note">The document will be recoverable for 30 days.</p><div className="modal-actions"><button className="secondary-button" disabled={isRecyclingFile} onClick={() => setFilePendingRecycle(null)} type="button">Cancel</button><button className="danger-button" disabled={isRecyclingFile} onClick={recycleFile} type="button">{isRecyclingFile ? 'Moving…' : 'Move Document to Recycle Bin'}</button></div></section></div>}
  </section>
}

export default FolderDocuments
