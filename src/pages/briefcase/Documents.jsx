import { Bot, Check, CheckCheck, ChevronRight, Download, FileText, Folder, FolderOpen, Pin, Plus, Recycle, RotateCcw, Search, Share2, TrendingUp, UploadCloud } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import { ActionMenu, Badge, EmptyState, Toolbar, ViewToggle } from '../../components/UI'
import { isFirmWorkspace } from '../../data/workspaceAccess'
import useCaseOptions from '../../hooks/useCaseOptions'
import {
  deleteBriefcaseFolder,
  downloadBriefcaseFolder,
  fetchBriefcaseFiles,
  fetchBriefcaseFolders,
  fetchBriefcaseFolderTypes,
  fetchBriefcaseRecycleBin,
  fetchBriefcaseSummary,
  renameBriefcaseFolder,
  restoreBriefcaseRecycleItem,
  updateBriefcaseFolder,
} from '../../services/briefcaseService'
import { formatDate, formatDateTime } from '../../utils/datePreferences'
import { duplicateFolderWarning, folderContext } from '../../utils/folderLabels'
import { showSuccessToast } from '../../utils/appToast'
import AccessCodeField from '../../components/AccessCodeField'

const sharedFolderTypes = ['Evidence', 'Court Orders', 'Contracts', 'Client Documents', 'KYC', 'Templates', 'General']
// Sort labels → server sort keys (pinned folders always stay first).
const folderSorts = { 'Newest first': '-updated_at', 'Oldest first': 'updated_at', 'Name A–Z': 'name', 'Name Z–A': '-name', 'Largest first': '-size_bytes', 'Smallest first': 'size_bytes' }

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return
    } catch {
      // Some browsers deny Clipboard API access on non-secure local origins.
    }
  }

  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', '')
  textarea.style.cssText = 'position:fixed;opacity:0;pointer-events:none;'
  document.body.appendChild(textarea)
  textarea.select()
  const copied = document.execCommand('copy')
  textarea.remove()
  if (!copied) throw new Error('Unable to copy the folder link. Please copy it manually.')
}

const AI_STATUS_TONES = { 'AI ready': 'success', Processing: 'warning', 'Partly ready': 'warning', 'Needs attention': 'danger', 'AI off': 'neutral', Empty: 'neutral' }

// "Pending" alone never said what was pending: the server now sends what the
// folder's AI indexing state means, and the full sentence as a tooltip.
function FolderAiStatus({ folder }) {
  const label = folder.status_label || (folder.status === 'Indexed' ? 'AI ready' : 'Processing')
  return <span className="folder-ai-status" title={folder.status_help || ''}><Badge tone={AI_STATUS_TONES[label] || 'neutral'}>{label}</Badge></span>
}

function daysLeftLabel(value) {
  if (!value) return ''
  const days = Math.ceil((new Date(value).getTime() - Date.now()) / 86400000)
  if (days <= 0) return 'Due for removal'
  return days === 1 ? 'in 1 day' : `in ${days} days`
}

