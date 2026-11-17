import { Bot, CheckCheck, Download, FileText, Folder, FolderOpen, Plus, Recycle, RotateCcw, TrendingUp, UploadCloud } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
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
  moveBriefcaseFolder,
  renameBriefcaseFolder,
  restoreBriefcaseRecycleItem,
  updateBriefcaseFolder,
} from '../../services/briefcaseService'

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
        const name = window.prompt('Folder name', folder.name)
        if (!name || name === folder.name) return
        await renameBriefcaseFolder(folder.id, name)
      }

      if (action === 'Move') {
        const caseName = window.prompt('Linked case', folder.case_name || '')
        if (!caseName || caseName === folder.case_name) return
        await moveBriefcaseFolder(folder.id, { case_name: caseName })
      }

      if (action === 'Download') {
        await downloadBriefcaseFolder(folder.id, `${folder.name}.zip`)
        return
      }

      if (action === 'Share with Client' || action === 'Stop Sharing') {
        await updateBriefcaseFolder(folder.id, {
          share_with_client_portal: action === 'Share with Client',
        })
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
    Move: '/documents',
    Download: '/documents',
    Delete: '/documents',
    'Share with Client': '/documents',
    'Stop Sharing': '/documents',
    'Copy Folder Link': '/documents',
  }

  const folderActions = (folder) => {
    const hasActiveShareLink = Boolean(folder.share_url)
    return [
      'Open',
      'Rename',
      'Move',
      hasActiveShareLink ? 'Stop Sharing' : 'Share with Client',
      ...(hasActiveShareLink ? ['Copy Folder Link'] : []),
      'Download',
      'Delete',
    ]
  }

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
            {folders.map((folder) => (
              <div className={`data-row briefcase-folder-row is-${(folder.label_color || 'Purple').toLowerCase()}`} key={folder.id}>
                <strong><i aria-hidden="true" className="briefcase-folder-color" /><FolderOpen aria-hidden="true" size={17} /><Link className="list-detail-link" to={`/documents/${folder.id}`}>{folder.name}</Link></strong>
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
                  <div className="folder-grid-icon"><FolderOpen aria-hidden="true" size={20} /></div>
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
      {recycleBinOpen && (() => {
        const foldersInBin = recycleBin.folders || []
        const filesInBin = recycleBin.files || []
        const items = [
          ...foldersInBin.map((item) => ({ ...item, kind: 'folder', type: 'Folder', location: `${item.file_count} document(s)` })),
          ...filesInBin.map((item) => ({ ...item, kind: 'file', type: 'Document', location: `From ${item.folder_name}` })),
        ].filter((item) => recycleTab === 'all' || recycleTab === `${item.kind}s`)
        return <div className="action-modal-backdrop" role="presentation"><section aria-modal="true" className="action-modal recycle-bin-modal" role="dialog"><h2>Recycle Bin — My Briefcase</h2><p>Restore deleted folders and documents from one place.</p><div className="detail-tabs recycle-tabs"><button className={recycleTab === 'all' ? 'is-active' : ''} onClick={() => setRecycleTab('all')} type="button">All ({foldersInBin.length + filesInBin.length})</button><button className={recycleTab === 'folders' ? 'is-active' : ''} onClick={() => setRecycleTab('folders')} type="button">Folders ({foldersInBin.length})</button><button className={recycleTab === 'files' ? 'is-active' : ''} onClick={() => setRecycleTab('files')} type="button">Documents ({filesInBin.length})</button></div>{isRecycleLoading ? <p className="modal-note">Loading deleted items…</p> : <div className="recycle-bin-table"><div className="recycle-bin-head"><span>Name</span><span>Type</span><span>Contents / Location</span><span>Deleted</span><span>Action</span></div>{items.length ? items.map((item) => <div className="recycle-bin-row" key={`${item.kind}-${item.id}`}><strong>{item.name}</strong><span><Badge tone="neutral">{item.type}</Badge></span><span>{item.location}</span><span>{new Date(item.deleted_at).toLocaleString()}</span><span><button className="secondary-button" onClick={() => restoreItem(item)} type="button"><RotateCcw size={16} />Restore</button></span></div>) : <p className="modal-note">There are no deleted {recycleTab === 'all' ? 'items' : recycleTab}.</p>}</div>}<p className="modal-note">Items are kept for up to 30 days before permanent removal.</p><div className="modal-actions"><button className="secondary-button" onClick={() => setRecycleBinOpen(false)} type="button">Cancel</button><button className="primary-button" onClick={() => setRecycleBinOpen(false)} type="button">Done</button></div></section></div>
      })()}
    </section>
  )
}

export default Documents
