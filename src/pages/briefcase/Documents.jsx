import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Sym from '../../components/Sym'
import { canAccessRoute, isFirmWorkspace } from '../../data/workspaceAccess'
import { fetchBriefcaseSummary } from '../../services/briefcaseService'
import { pakistanDateKey, pakistanToday } from '../../utils/pakistanTime'
import useCaseNumbers from '../case-management/useCaseNumbers'
import { joinDots, plural, shortDate, useLoad } from '../clients/clientData'
import { Breadcrumb, EmptyState, GuideLink, MoreMenu, PillSelect, Segmented } from '../clients/ClientParts'
import useNarrow from '../clients/useNarrow'
import { accessOf, FOLDER_TYPES, folderAi, folderTree, folderType, loadFiles, loadFolders, loadFolderTypes, SORT_OPTIONS, sorted } from './briefcaseData'
import { Access, AiChip, AiHelp, FileIcon, FilterMenu, FolderIcon, Pager } from './BriefcaseParts'
import useFolderActions from './useFolderActions'

const ACCESS = [['', 'Access'], ['private', 'Private'], ['shared', 'Client link'], ['expired', 'Link expired']]
const noFilters = { types: [], linked: '', access: '' }
const storageLimit = (summary) => (summary.storage_limit_label ? `${Math.round(summary.storage_usage_percent || 0)}% of ${summary.storage_limit_label} on your plan` : 'Used by your files')

