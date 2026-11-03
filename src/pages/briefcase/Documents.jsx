import { Bot, CheckCheck, Download, FileText, Folder, FolderOpen, Plus, TrendingUp, UploadCloud } from 'lucide-react'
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
  fetchBriefcaseSummary,
  moveBriefcaseFolder,
  renameBriefcaseFolder,
  updateBriefcaseFolder,
} from '../../services/briefcaseService'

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
    status: filterValues.Status,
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
        if (!window.confirm(`Delete ${folder.name}?`)) return
        await deleteBriefcaseFolder(folder.id)
      }

      await loadBriefcase()
    } catch (err) {
      setError(err.message || 'Unable to complete action.')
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
            { label: 'Type', options: ['Pleadings', 'Evidence', 'Orders', 'KYC', 'Contracts'] },
            { label: 'Case', options: caseOptions },
            { label: 'Status', options: ['Indexed', 'Pending'] },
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
              <div className="data-row" key={folder.id}>
                <strong><FolderOpen aria-hidden="true" size={17} />{folder.name}</strong>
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
              <article className="folder-grid-card" key={folder.id}>
                <div className="folder-grid-card-head">
                  <div className="folder-grid-icon"><FolderOpen aria-hidden="true" size={20} /></div>
                  <ActionMenu itemRoutes={actionRoutes} items={folderActions(folder)} onAction={(action) => handleFolderAction(folder, action)} />
                </div>
                <strong>{folder.name}</strong>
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
    </section>
  )
}

export default Documents
