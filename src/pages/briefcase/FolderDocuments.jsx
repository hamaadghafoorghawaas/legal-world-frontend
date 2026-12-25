import { ArrowLeft, Check, ChevronDown, ChevronRight, Download, FileText, FolderOpen, History, MoveRight, Share2, Trash2, Upload, UploadCloud, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ActionMenu, Badge, EmptyState } from '../../components/UI'
import { deleteBriefcaseFile, downloadBriefcaseFile, fetchBriefcaseFileActivity, fetchBriefcaseFileVersions, fetchBriefcaseFiles, fetchBriefcaseFolder, fetchBriefcaseFolderActivity, fetchBriefcaseFolders, moveBriefcaseFile, openBriefcaseFile, recordBriefcaseFolderActivity, updateBriefcaseFile, updateBriefcaseFolder, uploadBriefcaseFileVersion, uploadBriefcaseFiles } from '../../services/briefcaseService'
import { formatDate, formatDateTime } from '../../utils/datePreferences'
import { useUploadPolicy } from '../../utils/uploadPolicy'
import DocumentViewer from './DocumentViewer'
import { folderContext } from '../../utils/folderLabels'
import { showSuccessToast } from '../../utils/appToast'
import { documentTypeOptions, parseTags } from '../../utils/documentTypes'
import AccessCodeField from '../../components/AccessCodeField'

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

const fileExtension = (name) => {
  const value = String(name || '').trim()
  const dot = value.lastIndexOf('.')
  return dot > 0 ? value.slice(dot).toLowerCase() : ''
}

// The stored values ("Pending", "Not requested") read as unexplained jargon;
// these say what each means for Ask Lex AI.
const DOCUMENT_AI_STATUS = {
  Completed: ['AI ready', 'Ask Lex AI can search and summarise this document.'],
  Pending: ['Processing', 'Ask Lex AI is still reading this document.'],
  Failed: ['Could not be read', 'Ask Lex AI could not read this document. Upload a new version to try again.'],
  'Not requested': ['AI off', 'AI processing was not selected when this document was uploaded.'],
}
function documentAiStatus(file) {
  const [label, help] = DOCUMENT_AI_STATUS[file?.ai_processing_status] || DOCUMENT_AI_STATUS['Not requested']
  return { label, help }
}