function Documents() {
  const navigate = useNavigate()
  const isLawFirmWorkspace = isFirmWorkspace()
  const [viewMode, setViewMode] = useState('list')
  const [folders, setFolders] = useState([])
  const [summary, setSummary] = useState(null)
  const [searchValue, setSearchValue] = useState('')
  const [filterValues, setFilterValues] = useState({})
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [customFolderTypes, setCustomFolderTypes] = useState([])
  const [folderPendingRecycle, setFolderPendingRecycle] = useState(null)
  const [isRecyclingFolder, setIsRecyclingFolder] = useState(false)
  const [recycleBinOpen, setRecycleBinOpen] = useState(false)
  const [recycleBin, setRecycleBin] = useState({ folders: [], files: [] })
  const [recycleTab, setRecycleTab] = useState('all')
  const [isRecycleLoading, setIsRecycleLoading] = useState(false)
  const [folderShareFolder, setFolderShareFolder] = useState(null)
  const [folderShareRecipient, setFolderShareRecipient] = useState('')
  const [recycleQuery, setRecycleQuery] = useState('')
  const [folderShareDays, setFolderShareDays] = useState('7')
  const [folderRequireAccessCode, setFolderRequireAccessCode] = useState(false)
  const [folderAccessCode, setFolderAccessCode] = useState('')
  const [folderAccessCodeError, setFolderAccessCodeError] = useState('')
  const [folderShareLink, setFolderShareLink] = useState('')
  const [folderLinkCopied, setFolderLinkCopied] = useState(false)
  const [copyToast, setCopyToast] = useState('')
  const [expandedFolderIds, setExpandedFolderIds] = useState(() => new Set())
  const [folderDownloadProgress, setFolderDownloadProgress] = useState(null)
  const folderDownloadController = useRef(null)
  const [renameFolder, setRenameFolder] = useState(null)
  const [renameValue, setRenameValue] = useState('')
  const [isRenamingFolder, setIsRenamingFolder] = useState(false)
  const [renameError, setRenameError] = useState('')
  const [renameDuplicate, setRenameDuplicate] = useState('')
  // Folder whose client link is about to be revoked (asks first).
  const [folderRevokeTarget, setFolderRevokeTarget] = useState(null)
  const [isRevokingFolder, setIsRevokingFolder] = useState(false)
  const renameInputRef = useRef(null)
  const { cases } = useCaseOptions()

  const caseOptions = useMemo(() => (
    cases
      .map((caseItem) => caseItem.name || caseItem.case_no)
      .filter(Boolean)
  ), [cases])

  const params = useMemo(() => ({
    search: searchValue,
    type: filterValues.Type,
    case: filterValues.Case,
    access: filterValues.Access,
    sort: folderSorts[filterValues.Sort] || undefined,
  }), [filterValues, searchValue])

  // While searching, documents that match (by name, case number, client…) are listed too.
  const [fileHits, setFileHits] = useState([])
  useEffect(() => {
    const query = searchValue.trim()
    if (!query) return undefined // hits are only shown while a search is typed
    let active = true
    const timer = window.setTimeout(() => {
      fetchBriefcaseFiles({ search: query })
        .then((data) => { if (active) setFileHits((Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : []).slice(0, 25)) })
        .catch(() => { if (active) setFileHits([]) })
    }, 300)
    return () => { active = false; window.clearTimeout(timer) }
  }, [searchValue])

  const stats = [
    ['Folders', summary?.folders ?? 0, 'Matter files', 'Live', 'blue', Folder],
    ['Documents', summary?.documents ?? 0, 'Saved files', 'Live', 'teal', FileText],
    ['Storage', summary?.storage_used_label ?? '0 B', 'Used', 'Live', 'purple', Download],
    ['AI Indexed', summary?.ai_indexed ?? 0, 'Ready', 'Live', 'orange', Bot],
  ]

  const loadBriefcase = async (showLoading = true) => {
    if (showLoading) setIsLoading(true)
    setError('')
    try {
      const [summaryData, folderData] = await Promise.all([
        fetchBriefcaseSummary(),
        fetchBriefcaseFolders(params),
      ])
      setSummary(summaryData)
      setFolders(Array.isArray(folderData?.results) ? folderData.results : Array.isArray(folderData) ? folderData : [])
    } catch (err) {
      setError(err.message || 'Unable to load briefcase.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    let mounted = true
    Promise.all([
      fetchBriefcaseSummary(),
      fetchBriefcaseFolders(params),
    ])
      .then(([summaryData, folderData]) => {
        if (!mounted) return
        setSummary(summaryData)
        setFolders(Array.isArray(folderData?.results) ? folderData.results : Array.isArray(folderData) ? folderData : [])
        setError('')
      })
      .catch((err) => {
        if (!mounted) return
        setError(err.message || 'Unable to load briefcase.')
      })
      .finally(() => {
        if (mounted) setIsLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [params])

  useEffect(() => {
    let mounted = true
    fetchBriefcaseFolderTypes()
      .then((types) => {
        if (mounted) setCustomFolderTypes(Array.isArray(types) ? types : types.results || [])
      })
      .catch(() => {
        // The folder list still works if custom type options cannot be loaded.
      })
    return () => { mounted = false }
  }, [])

  const handleFilterChange = (label, value) => {
    setIsLoading(true)
    setFilterValues((current) => ({ ...current, [label]: value }))
  }

  const handleSearchChange = (value) => {
    setIsLoading(true)
    setSearchValue(value)
  }

  const applyUpdatedFolder = (updated) => {
    if (!updated?.id) return
    setFolders((items) => items.map((item) => item.id === updated.id ? { ...item, ...updated } : item))
  }

  const handleFolderAction = async (folder, action) => {
    if (action === 'Open') {
      navigate(`/documents/${folder.id}`)
      return
    }

    try {
      if (action === 'Rename') {
        setRenameFolder(folder)
        setRenameValue(folder.name)
        setRenameError('')
        return
      }

      if (action === 'Download') {
        folderDownloadController.current = new AbortController()
        setFolderDownloadProgress({ name: folder.name, progress: 0 })
        await downloadBriefcaseFolder(folder.id, `${folder.name}.zip`, { signal: folderDownloadController.current.signal, onProgress: (progress) => setFolderDownloadProgress({ name: folder.name, progress }) })
        setFolderDownloadProgress(null)
        return
      }

      if (action === 'Share with Client') {
        setFolderShareFolder(folder)
        setFolderShareRecipient(folder.share_recipient_name || folder.client_name || '')
        setFolderShareDays('7')
        setFolderRequireAccessCode(false)
        setFolderAccessCode(''); setFolderAccessCodeError('')
        setFolderShareLink('')
        setFolderLinkCopied(false)
        return
      }

      if (action === 'Stop Sharing') {
        setFolderRevokeTarget(folder)
        return
      }

      if (action === 'Pin Folder' || action === 'Unpin Folder') {
        const updated = await updateBriefcaseFolder(folder.id, { is_pinned: action === 'Pin Folder' })
        applyUpdatedFolder(updated)
        showSuccessToast(action === 'Pin Folder' ? `Pinned “${folder.name}”.` : `Unpinned “${folder.name}”.`)
        await loadBriefcase(false)
        return
      }

      if (action === 'Copy Folder Link') {
        if (!folder.share_url) throw new Error('Share this folder before copying its client link.')
        await copyText(folder.share_url)
        setNotice('Folder link copied. You can now send it to the client.')
        window.setTimeout(() => setNotice(''), 2800)
        return
      }

      if (action === 'Delete') {
        setFolderPendingRecycle(folder)
        return
      }

      await loadBriefcase()
    } catch (err) {
      setError(err.message || 'Unable to complete action.')
    }
  }

  const confirmFolderRevoke = async () => {
    if (!folderRevokeTarget) return
    setIsRevokingFolder(true)
    try {
      const updated = await updateBriefcaseFolder(folderRevokeTarget.id, { share_with_client_portal: false, share_access_code: '' })
      applyUpdatedFolder(updated)
      showSuccessToast(`Stopped sharing “${folderRevokeTarget.name}”. The old link no longer works.`)
      setFolderRevokeTarget(null)
      await loadBriefcase(false)
    } catch (err) {
      setFolderRevokeTarget(null)
      setError(err.message || 'Unable to stop sharing this folder.')
    } finally {
      setIsRevokingFolder(false)
    }
  }

  const closeRenameFolder = () => {
    if (isRenamingFolder) return
    setRenameFolder(null)
    setRenameValue('')
    setRenameError('')
    setRenameDuplicate('')
  }

  const submitFolderRename = async (event) => {
    event.preventDefault()
    const name = renameValue.trim()
    if (!renameFolder || !name) {
      setRenameError('Enter a folder name.')
      renameInputRef.current?.focus()
      return
    }
    if (name === renameFolder.name) {
      closeRenameFolder()
      return
    }
    setIsRenamingFolder(true)
    setRenameError('')
    try {
      const updated = await renameBriefcaseFolder(renameFolder.id, name, { allowDuplicateName: Boolean(renameDuplicate) })
      applyUpdatedFolder(updated)
      setRenameFolder(null)
      setRenameValue('')
      setRenameDuplicate('')
      showSuccessToast(`Folder renamed to “${updated?.name || name}”.`)
      await loadBriefcase(false)
    } catch (err) {
      const warning = duplicateFolderWarning(err)
      if (warning) setRenameDuplicate(warning)
      else setRenameError(err.message || 'Unable to rename this folder.')
    } finally {
      setIsRenamingFolder(false)
    }
  }

  const shareFolderWithClient = async () => {
    if (folderShareFolder && !folderShareRecipient.trim()) { setError('Enter the name of the client you are sharing with.'); return }
    if (!folderShareFolder) return
    if (folderRequireAccessCode && !folderAccessCode.trim()) {
      setFolderAccessCodeError('Enter an access code.')
      return
    }
    try {
      const expires = new Date()
      expires.setDate(expires.getDate() + Number(folderShareDays))
      const updated = await updateBriefcaseFolder(folderShareFolder.id, {
        share_with_client_portal: true,
        share_expires_at: expires.toISOString(),
        share_recipient_name: folderShareRecipient.trim(),
        share_access_code: folderRequireAccessCode ? folderAccessCode : '',
      })
      setFolderShareFolder(updated)
      setFolderShareLink(updated.share_url || '')
      applyUpdatedFolder(updated)
      showSuccessToast(`Client link created for “${updated.name}”.`)
    } catch (err) {
      setError(err.message || 'Unable to share this folder.')
    }
  }

  const copyFolderShareLink = async () => {
    try {
      await copyText(folderShareLink)
      setFolderLinkCopied(true)
      setCopyToast('Link copied to clipboard.')
      window.setTimeout(() => {
        setFolderLinkCopied(false)
        setCopyToast('')
      }, 2500)
    } catch (err) {
      setError(err.message || 'Unable to copy the folder link.')
    }
  }

  const openRecycleBin = async () => {
    setRecycleBinOpen(true)
    setRecycleQuery('')
    setIsRecycleLoading(true)
    try {
      setRecycleBin(await fetchBriefcaseRecycleBin())
    } catch (err) {
      setError(err.message || 'Unable to load the Recycle Bin.')
    } finally {
      setIsRecycleLoading(false)
    }
  }

  const recycleFolder = async () => {
    if (!folderPendingRecycle) return
    setIsRecyclingFolder(true)
    try {
      const name = folderPendingRecycle.name
      await deleteBriefcaseFolder(folderPendingRecycle.id)
      setFolderPendingRecycle(null)
      showSuccessToast(`Moved “${name}” to Recycle Bin.`)
      await loadBriefcase()
    } catch (err) {
      setError(err.message || 'Unable to move folder to Recycle Bin.')
    } finally {
      setIsRecyclingFolder(false)
    }
  }

  const restoreItem = async (item) => {
    try {
      await restoreBriefcaseRecycleItem(item.kind, item.id)
      const data = await fetchBriefcaseRecycleBin()
      setRecycleBin(data)
      await loadBriefcase(false)
    } catch (err) {
      setError(err.message || 'Unable to restore this item.')
    }
  }

  const actionRoutes = {
    Open: '/documents',
    Rename: '/documents',
    Download: '/documents',
    Delete: '/documents',
    'Share with Client': '/documents',
    'Stop Sharing': '/documents',
    'Copy Folder Link': '/documents',
    'Pin Folder': '/documents',
    'Unpin Folder': '/documents',
  }

  const folderActions = (folder) => {
    const hasActiveShareLink = Boolean(folder.share_url)
    return [
      'Open',
      'Rename',
      folder.is_pinned ? 'Unpin Folder' : 'Pin Folder',
      hasActiveShareLink ? 'Stop Sharing' : 'Share with Client',
      ...(hasActiveShareLink ? ['Copy Folder Link'] : []),
      'Download',
      'Delete',
    ]
  }

  // Pinned folders first, keeping the server's chosen order within each group, so a pin
  // or any other change shows in the right place at once, before the list reloads.
  const orderedFolders = [...folders.filter((item) => item.is_pinned), ...folders.filter((item) => !item.is_pinned)]
  // A folder whose parent is not in this (searched or filtered) list is shown at the top level.
  const listedFolderIds = new Set(folders.map((item) => item.id))
  const folderChildren = orderedFolders.reduce((map, item) => {
    const parentKey = item.parent_id && listedFolderIds.has(item.parent_id) ? item.parent_id : 'root'
    return { ...map, [parentKey]: [...(map[parentKey] || []), item] }
  }, {})
  // Top-level groups for the list and grid; a header is shown only when both exist.
  const folderGroups = [
    ['Pinned', (folderChildren.root || []).filter((item) => item.is_pinned)],
    ['All folders', (folderChildren.root || []).filter((item) => !item.is_pinned)],
  ].filter(([, items]) => items.length)
  const showGridGroups = orderedFolders.some((item) => item.is_pinned) && orderedFolders.some((item) => !item.is_pinned)
  const toggleFolder = (folderId) => setExpandedFolderIds((current) => { const next = new Set(current); if (next.has(folderId)) next.delete(folderId); else next.add(folderId); return next })
  const renderFolderTree = (parent = 'root', depth = 0, items = folderChildren[parent] || []) => items.flatMap((folder) => [
    <div className={`data-row briefcase-folder-row is-${(folder.label_color || 'Purple').toLowerCase()}`} key={folder.id} style={{ paddingInlineStart: `${depth * 24}px` }}>
      <strong>{folderChildren[folder.id]?.length ? <button aria-expanded={expandedFolderIds.has(folder.id)} aria-label={`${expandedFolderIds.has(folder.id) ? 'Collapse' : 'Expand'} ${folder.name}`} className="briefcase-tree-toggle" onClick={() => toggleFolder(folder.id)} type="button"><ChevronRight className={expandedFolderIds.has(folder.id) ? 'is-expanded' : ''} size={16} /></button> : <span className="briefcase-tree-toggle-spacer" /> }<i aria-hidden="true" className="briefcase-folder-color" /><FolderOpen aria-hidden="true" size={17} /><span className="briefcase-folder-name-stack"><Link className="list-detail-link" title={folder.name} to={`/documents/${folder.id}`}>{folder.name}</Link>{folderContext(folder) && <small className="briefcase-folder-context">{folderContext(folder)}</small>}</span>{folder.is_pinned && <span className="briefcase-folder-pin" title="Pinned folder"><Pin aria-label="Pinned folder" fill="currentColor" size={14} /></span>}{folder.share_url && <span className="briefcase-shared-badge" title={folder.share_recipient_name ? `Shared with ${folder.share_recipient_name}` : 'Shared with client'}>Shared</span>}</strong><span data-label="Files">{folder.files_label}</span><span data-label="Size">{folder.size_label}</span><span data-label="Modified">{folder.modified}</span><span data-label="Linked case">{folder.linked_case || 'Not linked'}</span><span data-label="AI Status"><FolderAiStatus folder={folder} /></span><ActionMenu itemRoutes={actionRoutes} items={folderActions(folder)} onAction={(action) => handleFolderAction(folder, action)} />
    </div>,
    ...(expandedFolderIds.has(folder.id) ? renderFolderTree(folder.id, depth + 1) : []),
  ])

  return (
    <section className="briefcase-page" aria-label="My Briefcase workspace">
      <PageHeader
        backLabel="Back to Dashboard"
        backTo="/dashboard"
        eyebrow="My Briefcase"
        title="My Briefcase"
        description="Keep case files, evidence, orders, and client documents in one place."
        action={
          <div className="toolbar-actions">
            {isLawFirmWorkspace && <Link className="secondary-button" to="/approvals"><CheckCheck size={17} />Approvals</Link>}
            <Link className="secondary-button local-action-flow" to="/documents/create-folder"><Plus size={17} />Create Folder</Link>
            <Link className="primary-button local-action-flow" to="/documents/upload"><UploadCloud size={17} />Upload</Link>
            <button className="secondary-button local-action-flow" onClick={openRecycleBin} type="button"><Recycle size={17} />Recycle Bin</button>
          </div>
        }
      />

      <section className="cases-stat-grid briefcase-stat-grid" aria-label="Document summary">
        {stats.map(([label, value, detail, , tone, Icon]) => (
          <article className={`cases-stat cases-stat-${tone}`} key={label}>
            <div className="cases-stat-icon"><Icon aria-hidden="true" size={25} /></div>
            <p>{label}</p>
            <strong>{value}</strong>
            <small>{detail}</small>
            <Icon aria-hidden="true" className="cases-stat-watermark" size={92} strokeWidth={1.1} />
          </article>
        ))}
      </section>

      <ContentCard title="Folders" description="Search and open document folders.">
        <Toolbar
          filterValues={filterValues}
          placeholder="Search folders, files, case, client..."
          filters={[
            { label: 'Type', options: [...sharedFolderTypes, ...customFolderTypes.map((folderType) => folderType.name)] },
            { label: 'Case', options: caseOptions },
            { label: 'Access', options: ['Private', 'Shared'] },
            { label: 'Sort', options: Object.keys(folderSorts) },
          ]}
          onFilterChange={handleFilterChange}
          onSearchChange={handleSearchChange}
          searchValue={searchValue}
          actions={<ViewToggle onChange={setViewMode} value={viewMode} />}
        />
        {error && <p className="form-error">{error}</p>}
        {notice && <p className="briefcase-share-status" role="status">{notice}</p>}
        {searchValue.trim() && fileHits.length > 0 && <section aria-label="Matching documents" className="briefcase-file-hits"><h3>Matching documents <small>{fileHits.length}</small></h3><ul>{fileHits.map((file) => <li key={file.id}><FileText aria-hidden="true" size={15} /><Link title={file.original_name} to={`/documents/${file.folder}`}>{file.original_name}</Link><span>{[file.folder_name, file.size_label].filter(Boolean).join(' · ')}</span></li>)}</ul></section>}
        {folderDownloadProgress && <div className="folder-download-progress" role="status"><span>Downloading {folderDownloadProgress.name}: {folderDownloadProgress.progress}%</span><progress max="100" value={folderDownloadProgress.progress} /><button className="secondary-button" onClick={() => { folderDownloadController.current?.abort(); setFolderDownloadProgress(null) }} type="button">Cancel</button></div>}
        {isLoading ? (
          <EmptyState icon={FolderOpen} title="Loading folders" description="Fetching your briefcase folders." />
        ) : !folders.length ? (
          <EmptyState icon={FolderOpen} title="No folders found" description="Create a folder or adjust your search and filters." action={<Link className="primary-button local-action-flow" to="/documents/create-folder"><Plus size={17} />Create Folder</Link>} />
        ) : viewMode === 'list' ? (
          <div className="data-table briefcase-table" aria-label="Document folder table">
            <div className="data-row data-head">
              <span>Folder</span>
              <span>Files</span>
              <span>Size</span>
              <span>Modified</span>
              <span>Linked Case</span>
              <span title="How much of the folder Ask Lex AI can search">AI Status</span>
              <span>Action</span>
            </div>
            {/* parent_id supplies the expandable hierarchy; top-level folders are grouped Pinned / All folders. */}
            {folderGroups.length > 1
              ? folderGroups.flatMap(([label, items]) => [
                <div className="briefcase-folder-group-header" key={`group-${label}`}>{label === 'Pinned' && <Pin aria-hidden="true" size={13} />}{label}</div>,
                ...renderFolderTree('root', 0, items),
              ])
              : renderFolderTree()}
            {false && folders.map((folder) => (
              <div className={`data-row briefcase-folder-row is-${(folder.label_color || 'Purple').toLowerCase()}`} key={folder.id}>
                <strong><i aria-hidden="true" className="briefcase-folder-color" /><FolderOpen aria-hidden="true" size={17} /><span className="briefcase-folder-name-stack"><Link className="list-detail-link" title={folder.name} to={`/documents/${folder.id}`}>{folder.name}</Link>{folderContext(folder) && <small className="briefcase-folder-context">{folderContext(folder)}</small>}</span>{folder.is_pinned && <span className="briefcase-folder-pin" title="Pinned folder"><Pin aria-label="Pinned folder" fill="currentColor" size={14} /></span>}{folder.share_url && <span className="briefcase-shared-badge" title={folder.share_recipient_name ? `Shared with ${folder.share_recipient_name}` : 'Shared with client'}>Shared</span>}</strong>
                <span>{folder.files_label}</span>
                <span>{folder.size_label}</span>
                <span>{folder.modified}</span>
                <span>{folder.linked_case}</span>
                <FolderAiStatus folder={folder} />
                <ActionMenu itemRoutes={actionRoutes} items={folderActions(folder)} onAction={(action) => handleFolderAction(folder, action)} />
              </div>
            ))}
          </div>
        ) : (
          <div className="folder-grid-view" aria-label="Document folder grid">
            {orderedFolders.map((folder, index) => [
              showGridGroups && (index === 0 || folder.is_pinned !== orderedFolders[index - 1].is_pinned)
                ? <div className="briefcase-folder-group-header is-grid" key={`group-${folder.is_pinned ? 'pinned' : 'all'}`}>{folder.is_pinned && <Pin aria-hidden="true" size={13} />}{folder.is_pinned ? 'Pinned' : 'All folders'}</div>
                : null,
              <article className={`folder-grid-card is-${(folder.label_color || 'Purple').toLowerCase()}`} key={folder.id}>
                <div className="folder-grid-card-head">
                  <div className="folder-grid-icon"><FolderOpen aria-hidden="true" size={20} />{folder.is_pinned && <Pin aria-label="Pinned folder" fill="currentColor" size={13} />}</div>{folder.share_url && <span className="briefcase-shared-badge" title={folder.share_recipient_name ? `Shared with ${folder.share_recipient_name}` : 'Shared with client'}>Shared</span>}
                  <ActionMenu itemRoutes={actionRoutes} items={folderActions(folder)} onAction={(action) => handleFolderAction(folder, action)} />
                </div>
                <strong><Link className="list-detail-link" title={folder.name} to={`/documents/${folder.id}`}>{folder.name}</Link></strong>{folderContext(folder) && <small className="briefcase-folder-context">{folderContext(folder)}</small>}
                <div className="folder-grid-card-meta">
                  <span><b>Files</b>{folder.files_label}</span>
                  <span><b>Size</b>{folder.size_label}</span>
                  <span><b>Modified</b>{folder.modified}</span>
                  <span><b>Linked Case</b>{folder.linked_case || 'Not linked'}</span>
                  <span><b>AI Status</b><FolderAiStatus folder={folder} /></span>
                </div>
              </article>,
            ])}
          </div>
        )}
      </ContentCard>
      {folderRevokeTarget && <div className="action-modal-backdrop share-revoke-backdrop" role="presentation"><section aria-label="Stop sharing" aria-modal="true" className="action-modal recycle-confirm-modal" role="alertdialog"><h2>Stop sharing?</h2><p>Stop sharing <strong>{folderRevokeTarget.name}</strong> with {folderRevokeTarget.client_name || 'the client'}?</p><p className="modal-note">The folder link will stop working at once, along with the document links that came from sharing this folder. You can share again later; that creates a new link.</p>{folderRevokeTarget.own_link_file_count > 0 && <p className="modal-note share-revoke-kept">{folderRevokeTarget.own_link_file_count === 1 ? '1 document in this folder was shared on its own and keeps its link' : `${folderRevokeTarget.own_link_file_count} documents in this folder were shared on their own and keep their links`} (with their own access code and expiry). Stop sharing them from the folder if they should close too.</p>}<p className="modal-note">Both the share and this change stay in Folder Activity.</p><div className="modal-actions"><button className="secondary-button" disabled={isRevokingFolder} onClick={() => setFolderRevokeTarget(null)} type="button">Cancel</button><button className="danger-button" disabled={isRevokingFolder} onClick={confirmFolderRevoke} type="button">{isRevokingFolder ? 'Stopping…' : 'Stop Sharing'}</button></div></section></div>}
      {folderPendingRecycle && <div className="action-modal-backdrop" role="presentation"><section aria-modal="true" className="action-modal recycle-confirm-modal" role="dialog"><h2>Move Folder to Recycle Bin</h2><p>Move <strong>{folderPendingRecycle.name}</strong> to Recycle Bin?</p><div className="recycle-folder-callout"><strong>{folderPendingRecycle.file_count} document(s)</strong> inside this folder will remain together and can be restored with the folder.</div><p className="modal-note">The folder and documents will be recoverable for 30 days.</p><div className="modal-actions"><button className="secondary-button" disabled={isRecyclingFolder} onClick={() => setFolderPendingRecycle(null)} type="button">Cancel</button><button className="danger-button" disabled={isRecyclingFolder} onClick={recycleFolder} type="button">{isRecyclingFolder ? 'Moving…' : 'Move Folder to Recycle Bin'}</button></div></section></div>}
      {renameFolder && <div className="action-modal-backdrop" role="presentation"><form aria-label="Rename folder" aria-modal="true" className="action-modal rename-folder-modal" onSubmit={submitFolderRename} role="dialog"><h2>Rename Folder</h2><p>Enter the new folder name.</p><label className="rename-folder-input"><span className="sr-only">Folder name</span><input autoFocus disabled={isRenamingFolder} maxLength="180" onChange={(event) => { setRenameValue(event.target.value); setRenameDuplicate('') }} ref={renameInputRef} value={renameValue} /></label>{renameDuplicate && <p className="folder-duplicate-warning" role="alert">{renameDuplicate}</p>}{renameError && <p className="form-error">{renameError}</p>}<div className="action-modal-actions"><button className="secondary-button" disabled={isRenamingFolder} onClick={closeRenameFolder} type="button">Cancel</button><button className="primary-button local-action-flow" disabled={isRenamingFolder || !renameValue.trim()} type="submit">{isRenamingFolder ? 'Saving…' : renameDuplicate ? 'Rename anyway' : 'Save Name'}</button></div></form></div>}
      {copyToast && <div className="action-toast" role="status"><Check size={16} />{copyToast}</div>}
      {folderShareFolder && <div className="action-modal-backdrop" role="presentation"><section aria-label="Share folder with client" aria-modal="true" className="action-modal document-share-modal" role="dialog"><div className="action-modal-heading"><span className="action-modal-icon"><Share2 size={21} /></span><div><strong>Share Folder with Client</strong><p>Choose who may view this folder and for how long.</p></div></div>{folderShareLink ? <div className="folder-share-link"><strong>Client preview link created</strong><p className="share-delivery-note">Copy this link and send it to {folderShareFolder.share_recipient_name || 'your client'}. LegalWorld does not send it for you.</p><input readOnly value={folderShareLink} /><button className="secondary-button" onClick={copyFolderShareLink} type="button">{folderLinkCopied ? <><Check size={16} />Copied!</> : 'Copy Link'}</button></div> : <><div className="folder-share-summary"><strong><FolderOpen size={22} />{folderShareFolder.name}</strong><span>{folderShareFolder.client_name || 'No linked client'} · {folderShareFolder.files_label || `${folderShareFolder.file_count || 0} files`}</span></div><label className="folder-share-expiry"><span>Shared with (client name) *</span><input maxLength="120" onChange={(event) => setFolderShareRecipient(event.target.value)} placeholder="Name of the person you will send the link to" value={folderShareRecipient} /></label><p className="share-delivery-note">LegalWorld does not send this link for you. After generating it, copy it and send it to your client yourself, for example by email or WhatsApp.</p><label className="folder-share-expiry"><span>Link expires after</span><select onChange={(event) => setFolderShareDays(event.target.value)} value={folderShareDays}><option value="7">7 days</option><option value="30">30 days</option><option value="90">90 days</option></select></label><label className="document-code-toggle"><input checked={folderRequireAccessCode} onChange={(event) => setFolderRequireAccessCode(event.target.checked)} type="checkbox" />Require access code</label>{folderRequireAccessCode && <AccessCodeField error={folderAccessCodeError} onChange={(value) => { setFolderAccessCode(value); setFolderAccessCodeError('') }} value={folderAccessCode} />}</>}<div className="action-modal-actions"><button className="secondary-button" onClick={() => { setFolderLinkCopied(false); setFolderShareFolder(null) }} type="button">{folderShareLink ? 'Close' : 'Cancel'}</button>{!folderShareLink && <button className="primary-button local-action-flow" onClick={shareFolderWithClient} type="button">Generate Preview Link</button>}</div></section></div>}
      {recycleBinOpen && (() => {
        const foldersInBin = recycleBin.folders || []
        const filesInBin = recycleBin.files || []
        const items = [
          ...foldersInBin.map((item) => ({ ...item, kind: 'folder', type: 'Folder', location: `${item.file_count} document(s)` })),
          ...filesInBin.map((item) => ({ ...item, kind: 'file', type: 'Document', location: `From ${item.folder_name}` })),
        ].filter((item) => recycleTab === 'all' || recycleTab === `${item.kind}s`)
        const query = recycleQuery.trim().toLowerCase()
        const shown = query ? items.filter((item) => `${item.name} ${item.location}`.toLowerCase().includes(query)) : items
        const retention = recycleBin.retention_days || 30
        return <div className="action-modal-backdrop" role="presentation"><section aria-modal="true" className="action-modal recycle-bin-modal" role="dialog"><h2>Recycle Bin — My Briefcase</h2><p>Restore deleted folders and documents from one place. Each item is removed for good {retention} days after it was deleted.</p><div className="detail-tabs recycle-tabs"><button className={recycleTab === 'all' ? 'is-active' : ''} onClick={() => setRecycleTab('all')} type="button">All ({foldersInBin.length + filesInBin.length})</button><button className={recycleTab === 'folders' ? 'is-active' : ''} onClick={() => setRecycleTab('folders')} type="button">Folders ({foldersInBin.length})</button><button className={recycleTab === 'files' ? 'is-active' : ''} onClick={() => setRecycleTab('files')} type="button">Documents ({filesInBin.length})</button></div><label className="recycle-bin-search"><Search aria-hidden="true" size={16} /><input aria-label="Search the Recycle Bin" onChange={(event) => setRecycleQuery(event.target.value)} placeholder="Search deleted folders and documents" type="search" value={recycleQuery} /></label>{isRecycleLoading ? <p className="modal-note">Loading deleted items…</p> : <div className="recycle-bin-table"><div className="recycle-bin-head"><span>Name</span><span>Type</span><span>Contents / Location</span><span>Deleted on</span><span>Permanently removed on</span><span>Action</span></div>{shown.length ? shown.map((item) => <article className="recycle-bin-row" key={`${item.kind}-${item.id}`}><strong title={item.name}>{item.name}</strong><span data-label="Type"><Badge tone="neutral">{item.type}</Badge></span><span data-label="Contents / Location">{item.location}</span><span data-label="Deleted on">{formatDateTime(item.deleted_at)}</span><span data-label="Permanently removed on">{formatDate(item.removal_date)}<small className="recycle-bin-countdown">{daysLeftLabel(item.removal_date)}</small></span><span className="recycle-bin-restore"><button className="secondary-button" onClick={() => restoreItem(item)} type="button"><RotateCcw size={16} />Restore</button></span></article>) : <p className="modal-note">{query ? `Nothing in the Recycle Bin matches “${recycleQuery.trim()}”.` : `There are no deleted ${recycleTab === 'all' ? 'items' : recycleTab}.`}</p>}</div>}<p className="modal-note">Restore an item before its removal date to keep it.</p><div className="modal-actions"><button className="secondary-button" onClick={() => setRecycleBinOpen(false)} type="button">Cancel</button><button className="primary-button" onClick={() => setRecycleBinOpen(false)} type="button">Done</button></div></section></div>
      })()}
    </section>
  )
}

export default Documents
