import { Bot, Check, CheckCheck, ChevronRight, Download, FileText, Folder, FolderOpen, Pin, Plus, Recycle, RotateCcw, Share2, TrendingUp, UploadCloud } from 'lucide-react'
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
  fetchBriefcaseFolders,
  fetchBriefcaseFolderTypes,
  fetchBriefcaseRecycleBin,
  fetchBriefcaseSummary,
  renameBriefcaseFolder,
  restoreBriefcaseRecycleItem,
  updateBriefcaseFolder,
} from '../../services/briefcaseService'
import { formatDateTime } from '../../utils/datePreferences'

const sharedFolderTypes = ['Evidence', 'Court Orders', 'Contracts', 'Client Documents', 'KYC', 'Templates', 'General']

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
  const [folderShareDays, setFolderShareDays] = useState('7')
  const [folderRequireAccessCode, setFolderRequireAccessCode] = useState(false)
  const [folderAccessCode, setFolderAccessCode] = useState('')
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
  }), [filterValues, searchValue])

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
        setFolderShareDays('7')
        setFolderRequireAccessCode(false)
        setFolderAccessCode('')
        setFolderShareLink('')
        setFolderLinkCopied(false)
        return
      }

      if (action === 'Stop Sharing') {
        await updateBriefcaseFolder(folder.id, {
          share_with_client_portal: false,
          share_access_code: '',
        })
      }

      if (action === 'Pin Folder' || action === 'Unpin Folder') {
        await updateBriefcaseFolder(folder.id, { is_pinned: action === 'Pin Folder' })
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

  const closeRenameFolder = () => {
    if (isRenamingFolder) return
    setRenameFolder(null)
    setRenameValue('')
    setRenameError('')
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
      await renameBriefcaseFolder(renameFolder.id, name)
      setRenameFolder(null)
      setRenameValue('')
      await loadBriefcase(false)
    } catch (err) {
      setRenameError(err.message || 'Unable to rename this folder.')
    } finally {
      setIsRenamingFolder(false)
    }
  }

  const shareFolderWithClient = async () => {
    if (!folderShareFolder || (folderRequireAccessCode && !folderAccessCode.trim())) {
      setError('Enter an access code or turn off access-code protection.')
      return
    }
    try {
      const expires = new Date()
      expires.setDate(expires.getDate() + Number(folderShareDays))
      const updated = await updateBriefcaseFolder(folderShareFolder.id, {
        share_with_client_portal: true,
        share_expires_at: expires.toISOString(),
        share_access_code: folderRequireAccessCode ? folderAccessCode : '',
      })
      setFolderShareFolder(updated)
      setFolderShareLink(updated.share_url || '')
      setFolders((items) => items.map((item) => item.id === updated.id ? updated : item))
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
      await deleteBriefcaseFolder(folderPendingRecycle.id)
      setFolderPendingRecycle(null)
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

  const folderChildren = folders.reduce((map, item) => ({ ...map, [item.parent_id || 'root']: [...(map[item.parent_id || 'root'] || []), item] }), {})
  const toggleFolder = (folderId) => setExpandedFolderIds((current) => { const next = new Set(current); if (next.has(folderId)) next.delete(folderId); else next.add(folderId); return next })
  const renderFolderTree = (parent = 'root', depth = 0) => (folderChildren[parent] || []).flatMap((folder) => [
    <div className={`data-row briefcase-folder-row is-${(folder.label_color || 'Purple').toLowerCase()}`} key={folder.id} style={{ paddingInlineStart: `${depth * 24}px` }}>
      <strong>{folderChildren[folder.id]?.length ? <button aria-expanded={expandedFolderIds.has(folder.id)} aria-label={`${expandedFolderIds.has(folder.id) ? 'Collapse' : 'Expand'} ${folder.name}`} className="briefcase-tree-toggle" onClick={() => toggleFolder(folder.id)} type="button"><ChevronRight className={expandedFolderIds.has(folder.id) ? 'is-expanded' : ''} size={16} /></button> : <span className="briefcase-tree-toggle-spacer" /> }<i aria-hidden="true" className="briefcase-folder-color" /><FolderOpen aria-hidden="true" size={17} /><Link className="list-detail-link" to={`/documents/${folder.id}`}>{folder.name}</Link>{folder.is_pinned && <span className="briefcase-folder-pin" title="Pinned folder"><Pin aria-label="Pinned folder" fill="currentColor" size={14} /></span>}</strong><span>{folder.files_label}</span><span>{folder.size_label}</span><span>{folder.modified}</span><span>{folder.linked_case}</span><Badge tone={folder.status === 'Indexed' ? 'success' : 'warning'}>{folder.status}</Badge><ActionMenu itemRoutes={actionRoutes} items={folderActions(folder)} onAction={(action) => handleFolderAction(folder, action)} />
    </div>,
    ...(expandedFolderIds.has(folder.id) ? renderFolderTree(folder.id, depth + 1) : []),
  ])

  return (
    <section className="briefcase-page" aria-label="My Briefcase workspace">
      <PageHeader
        backLabel="Back to Dashboard"
        backTo="/dashboard"
        eyebrow="My Briefcase"
        title="Documents"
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
        {stats.map(([label, value, detail, trend, tone, Icon]) => (
          <article className={`cases-stat cases-stat-${tone}`} key={label}>
            <div className="cases-stat-icon"><Icon aria-hidden="true" size={25} /></div>
            <span className="cases-stat-trend"><TrendingUp aria-hidden="true" size={14} />{trend}</span>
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
          ]}
          onFilterChange={handleFilterChange}
          onSearchChange={handleSearchChange}
          searchValue={searchValue}
          actions={<ViewToggle onChange={setViewMode} value={viewMode} />}
        />
        {error && <p className="form-error">{error}</p>}
        {notice && <p className="briefcase-share-status" role="status">{notice}</p>}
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
              <span>Status</span>
              <span>Action</span>
            </div>
            {renderFolderTree() /* parent_id supplies the expandable hierarchy; opening a row drills into its folder. */}
            {false && folders.map((folder) => (
              <div className={`data-row briefcase-folder-row is-${(folder.label_color || 'Purple').toLowerCase()}`} key={folder.id}>
                <strong><i aria-hidden="true" className="briefcase-folder-color" /><FolderOpen aria-hidden="true" size={17} /><Link className="list-detail-link" to={`/documents/${folder.id}`}>{folder.name}</Link>{folder.is_pinned && <span className="briefcase-folder-pin" title="Pinned folder"><Pin aria-label="Pinned folder" fill="currentColor" size={14} /></span>}</strong>
                <span>{folder.files_label}</span>
                <span>{folder.size_label}</span>
                <span>{folder.modified}</span>
                <span>{folder.linked_case}</span>
                <Badge tone={folder.status === 'Indexed' ? 'success' : 'warning'}>{folder.status}</Badge>
                <ActionMenu itemRoutes={actionRoutes} items={folderActions(folder)} onAction={(action) => handleFolderAction(folder, action)} />
              </div>
            ))}
          </div>
        ) : (
          <div className="folder-grid-view" aria-label="Document folder grid">
            {folders.map((folder) => (
              <article className={`folder-grid-card is-${(folder.label_color || 'Purple').toLowerCase()}`} key={folder.id}>
                <div className="folder-grid-card-head">
                  <div className="folder-grid-icon"><FolderOpen aria-hidden="true" size={20} />{folder.is_pinned && <Pin aria-label="Pinned folder" fill="currentColor" size={13} />}</div>
                  <ActionMenu itemRoutes={actionRoutes} items={folderActions(folder)} onAction={(action) => handleFolderAction(folder, action)} />
                </div>
                <strong><Link className="list-detail-link" to={`/documents/${folder.id}`}>{folder.name}</Link></strong>
                <div className="folder-grid-card-meta">
                  <span><b>Files</b>{folder.files_label}</span>
                  <span><b>Size</b>{folder.size_label}</span>
                  <span><b>Modified</b>{folder.modified}</span>
                  <span><b>Linked Case</b>{folder.linked_case}</span>
                  <span><b>Status</b><Badge tone={folder.status === 'Indexed' ? 'success' : 'warning'}>{folder.status}</Badge></span>
                </div>
              </article>
            ))}
          </div>
        )}
      </ContentCard>
      {folderPendingRecycle && <div className="action-modal-backdrop" role="presentation"><section aria-modal="true" className="action-modal recycle-confirm-modal" role="dialog"><h2>Move Folder to Recycle Bin</h2><p>Move <strong>{folderPendingRecycle.name}</strong> to Recycle Bin?</p><div className="recycle-folder-callout"><strong>{folderPendingRecycle.file_count} document(s)</strong> inside this folder will remain together and can be restored with the folder.</div><p className="modal-note">The folder and documents will be recoverable for 30 days.</p><div className="modal-actions"><button className="secondary-button" disabled={isRecyclingFolder} onClick={() => setFolderPendingRecycle(null)} type="button">Cancel</button><button className="danger-button" disabled={isRecyclingFolder} onClick={recycleFolder} type="button">{isRecyclingFolder ? 'Moving…' : 'Move Folder to Recycle Bin'}</button></div></section></div>}
      {renameFolder && <div className="action-modal-backdrop" role="presentation"><form aria-label="Rename folder" aria-modal="true" className="action-modal rename-folder-modal" onSubmit={submitFolderRename} role="dialog"><h2>Rename Folder</h2><p>Enter the new folder name.</p><label className="rename-folder-input"><span className="sr-only">Folder name</span><input autoFocus disabled={isRenamingFolder} maxLength="180" onChange={(event) => setRenameValue(event.target.value)} ref={renameInputRef} value={renameValue} /></label>{renameError && <p className="form-error">{renameError}</p>}<div className="action-modal-actions"><button className="secondary-button" disabled={isRenamingFolder} onClick={closeRenameFolder} type="button">Cancel</button><button className="primary-button local-action-flow" disabled={isRenamingFolder || !renameValue.trim()} type="submit">{isRenamingFolder ? 'Saving…' : 'Save Name'}</button></div></form></div>}
      {copyToast && <div className="action-toast" role="status"><Check size={16} />{copyToast}</div>}
      {folderShareFolder && <div className="action-modal-backdrop" role="presentation"><section aria-label="Share folder with client" aria-modal="true" className="action-modal document-share-modal" role="dialog"><div className="action-modal-heading"><span className="action-modal-icon"><Share2 size={21} /></span><div><strong>Share Folder with Client</strong><p>Choose who may view this folder and for how long.</p></div></div>{folderShareLink ? <div className="folder-share-link"><strong>Client preview link created</strong><input readOnly value={folderShareLink} /><button className="secondary-button" onClick={copyFolderShareLink} type="button">{folderLinkCopied ? <><Check size={16} />Copied!</> : 'Copy Link'}</button></div> : <><div className="folder-share-summary"><strong><FolderOpen size={22} />{folderShareFolder.name}</strong><span>{folderShareFolder.client_name || 'No linked client'} · {folderShareFolder.files_label || `${folderShareFolder.file_count || 0} files`}</span></div><label className="folder-share-expiry"><span>Client name *</span><input readOnly value={folderShareFolder.client_name || 'No linked client'} /></label><label className="folder-share-expiry"><span>Link expires after</span><select onChange={(event) => setFolderShareDays(event.target.value)} value={folderShareDays}><option value="7">7 days</option><option value="30">30 days</option><option value="90">90 days</option></select></label><label className="document-code-toggle"><input checked={folderRequireAccessCode} onChange={(event) => setFolderRequireAccessCode(event.target.checked)} type="checkbox" />Require access code</label>{folderRequireAccessCode && <input className="document-access-code" maxLength="64" onChange={(event) => setFolderAccessCode(event.target.value)} placeholder="Enter an access code for client" value={folderAccessCode} />}</>}<div className="action-modal-actions"><button className="secondary-button" onClick={() => { setFolderLinkCopied(false); setFolderShareFolder(null) }} type="button">{folderShareLink ? 'Close' : 'Cancel'}</button>{!folderShareLink && <button className="primary-button local-action-flow" onClick={shareFolderWithClient} type="button">Generate Preview Link</button>}</div></section></div>}
      {recycleBinOpen && (() => {
        const foldersInBin = recycleBin.folders || []
        const filesInBin = recycleBin.files || []
        const items = [
          ...foldersInBin.map((item) => ({ ...item, kind: 'folder', type: 'Folder', location: `${item.file_count} document(s)` })),
          ...filesInBin.map((item) => ({ ...item, kind: 'file', type: 'Document', location: `From ${item.folder_name}` })),
        ].filter((item) => recycleTab === 'all' || recycleTab === `${item.kind}s`)
        return <div className="action-modal-backdrop" role="presentation"><section aria-modal="true" className="action-modal recycle-bin-modal" role="dialog"><h2>Recycle Bin — My Briefcase</h2><p>Restore deleted folders and documents from one place.</p><div className="detail-tabs recycle-tabs"><button className={recycleTab === 'all' ? 'is-active' : ''} onClick={() => setRecycleTab('all')} type="button">All ({foldersInBin.length + filesInBin.length})</button><button className={recycleTab === 'folders' ? 'is-active' : ''} onClick={() => setRecycleTab('folders')} type="button">Folders ({foldersInBin.length})</button><button className={recycleTab === 'files' ? 'is-active' : ''} onClick={() => setRecycleTab('files')} type="button">Documents ({filesInBin.length})</button></div>{isRecycleLoading ? <p className="modal-note">Loading deleted items…</p> : <div className="recycle-bin-table"><div className="recycle-bin-head"><span>Name</span><span>Type</span><span>Contents / Location</span><span>Deleted</span><span>Action</span></div>{items.length ? items.map((item) => <article className="recycle-bin-row" key={`${item.kind}-${item.id}`}><strong>{item.name}</strong><span data-label="Type"><Badge tone="neutral">{item.type}</Badge></span><span data-label="Contents / Location">{item.location}</span><span data-label="Deleted">{formatDateTime(item.deleted_at)}</span><span className="recycle-bin-restore"><button className="secondary-button" onClick={() => restoreItem(item)} type="button"><RotateCcw size={16} />Restore</button></span></article>) : <p className="modal-note">There are no deleted {recycleTab === 'all' ? 'items' : recycleTab}.</p>}</div>}<p className="modal-note">Items are kept for up to 30 days before permanent removal.</p><div className="modal-actions"><button className="secondary-button" onClick={() => setRecycleBinOpen(false)} type="button">Cancel</button><button className="primary-button" onClick={() => setRecycleBinOpen(false)} type="button">Done</button></div></section></div>
      })()}
    </section>
  )
}

export default Documents