function FolderDocuments() {
  const { folderId } = useParams()
  const navigate = useNavigate()
  const inputRef = useRef(null)
  const uploadPolicy = useUploadPolicy()
  const uploadControllers = useRef(new Map())
  const downloadControllers = useRef(new Map())
  const [folder, setFolder] = useState(null)
  const [files, setFiles] = useState([])
  const [searchValue, setSearchValue] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [tagFilter, setTagFilter] = useState('')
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
  const [accessCodeError, setAccessCodeError] = useState('')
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
  const [renameError, setRenameError] = useState('')
  // Document whose client link is about to be revoked (asks first).
  const [revokeTarget, setRevokeTarget] = useState(null)
  const [revoking, setRevoking] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [shareDialogOpen, setShareDialogOpen] = useState(false)
  // The name the lawyer gives for whoever receives the link; stored on the share.
  const [shareRecipient, setShareRecipient] = useState('')
  // { file, version?, versionLabel? } shown in the in-app viewer.
  const [viewer, setViewer] = useState(null)
  const [shareExpiryDays, setShareExpiryDays] = useState('7')
  const [shareLink, setShareLink] = useState('')
  const [folderRequireAccessCode, setFolderRequireAccessCode] = useState(false)
  const [folderAccessCode, setFolderAccessCode] = useState('')
  const [folderAccessCodeError, setFolderAccessCodeError] = useState('')
  const [filePendingRecycle, setFilePendingRecycle] = useState(null)
  const [isRecyclingFile, setIsRecyclingFile] = useState(false)
  const [folderActivity, setFolderActivity] = useState([])
  const [detailActivity, setDetailActivity] = useState(null) // null while loading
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

  const uploadOne = async (row) => {
    const payload = new FormData()
    payload.append('folder', folderId)
    payload.append('files', row.file)
    const controller = new AbortController()
    uploadControllers.current.set(row.id, controller)
    const uploadOptions = {
      signal: controller.signal,
      requestId: row.id,
      onProgress: (progress) => setUploadProgress((current) => current.map((item) => item.id === row.id ? { ...item, progress } : item)),
    }
    try {
      await uploadBriefcaseFiles(payload, uploadOptions)
    } catch (uploadError) {
      if (uploadError.status !== 409) throw uploadError
      const newVersion = window.confirm('A file with this name exists. Upload it as a new version? Select Cancel to keep both instead.')
      payload.set('on_duplicate', newVersion ? 'new_version' : 'keep_both')
      await uploadBriefcaseFiles(payload, uploadOptions)
    } finally {
      uploadControllers.current.delete(row.id)
    }
    setUploadProgress((current) => current.map((item) => item.id === row.id ? { ...item, progress: 100, status: 'success', error: '' } : item))
    return true
  }

  const upload = async (selectedFiles) => {
    const documents = Array.from(selectedFiles || [])
    if (!documents.length) return
    setIsUploading(true)
    setError('')
    setUploadNotice('')
    const uploadRows = documents.map((file, index) => ({ id: `${file.name}-${file.size}-${file.lastModified}-${index}`, name: file.name, file, progress: 0, status: 'uploading', error: '' }))
    // Keep previous failed rows visible: they are actionable until the lawyer
    // removes them, rather than disappearing behind a new upload attempt.
    setUploadProgress((current) => [...current, ...uploadRows])
    let uploadedCount = 0
    try {
      for (const row of uploadRows) {
        try {
          await uploadOne(row)
          uploadedCount += 1
        } catch (uploadError) {
          // A cancelled row is immediately removed by cancelUpload. Every
          // other failure remains in place with its Retry and Remove actions.
          if (uploadError.name !== 'AbortError') {
            setUploadProgress((current) => current.map((item) => item.id === row.id
              ? { ...item, progress: 0, status: 'error', error: uploadError.message || 'Upload failed.' }
              : item))
          }
        }
      }
      if (uploadedCount) {
        await loadFolder(false)
        setUploadNotice(`${uploadedCount} document${uploadedCount === 1 ? '' : 's'} uploaded successfully.`)
      }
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
    setIsUploading(true)
    uploadOne(row)
      .then(() => loadFolder(false))
      .then(() => setUploadNotice(`“${row.name}” uploaded successfully.`))
      .catch((error) => {
        if (error.name !== 'AbortError') setUploadProgress((current) => current.map((item) => item.id === rowId ? { ...item, progress: 0, status: 'error', error: error.message || 'Upload failed.' } : item))
      })
      .finally(() => setIsUploading(false))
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
    if (!shareRecipient.trim()) { setError('Enter the name of the client you are sharing with.'); return }
    if (folderRequireAccessCode && !folderAccessCode.trim()) { setFolderAccessCodeError('Enter an access code.'); return }
    try {
      const expires = new Date()
      expires.setDate(expires.getDate() + Number(shareExpiryDays))
      const updated = await updateBriefcaseFolder(folderId, { share_with_client_portal: true, require_code: folderRequireAccessCode, share_expires_at: expires.toISOString(), share_recipient_name: shareRecipient.trim(), share_access_code: folderRequireAccessCode ? folderAccessCode : '' })
      setFolder(updated)
      setShareLink(updated.share_url || '')
      showSuccessToast(`Client link created for “${updated.name}”.`)
    } catch (err) { setError(err.message || 'Unable to generate the client link.') }
  }

  // Re-read the audit trail after any change, for the folder and an open document.
  const refreshActivity = (fileId = detailFile?.id) => {
    fetchBriefcaseFolderActivity(folderId).then((items) => setFolderActivity(Array.isArray(items) ? items : items.results || [])).catch(() => {})
    if (fileId) fetchBriefcaseFileActivity(fileId).then((items) => setDetailActivity(Array.isArray(items) ? items : items.results || [])).catch(() => {})
  }
  const applyUpdatedFile = (updated) => {
    refreshActivity(detailFile?.id === updated.id ? updated.id : undefined)
    setFiles((items) => items.map((item) => item.id === updated.id ? updated : item))
    setDetailFile((current) => current?.id === updated.id ? updated : current)
    setDocumentShareFile((current) => current?.id === updated.id ? updated : current)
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
      if (action === 'Share with Client') { setShareRecipient(file.share_recipient_name || folder?.client_name || ''); setDocumentShareFile(file); setDocumentShareLink(''); setCopiedShareLink(''); setAccessCode(''); setAccessCodeError(''); setRequireAccessCode(false) }
      if (action === 'Stop Sharing') setRevokeTarget(file)
      if (action === 'Download') await downloadFile(file)
      if (action === 'View Details & Activity') {
        setDetailFile(file)
        setDetailTab('details')
        setDetailActivity(null)
        fetchBriefcaseFileActivity(file.id).then((items) => setDetailActivity(Array.isArray(items) ? items : items.results || [])).catch(() => setDetailActivity([]))
        setDetailVersions(await fetchBriefcaseFileVersions(file.id))
      }
      if (action === 'Version History') {
        const history = await fetchBriefcaseFileVersions(file.id)
        setVersions(history)
        setVersionFile(null)
        setVersionDialogFile(file)
      }
      if (action === 'Edit') { setRenameFile(file); setRenameValue(file.original_name); setRenameError('') }
      if (action === 'Move') { await openMoveDialog([file.id]) }
      if (action === 'Move to Recycle Bin') setFilePendingRecycle(file)
    } catch (err) { setError(err.message || 'Unable to complete document action.') }
  }

  const openFile = (file) => {
    setViewer({ file })
    recordBriefcaseFolderActivity(folderId, { event: 'document_preview_opened', file_id: file.id })
      .then(() => fetchBriefcaseFolderActivity(folderId))
      .then((items) => setFolderActivity(Array.isArray(items) ? items : items.results || []))
      .catch(() => {})
  }

  const openVersion = (version) => {
    const position = versions.findIndex((item) => item.id === version.id)
    setViewer({ file: versionDialogFile, version, versionLabel: position >= 0 ? `Version ${versions.length - position}` : 'Earlier version' })
  }
  const closeViewer = useCallback(() => setViewer(null), [])
  // The secondary action: the previous behaviour, a new tab via a short-lived link.
  const openViewerInNewTab = async () => {
    if (!viewer) return
    try {
      await openBriefcaseFile(viewer.file, viewer.version ? { versionId: viewer.version.id, name: viewer.version.original_name } : {})
    } catch (err) { setError(err.message || 'Unable to open this document.') }
  }

  const shareDocument = async () => {
    if (documentShareFile && !shareRecipient.trim()) { setError('Enter the name of the client you are sharing with.'); return }
    if (!documentShareFile) return
    if (requireAccessCode && !accessCode.trim()) { setAccessCodeError('Enter an access code.'); return }
    try {
      const expires = new Date()
      expires.setDate(expires.getDate() + Number(documentShareDays))
      const updated = await updateBriefcaseFile(documentShareFile.id, { share_with_client_portal: true, require_code: requireAccessCode, share_expires_at: expires.toISOString(), share_recipient_name: shareRecipient.trim(), share_access_code: requireAccessCode ? accessCode : '' })
      setDocumentShareLink(updated.share_url || '')
      applyUpdatedFile(updated)
      showSuccessToast(`Client link created for “${updated.original_name}”.`)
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
      applyUpdatedFile(updated)
      showSuccessToast(`New version of “${updated.original_name}” uploaded.`)
      setVersions(await fetchBriefcaseFileVersions(updated.id))
      setVersionFile(null)
      setVersionDialogFile(updated)
    } catch (err) { setError(err.message || 'Unable to upload this version.') } finally { setVersionUploading(false) }
  }
  const revokeDocumentShare = () => { if (detailFile) setRevokeTarget(detailFile) }
  const confirmRevokeShare = async () => {
    if (!revokeTarget) return
    setRevoking(true)
    try {
      const updated = await updateBriefcaseFile(revokeTarget.id, { share_with_client_portal: false, share_access_code: '' })
      applyUpdatedFile(updated)
      setRevokeTarget(null)
      showSuccessToast(`Stopped sharing “${updated.original_name}”. The old link no longer works.`)
    } catch (err) { setError(err.message || 'Unable to revoke access.'); setRevokeTarget(null) } finally { setRevoking(false) }
  }
  const closeRename = () => { setRenameFile(null); setRenameError('') }
  const saveRename = async (event) => {
    event.preventDefault()
    if (!renameFile) return
    const name = renameValue.trim()
    // Same rules as the server, checked here so the message shows in the dialog at once.
    if (!name) { setRenameError('Enter a name.'); return }
    const originalExtension = fileExtension(renameFile.original_name)
    if (originalExtension && fileExtension(name) !== originalExtension) {
      setRenameError(`Keep the original ${originalExtension} extension when renaming this document.`)
      return
    }
    setRenaming(true)
    setRenameError('')
    try {
      const updated = await updateBriefcaseFile(renameFile.id, { original_name: name })
      applyUpdatedFile(updated)
      closeRename()
      showSuccessToast(`Renamed to “${updated.original_name}”.`)
    } catch (err) {
      // Field errors from the API ({"original_name": ["…"]}) stay in the dialog, under the field.
      const fieldError = err.data?.original_name
      setRenameError((Array.isArray(fieldError) ? fieldError[0] : fieldError) || err.message || 'Unable to rename this document.')
    } finally { setRenaming(false) }
  }

  const typeOptions = documentTypeOptions(files)
  const tagOptions = [...new Set(files.flatMap((file) => parseTags(file.tags)))].sort((a, b) => a.localeCompare(b))
  const visibleFiles = files.filter((file) => {
    const query = searchValue.trim().toLowerCase()
    if (typeFilter && (file.document_type || '') !== typeFilter) return false
    if (tagFilter && !parseTags(file.tags).some((tag) => tag.toLowerCase() === tagFilter.toLowerCase())) return false
    return !query || `${file.original_name} ${fileKind(file.original_name)} ${file.document_type || ''} ${file.tags || ''}`.toLowerCase().includes(query)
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
      <button className={moveTarget === String(item.id) ? 'folder-move-option is-selected' : 'folder-move-option'} onClick={() => setMoveTarget(String(item.id))} type="button">{item.name}{folderContext(item) && <small className="briefcase-folder-context">{folderContext(item)}</small>}</button>
    </div>,
    ...(expandedMoveFolderIds.has(item.id) ? renderMoveFolders(item.id, depth + 1) : []),
  ])
  const moveSelected = async () => {
    if (!moveTarget || !selectedIds.length) return
    setBulkWorking(true)
    try {
      const count = selectedIds.length
      const destination = folderOptions.find((item) => String(item.id) === String(moveTarget))
      await Promise.all(selectedIds.map((id) => moveBriefcaseFile(id, { folder: Number(moveTarget) })))
      setMoveDialogOpen(false)
      setSelectedIds([])
      await loadFolder(false)
      showSuccessToast(`Moved ${count === 1 ? '1 document' : `${count} documents`} to “${destination?.name || 'the selected folder'}”.`)
    } catch (err) { setError(err.message || 'Unable to move selected documents.') } finally { setBulkWorking(false) }
  }
  const recycleSelected = async () => {
    if (!selectedIds.length || !window.confirm(`Move ${selectedIds.length} selected document(s) to Recycle Bin?`)) return
    setBulkWorking(true)
    try {
      const count = selectedIds.length
      await Promise.all(selectedIds.map((id) => deleteBriefcaseFile(id)))
      setSelectedIds([])
      await loadFolder(false)
      showSuccessToast(`Moved ${count === 1 ? '1 document' : `${count} documents`} to Recycle Bin.`)
    } catch (err) { setError(err.message || 'Unable to move selected documents to Recycle Bin.') } finally { setBulkWorking(false) }
  }
  const recycleFile = async () => {
    if (!filePendingRecycle) return
    setIsRecyclingFile(true)
    try {
      const name = filePendingRecycle.original_name
      await deleteBriefcaseFile(filePendingRecycle.id)
      setFilePendingRecycle(null)
      await loadFolder(false)
      showSuccessToast(`Moved “${name}” to Recycle Bin.`)
    } catch (err) { setError(err.message || 'Unable to move document to Recycle Bin.') } finally { setIsRecyclingFile(false) }
  }

  return <section className="folder-workspace" aria-label="Folder documents workspace">
    <nav className="folder-workspace-back" aria-label="Folder path"><Link to="/documents"><ArrowLeft size={15} />My Briefcase</Link>{folder?.path?.map((part, index) => <span key={part.id}> / {index === folder.path.length - 1 ? part.name : <Link to={`/documents/${part.id}`}>{part.name}</Link>}</span>)}</nav>
    <header className="folder-workspace-header"><div><span className="folder-workspace-eyebrow">MY BRIEFCASE / FOLDERS</span><h1><FolderOpen size={36} />{folder?.name || 'Folder'}</h1><p>My Briefcase</p></div><div className="folder-workspace-actions"><Link className="secondary-button local-action-flow" to={`/documents/create-folder?parent=${folderId}`}><FolderOpen size={16} />New Subfolder</Link><Link className="secondary-button local-action-flow" to={`/documents/create-folder?edit=${folderId}`}>Edit Folder</Link><button className="secondary-button local-action-flow" disabled={!folder} onClick={() => { setShareLink(''); setCopiedShareLink(''); setFolderRequireAccessCode(false); setFolderAccessCode(''); setFolderAccessCodeError(''); setShareRecipient(folder?.share_recipient_name || folder?.client_name || ''); setShareDialogOpen(true) }} type="button"><Share2 size={16} />Share with Client</button><button className="primary-button local-action-flow" onClick={() => inputRef.current?.click()} type="button"><UploadCloud size={17} />Upload File</button></div></header>
    {folder && <div className="folder-workspace-meta"><span>Type: <b>{folder.folder_type || 'General'}</b></span><span>Client: <b>{folder.client_name || 'Not linked'}</b></span><span>Case: <b>{folder.linked_case || 'Not linked'}</b></span><Badge tone={folder.share_with_client_portal ? 'success' : 'neutral'}>{folder.share_with_client_portal ? (folder.share_recipient_name ? `Shared with ${folder.share_recipient_name}` : 'Shared') : 'Private'}</Badge></div>}
    <section className="folder-documents-panel"><div><h2>Documents <small>{folder?.file_count || 0}</small></h2><p>Files saved in this folder.</p></div><input accept={uploadPolicy.accept} hidden multiple onChange={(event) => upload(event.target.files)} ref={inputRef} type="file" /><div className={`folder-upload-zone ${isUploading ? 'is-uploading' : ''}`} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); upload(event.dataTransfer.files) }} role="button" tabIndex="0"><div><strong><UploadCloud size={16} />{isUploading ? 'Uploading documents…' : 'Add documents to this folder'}</strong><span>Drag files here or choose them from your computer · {uploadPolicy.help_text}</span></div><button className="primary-button local-action-flow" disabled={isUploading} onClick={() => inputRef.current?.click()} type="button"><Upload size={16} />Upload</button></div>{uploadProgress.length > 0 && <div aria-live="polite" className="briefcase-upload-progress-list folder-upload-progress-list">{uploadProgress.map((item) => <div className={`briefcase-upload-progress is-${item.status}`} key={item.id}><div><strong>{item.name}</strong><span>{item.status === 'success' ? 'Uploaded' : item.status === 'error' ? `Failed: ${item.error}` : `Uploading… ${item.progress}%`}</span></div><div aria-label={`${item.name}: ${item.status === 'error' ? 'upload failed' : item.status === 'success' ? 'uploaded' : `${item.progress}% uploaded`}`} aria-valuemax="100" aria-valuemin="0" aria-valuenow={item.status === 'error' ? 0 : item.progress} className="briefcase-upload-progress-bar" role="progressbar"><span style={{ width: `${item.status === 'error' ? 0 : item.progress}%` }} /></div><div className="folder-upload-row-actions">{item.status === 'uploading' && <button className="secondary-button" onClick={() => cancelUpload(item.id)} type="button">Cancel</button>}{item.status === 'error' && <><button className="secondary-button" onClick={() => retryUpload(item.id)} type="button">Retry</button><button className="secondary-button" onClick={() => setUploadProgress((current) => current.filter((row) => row.id !== item.id))} type="button">Remove</button></>}</div></div>)}</div>}{uploadNotice && <p className="briefcase-upload-notice" role="status">{uploadNotice}</p>}<div className="folder-document-filters"><label className="folder-document-search"><FileText size={15} /><input onChange={(event) => setSearchValue(event.target.value)} placeholder="Search documents, types, tags..." value={searchValue} /></label><select aria-label="Filter by type" onChange={(event) => setTypeFilter(event.target.value)} value={typeFilter}><option value="">All types</option>{typeOptions.map((type) => <option key={type}>{type}</option>)}</select><select aria-label="Filter by tag" disabled={!tagOptions.length} onChange={(event) => setTagFilter(event.target.value)} value={tagFilter}><option value="">{tagOptions.length ? 'All tags' : 'No tags yet'}</option>{tagOptions.map((tag) => <option key={tag}>{tag}</option>)}</select></div>{selectedIds.length > 0 && <div className="folder-selection-bar"><strong><Check size={18} />{selectedIds.length} documents selected</strong><span><button className="secondary-button local-action-flow" disabled={bulkWorking} onClick={openMoveDialog} type="button"><MoveRight size={16} />Move to Folder</button><button className="danger-button local-action-flow" disabled={bulkWorking} onClick={recycleSelected} type="button"><Trash2 size={16} />Move to Recycle Bin</button><button className="secondary-button" onClick={() => setSelectedIds([])} type="button">Clear Selection</button></span></div>}{error && <p className="form-error">{error}</p>}{isLoading ? <EmptyState icon={FolderOpen} title="Loading documents" description="Fetching the contents of this folder." /> : !visibleFiles.length ? <EmptyState icon={FileText} title={searchValue ? 'No matching documents' : 'No documents yet'} description={searchValue ? 'Try another search term.' : 'Upload files directly into this folder.'} /> : <div className="folder-document-table"><div className="folder-document-row folder-document-head"><span className="folder-row-checkbox"><input aria-label="Select all documents" checked={visibleFiles.length > 0 && selectedFiles.length === visibleFiles.length} onChange={toggleAll} type="checkbox" /></span><span>Document</span><span>Type</span><span>Size</span><span>Sharing</span><span>Updated</span><span>Action</span></div>{visibleFiles.map((file) => <div className={`folder-document-row ${selectedIds.includes(file.id) ? 'is-selected' : ''}`} key={file.id}><span className="folder-row-checkbox"><input aria-label={`Select ${file.original_name}`} checked={selectedIds.includes(file.id)} onChange={() => toggleFile(file.id)} type="checkbox" /></span><strong><FileText size={18} /><button aria-label={`Open ${file.original_name}`} className="document-file-name document-file-name-button" onClick={() => openFile(file)} title={file.original_name} type="button">{file.original_name}</button>{file.version_count > 0 && <small className="document-version-badge">V{Number(file.version_count) + 1}</small>}{parseTags(file.tags).length > 0 && <span className="document-tag-chips">{parseTags(file.tags).map((tag) => <button className={tagFilter.toLowerCase() === tag.toLowerCase() ? 'document-tag-chip is-active' : 'document-tag-chip'} key={tag} onClick={() => setTagFilter(tagFilter.toLowerCase() === tag.toLowerCase() ? '' : tag)} title={`Show documents tagged ${tag}`} type="button">{tag}</button>)}</span>}</strong><span className="document-type-cell" data-label="Type"><strong>{file.document_type || 'General'}</strong><small>{fileKind(file.original_name)}</small></span><span data-label="Size">{file.size_label}</span><span className="folder-document-sharing" data-label="Sharing"><Badge tone={file.share_with_client_portal ? 'success' : 'neutral'}>{file.share_with_client_portal ? 'Shared' : 'Private'}</Badge></span><span data-label="Updated">{formatDate(file.updated_at)}</span><ActionMenu itemRoutes={{ Move: `/documents/${folderId}` }} items={['Open', 'Analyze with Ask Lex AI', file.share_with_client_portal ? 'Stop Sharing' : 'Share with Client', 'Download', 'View Details & Activity', 'Version History', 'Edit', 'Move', 'Move to Recycle Bin']} onAction={(action) => handleFileAction(action, file)} /></div>)}</div>}</section>
    {Object.entries(downloadProgress).some(([, item]) => item.status === 'downloading') && <div className="folder-download-progress" aria-live="polite">{Object.entries(downloadProgress).filter(([, item]) => item.status === 'downloading').map(([key, item]) => <div key={key}><span>Downloading… {item.progress}%</span><progress max="100" value={item.progress} /><button className="secondary-button" onClick={() => downloadControllers.current.get(key)?.abort()} type="button">Cancel</button></div>)}</div>}
    <section className={`folder-activity-panel${activityExpanded ? ' is-expanded' : ''}`} aria-label="Folder activity">
      <button aria-controls="folder-activity-content" aria-expanded={activityExpanded} className="folder-activity-header" onClick={() => setActivityExpanded((current) => !current)} type="button">
        <span><strong>Folder Activity</strong><small>Recent activity for this folder and its documents.</small></span>
        <ChevronDown aria-hidden="true" size={21} />
      </button>
      {activityExpanded && <div id="folder-activity-content">{activityLoading ? <p className="folder-activity-empty">Loading activity…</p> : folderActivity.length ? <div className="folder-activity-list">{folderActivity.map((item) => <article className="folder-activity-item" key={item.id}><div className="folder-activity-field folder-activity-field--title"><span>Activity</span><strong>{item.title}</strong>{item.detail && <small className="folder-activity-detail">{item.detail}</small>}</div><div className="folder-activity-field"><span>Performed by</span><strong>{item.actor_name || 'System'}</strong></div><div className="folder-activity-field"><span>Date &amp; time</span><time dateTime={item.created_at}>{formatDateTime(item.created_at)}</time></div></article>)}</div> : <p className="folder-activity-empty">No activity has been recorded for this folder yet.</p>}</div>}
    </section>
    {moveDialogOpen && <div className="action-modal-backdrop" role="presentation"><section aria-label="Move selected documents" aria-modal="true" className="action-modal" role="dialog"><div className="action-modal-heading"><span className="action-modal-icon"><MoveRight size={21} /></span><div><strong>Move to Folder</strong><p>Select where to move the {selectedIds.length} selected documents.</p></div></div><div aria-label="Destination folder tree" className="folder-move-tree"><p className="folder-move-tree-placeholder">Select destination folder</p>{renderMoveFolders()}</div><div className="action-modal-actions"><button className="secondary-button" disabled={bulkWorking} onClick={() => setMoveDialogOpen(false)} type="button">Cancel</button><button className="primary-button" disabled={!moveTarget || bulkWorking} onClick={moveSelected} type="button">{bulkWorking ? 'Moving…' : 'Move Documents'}</button></div></section></div>}
    {copyToast && <div className="action-toast" role="status"><Check size={16} />{copyToast}</div>}
    {shareDialogOpen && <div className="action-modal-backdrop" role="presentation"><section aria-label="Share folder with client" aria-modal="true" className="action-modal document-share-modal" role="dialog"><div className="action-modal-heading"><span className="action-modal-icon"><Share2 size={21} /></span><div><strong>Share Folder with Client</strong><p>Choose who may view this folder and for how long.</p></div></div>{shareLink ? <div className="folder-share-link"><strong>Client preview link created</strong><p className="share-delivery-note">Copy this link and send it to {folder?.share_recipient_name || 'your client'}. LegalWorld does not send it for you.</p><input readOnly value={shareLink} /><button className="secondary-button" onClick={() => copyShareLink(shareLink, 'folder')} type="button">{copiedShareLink === 'folder' ? <><Check size={16} />Copied!</> : 'Copy Link'}</button></div> : <><div className="folder-share-summary"><strong><FolderOpen size={22} />{folder?.name}</strong><span>{folder?.client_name || 'No linked client'} · {folder?.file_count || 0} document(s)</span></div><label className="folder-share-expiry"><span>Shared with (client name) *</span><input maxLength="120" onChange={(event) => setShareRecipient(event.target.value)} placeholder="Name of the person you will send the link to" value={shareRecipient} /></label><p className="share-delivery-note">LegalWorld does not send this link for you. After generating it, copy it and send it to your client yourself, for example by email or WhatsApp.</p><label className="folder-share-expiry"><span>Link expires after</span><select onChange={(event) => setShareExpiryDays(event.target.value)} value={shareExpiryDays}><option value="7">7 days</option><option value="30">30 days</option><option value="90">90 days</option></select></label><label className="document-code-toggle"><input checked={folderRequireAccessCode} onChange={(event) => setFolderRequireAccessCode(event.target.checked)} type="checkbox" />Require access code</label>{folderRequireAccessCode && <AccessCodeField error={folderAccessCodeError} onChange={(value) => { setFolderAccessCode(value); setFolderAccessCodeError('') }} value={folderAccessCode} />}</>}<div className="action-modal-actions"><button className="secondary-button" onClick={() => setShareDialogOpen(false)} type="button">{shareLink ? 'Close' : 'Cancel'}</button>{!shareLink && <button className="primary-button local-action-flow" onClick={shareFolder} type="button">Generate Preview Link </button>}</div></section></div>}
    {documentShareFile && <div className="action-modal-backdrop" role="presentation"><section aria-label="Share document with client" aria-modal="true" className="action-modal document-share-modal" role="dialog"><div className="action-modal-heading"><span className="action-modal-icon"><Share2 size={21} /></span><div><strong>Share Document with Client</strong><p>Choose who may view this document and for how long.</p></div></div>{documentShareLink ? <div className="folder-share-link"><strong>Client preview link created</strong><p className="share-delivery-note">Copy this link and send it to {documentShareFile.share_recipient_name || 'your client'}. LegalWorld does not send it for you.</p><input readOnly value={documentShareLink} /><button className="secondary-button" onClick={() => copyShareLink(documentShareLink, 'document')} type="button">{copiedShareLink === 'document' ? <><Check size={16} />Copied!</> : 'Copy Link'}</button></div> : <><div className="folder-share-summary"><strong><FileText size={22} />{documentShareFile.original_name}</strong><span>{folder?.client_name || 'No linked client'} · {documentShareFile.size_label}</span></div><label className="folder-share-expiry"><span>Shared with (client name) *</span><input maxLength="120" onChange={(event) => setShareRecipient(event.target.value)} placeholder="Name of the person you will send the link to" value={shareRecipient} /></label><p className="share-delivery-note">LegalWorld does not send this link for you. After generating it, copy it and send it to your client yourself, for example by email or WhatsApp.</p><label className="folder-share-expiry"><span>Link expires after</span><select onChange={(event) => setDocumentShareDays(event.target.value)} value={documentShareDays}><option value="7">7 days</option><option value="30">30 days</option><option value="90">90 days</option></select></label><label className="document-code-toggle"><input checked={requireAccessCode} onChange={(event) => setRequireAccessCode(event.target.checked)} type="checkbox" />Require access code</label>{requireAccessCode && <AccessCodeField error={accessCodeError} onChange={(value) => { setAccessCode(value); setAccessCodeError('') }} value={accessCode} />}</>}<div className="action-modal-actions"><button className="secondary-button" onClick={() => setDocumentShareFile(null)} type="button">{documentShareLink ? 'Close' : 'Cancel'}</button>{!documentShareLink && <button className="primary-button local-action-flow" onClick={shareDocument} type="button">Generate Preview Link</button>}</div></section></div>}
    {detailFile && <div className="action-modal-backdrop" role="presentation"><section aria-label="Document Details" aria-modal="true" className="action-modal document-details-modal" role="dialog"><h2>Document Details</h2><div className="document-detail-summary"><strong title={detailFile.original_name}>{detailFile.original_name}</strong><span>{fileKind(detailFile.original_name)} · {detailFile.size_label}</span></div><nav className="document-detail-tabs">{['details', 'versions', 'activity', 'sharing'].map((tab) => <button className={detailTab === tab ? 'is-active' : ''} key={tab} onClick={() => setDetailTab(tab)} type="button">{tab}</button>)}</nav>{detailTab === 'details' && <div className="document-detail-grid"><div><span>Folder</span><strong>{folder?.name || 'My Briefcase'}</strong></div><div><span>Uploaded by</span><strong>{detailFile.uploaded_by_name || 'Unknown'}</strong></div><div><span>Uploaded on</span><strong>{formatDateTime(detailFile.created_at)}</strong></div><div><span>Last updated</span><strong>{formatDateTime(detailFile.updated_at)}</strong></div><div><span>Document type</span><strong>{detailFile.document_type || 'General'}</strong></div><div><span>Format</span><strong>{fileKind(detailFile.original_name)}</strong></div><div><span>Tags</span><strong>{parseTags(detailFile.tags).length ? <span className="document-tag-chips">{parseTags(detailFile.tags).map((tag) => <span className="document-tag-chip" key={tag}>{tag}</span>)}</span> : 'None'}</strong></div><div><span>Client</span><strong>{folder?.client_name || 'Not linked'}</strong></div><div><span>Size</span><strong>{detailFile.size_label}</strong></div><div><span>Linked Case</span><strong>{folder?.linked_case || 'Not linked'}</strong></div><div><span>AI Status</span><strong title={documentAiStatus(detailFile).help}>{documentAiStatus(detailFile).label}</strong></div></div>}{detailTab === 'versions' && <div className="document-detail-panel">{[...detailVersions].reverse().map((version, index) => <p key={version.id}>Version {index + 1} — {formatDate(version.created_at)}</p>)}<p>Version {detailVersions.length + 1} — {formatDate(detailFile.updated_at)} <b>Current</b></p><button className="secondary-button" onClick={() => { setDetailFile(null); setVersionDialogFile(detailFile); setVersions(detailVersions) }} type="button">Manage Versions</button></div>}{detailTab === 'activity' && <div className="document-detail-panel document-activity-list">{detailActivity === null ? <p>Loading activity…</p> : detailActivity.length ? detailActivity.map((item) => <p key={item.id}><strong>{item.title}</strong>{item.detail && <><br /><span>{item.detail}</span></>}<br /><small>{item.actor_name || 'System'} · {formatDateTime(item.created_at)}</small></p>) : <p>No activity recorded for this document yet.</p>}</div>}{detailTab === 'sharing' && <div className="document-detail-panel">{detailFile.share_with_client_portal ? <><p><span className="share-recipient-label">{detailFile.shared_via_folder ? 'Shared through the folder link' : 'Shared on its own link'}</span><br /><strong>{detailFile.share_recipient_name || folder?.client_name || 'Client'} <b>Active</b></strong><br />Expires {detailFile.share_expires_at ? formatDateTime(detailFile.share_expires_at) : 'Never'}</p>{detailFile.share_url && <div className="document-share-link-row"><input aria-label="Client link" onFocus={(event) => event.target.select()} readOnly value={detailFile.share_url} /><button className="secondary-button" onClick={() => copyShareLink(detailFile.share_url, 'details')} type="button">{copiedShareLink === 'details' ? 'Copied' : 'Copy Link'}</button></div>}<button className="danger-button" onClick={revokeDocumentShare} type="button">Revoke Access</button></> : <p>This document is private. Use Share with Client from the document menu to create access.</p>}</div>}<div className="action-modal-actions"><button className="secondary-button" onClick={() => setDetailFile(null)} type="button">Cancel</button><button className="primary-button" onClick={() => setDetailFile(null)} type="button">Done</button></div></section></div>}
    {versionDialogFile && <div className="action-modal-backdrop" role="presentation"><section aria-label="Document version history" aria-modal="true" className="action-modal document-version-modal" role="dialog"><div className="action-modal-heading"><span className="action-modal-icon"><History size={21} /></span><div><strong>Document Version History</strong><p>Every revision is retained. Select a filename to open that exact version.</p></div></div><p className="folder-type-help">The main document list always shows the latest uploaded filename and extension.</p><div className="document-version-table"><div><span>Version & file</span><span>Uploaded</span><span>Size</span><span>Open</span></div><div><strong><span>v{versions.length + 1} <small>Current</small></span><button className="document-version-name" onClick={() => openFile(versionDialogFile)} title={versionDialogFile.original_name} type="button">{versionDialogFile.original_name}</button></strong><span>{formatDate(versionDialogFile.updated_at)}</span><span>{versionDialogFile.size_label}</span><button className="secondary-button document-version-open" onClick={() => openFile(versionDialogFile)} type="button">Open</button></div>{versions.map((version, index) => <div key={version.id}><strong><span>v{versions.length - index}</span><button className="document-version-name" onClick={() => openVersion(version)} title={version.original_name} type="button">{version.original_name}</button></strong><span>{formatDate(version.created_at)}</span><span>{version.size_label}</span><button className="secondary-button document-version-open" onClick={() => openVersion(version)} type="button">Open</button></div>)}</div><input accept={uploadPolicy.accept} className="document-version-input" onChange={(event) => setVersionFile(event.target.files?.[0] || null)} type="file" /><p className="folder-type-help">{uploadPolicy.help_text}</p><div className="action-modal-actions"><button className="secondary-button" onClick={() => setVersionDialogFile(null)} type="button">Cancel</button><button className="primary-button local-action-flow" disabled={!versionFile || versionUploading} onClick={uploadVersion} type="button">{versionUploading ? 'Uploading…' : 'Upload New Version'}</button></div></section></div>}
    {renameFile && <div className="action-modal-backdrop" role="presentation"><section aria-label="Rename document" aria-modal="true" className="action-modal document-rename-modal" role="dialog"><form onSubmit={saveRename}><div className="action-modal-heading"><span className="action-modal-icon"><FileText size={21} /></span><div><strong>Rename Document</strong><p>Update the name shown in your briefcase. The file and versions stay unchanged.</p></div></div><label className="document-rename-field"><span>Document name</span><input aria-describedby="document-rename-help" aria-invalid={Boolean(renameError)} autoFocus maxLength="255" onChange={(event) => { setRenameValue(event.target.value); setRenameError('') }} value={renameValue} /></label>{renameError ? <p className="form-error document-rename-error" id="document-rename-help" role="alert">{renameError}</p> : fileExtension(renameFile.original_name) && <p className="folder-type-help" id="document-rename-help">Keep the {fileExtension(renameFile.original_name)} ending.</p>}<div className="action-modal-actions"><button className="secondary-button" disabled={renaming} onClick={closeRename} type="button">Cancel</button><button className="primary-button local-action-flow" disabled={renaming} type="submit">{renaming ? 'Saving…' : 'Save Name'}</button></div></form></section></div>}
    {revokeTarget && <div className="action-modal-backdrop share-revoke-backdrop" role="presentation"><section aria-label="Stop sharing" aria-modal="true" className="action-modal recycle-confirm-modal" role="alertdialog"><h2>Stop sharing?</h2><p>Stop sharing <strong>{revokeTarget.original_name}</strong> with {folder?.client_name || 'the client'}?</p><p className="modal-note">The current link will stop working at once. You can share again later; that creates a new link.</p>{revokeTarget.shared_via_folder && folder?.share_with_client_portal && <p className="modal-note">This document is shared through the folder link, so it will also stop appearing on the shared folder page.</p>}<div className="modal-actions"><button className="secondary-button" disabled={revoking} onClick={() => setRevokeTarget(null)} type="button">Cancel</button><button className="danger-button" disabled={revoking} onClick={confirmRevokeShare} type="button">{revoking ? 'Stopping…' : 'Stop Sharing'}</button></div></section></div>}
    {filePendingRecycle && <div className="action-modal-backdrop" role="presentation"><section aria-modal="true" className="action-modal recycle-confirm-modal" role="dialog"><h2>Move Document to Recycle Bin</h2><p>Move <strong>{filePendingRecycle.original_name}</strong> to Recycle Bin?</p><p className="modal-note">The document will be recoverable for 30 days.</p><div className="modal-actions"><button className="secondary-button" disabled={isRecyclingFile} onClick={() => setFilePendingRecycle(null)} type="button">Cancel</button><button className="danger-button" disabled={isRecyclingFile} onClick={recycleFile} type="button">{isRecyclingFile ? 'Moving…' : 'Move Document to Recycle Bin'}</button></div></section></div>}
    {viewer && <DocumentViewer file={viewer.file} key={`${viewer.file.id}-${viewer.version?.id || 'current'}`} onClose={closeViewer} onOpenInNewTab={openViewerInNewTab} onShare={() => { const target = viewer.file; setViewer(null); handleFileAction('Share with Client', target) }} version={viewer.version} versionLabel={viewer.versionLabel} />}
  </section>
}

export default FolderDocuments