function Documents() {
  const location = useLocation()
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const [hits, setHits] = useState(null)
  const [filters, setFilters] = useState(noFilters)
  const [sort, setSort] = useState('-updated_at')
  const [view, setView] = useState('list')
  const [page, setPage] = useState(1)
  const [size, setSize] = useState(25)
  const [opened, setOpened] = useState([])
  const narrow = useNarrow()
  const caseNumber = useCaseNumbers()

  const folders = useLoad(loadFolders)
  const summary = useLoad(fetchBriefcaseSummary)
  const files = useLoad(loadFiles)
  const ownTypes = useLoad(loadFolderTypes)
  const refresh = () => [folders, summary, files].forEach((load) => load.reload())
  const actions = useFolderActions({ refresh })

  // A folder deleted on its own page ends here, with the same Undo.
  const { say, restore } = actions
  const deleted = location.state?.deletedFolder
  useEffect(() => {
    if (!deleted) return
    say(`“${deleted.name}” moved to Recycle Bin.`, { label: 'Undo', run: () => restore('folder', deleted.id, deleted.name) })
    navigate('/documents', { replace: true, state: null })
  // Runs once for each folder that arrives.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deleted])

  // The server also searches file names, clients and case numbers.
  const search = text.trim()
  useEffect(() => {
    if (!search) return undefined
    let active = true
    const timer = setTimeout(() => {
      Promise.all([loadFolders({ search }), loadFiles({ search })])
        .then(([found, documents]) => { if (active) setHits({ search, ids: new Set(found.map((folder) => folder.id)), files: documents }) })
        .catch(() => { if (active) setHits({ search, ids: new Set(), files: [], error: true }) })
    }, 300)
    return () => { active = false; clearTimeout(timer) }
  }, [search])
  const found = search && hits?.search === search ? hits : null

  const all = useMemo(() => folders.data || [], [folders.data])
  const names = useMemo(() => new Map(all.map((folder) => [String(folder.id), folder.name])), [all])
  const types = useMemo(() => [...new Set([...FOLDER_TYPES, ...(ownTypes.data || []).map((type) => type.name), ...all.map(folderType)])], [all, ownTypes.data])
  const cases = useMemo(() => [...new Set(all.map((folder) => folder.linked_case).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [all])

  const filtering = Boolean(search || filters.types.length || filters.linked || filters.access)
  const matching = all.filter((folder) => (!search || found?.ids.has(folder.id) || `${folder.name} ${folder.linked_case || ''} ${folder.client_name || ''}`.toLowerCase().includes(search.toLowerCase()))
    && (!filters.types.length || filters.types.includes(folderType(folder)))
    && (!filters.linked || (filters.linked === 'none' ? !folder.linked_case : folder.linked_case === `${filters.linked.slice(2)}`))
    && (!filters.access || accessOf(folder).key === filters.access))
  // Without a filter subfolders sit inside their folder; with one, every match is in the list.
  const tree = useMemo(() => folderTree(sorted(all, sort)), [all, sort])
  const rows = filtering ? sorted(matching, sort) : tree.filter((folder) => folder.depth === 0)
  const inside = (id) => tree.filter((folder) => String(folder.parent_id) === String(id))
  const pages = Math.max(1, Math.ceil(rows.length / size))
  const at = Math.min(page, pages)
  const visible = rows.slice((at - 1) * size, at * size)
  const withOpened = (folder) => [folder, ...(!filtering && opened.includes(folder.id) ? inside(folder.id).flatMap(withOpened) : [])]

  const change = (next) => { setFilters({ ...filters, ...next }); setPage(1) }
  const reset = () => { setFilters(noFilters); setText(''); setPage(1) }

  const stat = summary.data
  const empty = stat && !stat.folders
  const shared = all.filter((folder) => accessOf(folder).key === 'shared').length
  const month = pakistanToday().slice(0, 7)
  const added = (files.data || []).filter((file) => pakistanDateKey(file.created_at).startsWith(month)).length
  const waiting = (files.data || []).filter((file) => ['Pending', 'Failed'].includes(file.ai_processing_status)).length
  const share = stat?.documents ? Math.floor((stat.ai_indexed / stat.documents) * 100) : 0
  const stats = [
    ['Folders', 'folder', stat?.folders, empty ? 'Create one to get started' : shared ? `${shared} shared with clients` : 'None shared with clients'],
    ['Documents', 'description', stat?.documents, !stat?.documents ? 'Upload PDF, Word or images' : files.data ? `${added || 'None'} added this month` : 'In all folders'],
    ['Storage used', 'cloud', stat?.storage_used_label ?? (stat && '0 B'), stat && storageLimit(stat)],
    ['AI indexed', 'auto_awesome', stat?.documents ? stat.ai_indexed : '—', !stat?.documents ? 'Files Lex AI can search' : joinDots(`${share}%`, files.data && (waiting ? `${waiting} pending or failed` : 'Lex AI can search these files'))],
  ]

  const create = <Link className="lw-btn is-outline" to="/documents/create-folder"><Sym name="create_new_folder" size={20} />Create Folder</Link>
  const upload = <Link className="lw-btn is-primary" to="/documents/upload"><Sym name="upload" size={20} />Upload</Link>
  const menu = (folder, index, count) => <MoreMenu items={actions.items(folder, { open: true })} label={`Actions for ${folder.name}`} up={index > 3 && index >= count - 4} />
  const where = (folder) => filtering && folder.parent_id && names.get(String(folder.parent_id)) ? `In ${names.get(String(folder.parent_id))}` : ''
  const lines = visible.flatMap(withOpened)

  return (
    <section aria-label="My Briefcase" className="lw-dash cl-page bf-page">
      <header className="cl-head">
        <div><Breadcrumb parent="Dashboard" to="/dashboard">My Briefcase</Breadcrumb><h1>My Briefcase</h1><p>Store, organise and share case documents. Lex AI reads indexed files to answer with sources.</p></div>
        <div className="cl-actions">
          <GuideLink />
          {isFirmWorkspace() && canAccessRoute('approvals') && <Link className="lw-btn is-text" to="/approvals"><Sym name="approval" size={20} />Approvals</Link>}
          {create}{upload}
        </div>
      </header>

      <div className="lw-stats">{stats.map(([label, icon, value, detail]) => (summary.loading
        ? <div className="lw-card lw-stat lw-stat-skeleton" key={label}><i /><b /><b /></div>
        : <article className="lw-card lw-stat cl-stat" key={label}><div className="lw-stat-label"><i><Sym name={icon} size={20} /></i>{label}</div><div className="lw-stat-value"><strong>{stat ? value : '—'}</strong></div><small>{stat ? detail : 'Couldn’t load'}</small></article>))}</div>

      <section className="lw-card cl-list">
        <div className="cl-toolbar">
          <label className="cl-search"><Sym name="search" size={20} /><input aria-label="Search folders and files" onChange={(event) => { setText(event.target.value); setPage(1) }} placeholder="Search folders, files or cases" type="search" value={text} /></label>
          <FilterMenu label="Type" onChange={(next) => change({ types: next })} options={types} title="Folder type" value={filters.types} />
          <PillSelect label="Case" onChange={(linked) => change({ linked })} options={[['', 'Case'], ['none', 'No case linked'], ...cases.map((name) => [`c:${name}`, name])]} value={filters.linked} />
          <PillSelect label="Access" onChange={(access) => change({ access })} options={ACCESS} value={filters.access} />
          <span className="bf-right">
            <PillSelect icon="sort" label="Sort" onChange={setSort} options={SORT_OPTIONS} value={sort} />
            <Link className="lw-btn is-tonal" to="/documents/recycle-bin"><Sym name="delete" size={20} />Recycle Bin</Link>
            {!narrow && <Segmented label="View" name="folder-view" onChange={setView} options={[['list', 'List', 'view_list'], ['grid', 'Grid', 'grid_view']]} value={view} />}
          </span>
        </div>

        {folders.error && !folders.data ? (
          <EmptyState action={<button className="lw-btn is-tonal" onClick={refresh} type="button"><Sym name="refresh" size={20} />Try again</button>} icon="cloud_off" title="We couldn’t load your folders">Check your internet connection and try again. Your files are safe.</EmptyState>
        ) : !folders.data ? (
          <div aria-label="Loading folders" className="lw-skeleton-rows" role="status">{Array.from({ length: 7 }, (_, index) => <div key={index}><i /><span><b /><b /></span><span><b /></span><span><b /></span></div>)}</div>
        ) : !all.length ? (
          <EmptyState action={<div className="cl-actions"><Link className="lw-btn is-primary" to="/documents/create-folder"><Sym name="create_new_folder" size={20} />Create Folder</Link><Link className="lw-btn is-outline" to="/documents/upload"><Sym name="upload" size={20} />Upload documents</Link></div>} icon="create_new_folder" title="No folders yet">Create a folder for each case or client, then upload documents. Lex AI indexes them so you can ask questions with sources.</EmptyState>
        ) : !rows.length ? (
          <EmptyState action={<button className="lw-btn is-tonal" onClick={reset} type="button">Clear search and filters</button>} icon="search" title="No folders match">{search && !found ? 'Searching inside your files…' : 'Try another word, or clear the filters.'}</EmptyState>
        ) : narrow || view === 'grid' ? (
          <ul className="cl-cards bf-cards">{visible.map((folder, index) => {
            const subfolders = inside(folder.id).length
            return (
              <li key={folder.id}>
                <div className="cl-card-top"><FolderIcon folder={folder} />{folder.is_pinned && <Sym className="bf-pin" fill name="keep" size={16} />}{folder.is_important && <Sym className="bf-pin" name="flag" size={16} />}{menu(folder, index, visible.length)}</div>
                <Link title={folder.name} to={`/documents/${folder.id}`}>{folder.name}</Link>
                <small>{joinDots(folder.files_label, folder.size_label, folderType(folder), subfolders > 0 && plural(subfolders, 'subfolder'), where(folder))}</small>
                <hr />
                <p><span title={folder.linked_case || ''}><Access item={folder} />{folder.linked_case && ` · ${caseNumber(folder.linked_case, folder.case)}`}</span><AiChip ai={folderAi(folder)} /></p>
              </li>
            )
          })}</ul>
        ) : (
          <table className="cl-table bf-table bf-folder-table">
            <thead><tr><th>Folder</th><th>Files</th><th>Size</th><th>Modified</th><th>Linked case</th><th>Access</th><th><span className="bf-th">AI status<AiHelp /></span></th><th><span className="cl-hidden">Actions</span></th></tr></thead>
            <tbody>{lines.map((folder, index) => {
              const open = opened.includes(folder.id)
              return (
                <tr key={folder.id}>
                  <td><div className="bf-name" style={{ paddingLeft: filtering ? 0 : folder.depth * 28 }}>
                    {!filtering && inside(folder.id).length > 0 && <button aria-expanded={open} aria-label={`${open ? 'Hide' : 'Show'} subfolders of ${folder.name}`} className="lw-icon-btn" onClick={() => setOpened(open ? opened.filter((id) => id !== folder.id) : [...opened, folder.id])} type="button"><Sym name={open ? 'expand_more' : 'chevron_right'} size={20} /></button>}
                    <FolderIcon folder={folder} />
                    <span><Link title={folder.name} to={`/documents/${folder.id}`}>{folder.name}</Link><small>{folder.is_pinned && <Sym fill name="keep" size={14} />}{folder.is_important && <Sym name="flag" size={14} />}{joinDots(folderType(folder), where(folder))}</small></span>
                  </div></td>
                  <td>{folder.file_count}</td>
                  <td>{folder.size_label}</td>
                  <td>{shortDate(folder.updated_at)}</td>
                  <td className={folder.linked_case ? undefined : 'is-muted'} title={folder.linked_case || ''}>{caseNumber(folder.linked_case, folder.case) || '—'}</td>
                  <td><Access item={folder} /></td>
                  <td><AiChip ai={folderAi(folder)} /></td>
                  <td>{menu(folder, index, lines.length)}</td>
                </tr>
              )
            })}</tbody>
          </table>
        )}
        {rows.length > 0 && <Pager at={at} count={rows.length} onPage={setPage} onSize={(value) => { setSize(value); setPage(1) }} pages={pages} size={size} />}
      </section>

      {found && (found.files.length > 0 || found.error) && <section className="lw-card">
        <header className="lw-card-head"><div><h2>Matching files</h2><p>{found.error ? 'The search inside your files did not work. Try again in a moment.' : `${plural(found.files.length, 'file')} found by name, tag, client or case`}</p></div></header>
        <ul className="lw-files">{found.files.slice(0, 25).map((file) => <li key={file.id}><FileIcon name={file.original_name} /><Link to={`/documents/${file.folder}/${file.id}`}><b>{file.original_name}</b><small>{joinDots(file.folder_name, file.case_name, file.size_label)}</small></Link><Sym name="chevron_right" size={20} /></li>)}</ul>
        {found.files.length > 25 && <p>Showing the first 25. Add another word to narrow it down.</p>}
      </section>}

      {all.length > 0 && <div className="lw-fab">{upload}</div>}
      {actions.view}
    </section>
  )
}

export default Documents
