import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import Sym from '../../components/Sym'
import { deleteBriefcaseFile, downloadBriefcaseFile, fetchBriefcaseFile, fetchBriefcaseFolder, fetchBriefcaseFolderActivity, moveBriefcaseFile, recordBriefcaseFolderActivity, restoreBriefcaseRecycleItem } from '../../services/briefcaseService'
import { formatDateTime } from '../../utils/datePreferences'
import { documentTypeOptions, parseTags } from '../../utils/documentTypes'
import { useUploadPolicy } from '../../utils/uploadPolicy'
import { Confirm } from '../case-management/CaseParts'
import { joinDots, plural, shortDate, useLoad } from '../clients/clientData'
import { EmptyState, MoreMenu, Panel, PillSelect, Segmented, Timeline } from '../clients/ClientParts'
import useNarrow from '../clients/useNarrow'
import { MoveFiles, RenameFile, ShareLink, StopSharing } from './BriefcaseDialogs'
import { accessOf, AI_FILTERS, aiKey, asList, fileAi, fileKind, folderAi, folderType, indexFile, lexState, loadFiles, loadFolders, SORT_OPTIONS, sorted } from './briefcaseData'
import { Access, AiChip, AiHelp, DropZone, DuplicateFile, FileIcon, FilterMenu, FolderIcon, Pager, Path, UploadRows } from './BriefcaseParts'
import FilePreview from './FilePreview'
import useDrop from './useDrop'
import useFolderActions from './useFolderActions'
import useUploads from './useUploads'

const noFilters = { types: [], by: '', ai: '', tag: '' }

function Folder({ folderId, fileId }) {
  const navigate = useNavigate()
  const location = useLocation()
  const policy = useUploadPolicy()
  const narrow = useNarrow()
  const [text, setText] = useState('')
  const [filters, setFilters] = useState(noFilters)
  const [sort, setSort] = useState('-updated_at')
  const [view, setView] = useState('list')
  const [page, setPage] = useState(1)
  const [size, setSize] = useState(25)
  const [chosen, setChosen] = useState([])
  const [dialog, setDialog] = useState(null)
  const [preview, setPreview] = useState(fileId ? { id: Number(fileId) } : null)
  const [indexing, setIndexing] = useState('')
  const [allActivity, setAllActivity] = useState(false)
  const headBox = useRef(null)

  const folder = useLoad(() => fetchBriefcaseFolder(folderId))
  const files = useLoad(() => loadFiles({ folder: folderId }))
  const folders = useLoad(loadFolders)
  const activity = useLoad(() => fetchBriefcaseFolderActivity(folderId).then(asList))
  const refresh = () => [folder, files, folders, activity].forEach((load) => load.reload())
  const actions = useFolderActions({ refresh, onDeleted: (item) => navigate('/documents', { state: { deletedFolder: { id: item.id, name: item.name } } }) })
  const { say, fail } = actions

  const uploads = useUploads()
  const send = async () => {
    const saved = await uploads.start({ folder: folderId })
    if (saved.length) { refresh(); say(`${plural(saved.length, 'file')} saved to this folder.`) }
  }
  const drop = useDrop((list) => { uploads.add(list, policy); send() })

  const all = useMemo(() => files.data || [], [files.data])
  const item = folder.data
  const shownFile = preview && all.find((file) => file.id === preview.id)

  // A link to one file still works after the file was moved to another folder.
  useEffect(() => {
    if (!fileId || !files.data || files.data.some((file) => file.id === Number(fileId))) return
    fetchBriefcaseFile(fileId)
      .then((file) => navigate(`/documents/${file.folder}/${file.id}`, { replace: true }))
      .catch(() => say('This file is no longer here. It may be in the Recycle Bin.'))
  // Only the first list decides: a file deleted later on this page is no surprise.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileId, Boolean(files.data)])

  // The folder's history says which files were opened.
  const seen = shownFile?.id
  useEffect(() => {
    if (!seen) return
    recordBriefcaseFolderActivity(folderId, { event: 'document_preview_opened', file_id: seen }).catch(() => {})
  }, [folderId, seen])

  // Create Folder sends people here to make the client link.
  const { share } = actions
  const wantsShare = Boolean(location.state?.share && item)
  useEffect(() => {
    if (!wantsShare) return
    share(item)
    navigate(location.pathname, { replace: true, state: null })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantsShare])

  const search = text.trim().toLowerCase()
  const people = [...new Set(all.map((file) => file.uploaded_by_name).filter(Boolean))].sort()
  const tags = [...new Set(all.flatMap((file) => parseTags(file.tags)))].sort((a, b) => a.localeCompare(b))
  const rows = sorted(all.filter((file) => (!search || `${file.original_name} ${fileKind(file.original_name).label} ${file.document_type || ''} ${file.tags || ''}`.toLowerCase().includes(search))
    && (!filters.types.length || filters.types.includes(file.document_type))
    && (!filters.by || file.uploaded_by_name === filters.by)
    && (!filters.ai || aiKey(file) === filters.ai)
    && (!filters.tag || parseTags(file.tags).some((tag) => tag.toLowerCase() === filters.tag.toLowerCase()))), sort)
  const pages = Math.max(1, Math.ceil(rows.length / size))
  const at = Math.min(page, pages)
  const visible = rows.slice((at - 1) * size, at * size)
  const picked = rows.filter((file) => chosen.includes(file.id))
  const pagePicked = visible.filter((file) => chosen.includes(file.id)).length
  useEffect(() => { if (headBox.current) headBox.current.indeterminate = pagePicked > 0 && pagePicked < visible.length })

  const change = (next) => { setFilters({ ...filters, ...next }); setPage(1); setChosen([]) }
  const reset = () => { setFilters(noFilters); setText(''); setPage(1) }
  const toggle = (id) => setChosen(chosen.includes(id) ? chosen.filter((other) => other !== id) : [...chosen, id])
  const toggleAll = () => { const ids = visible.map((file) => file.id); setChosen(pagePicked === visible.length ? chosen.filter((id) => !ids.includes(id)) : [...new Set([...chosen, ...ids])]) }
  const close = () => setDialog(null)
  const open = (file, section) => setPreview({ id: file.id, section })
  const closePreview = () => { setPreview(null); if (fileId) navigate(`/documents/${folderId}`, { replace: true }); else activity.reload() }

  const download = async (list) => {
    say(`Downloading ${list.length === 1 ? list[0].original_name : plural(list.length, 'file')}…`)
    // One after another: browsers drop downloads that start together.
    for (const file of list) {
      try { await downloadBriefcaseFile(file.id, file.original_name) } catch (error) { fail(error); return }
    }
  }
  const remove = async (list) => {
    const gone = []
    for (const file of list) {
      try { await deleteBriefcaseFile(file.id); gone.push(file) } catch { /* Counted below. */ }
    }
    if (!gone.length) throw new Error('Nothing was moved. Check your connection and try again.')
    setChosen([])
    setPreview(null)
    refresh()
    say(joinDots(`${plural(gone.length, 'file')} moved to Recycle Bin`, gone.length < list.length && `${list.length - gone.length} could not be moved`), {
      label: 'Undo',
      run: () => Promise.all(gone.map((file) => restoreBriefcaseRecycleItem('file', file.id))).then(() => say(`${plural(gone.length, 'file')} restored.`)).catch(fail).finally(refresh),
    })
  }
  const moved = (list, target, failed) => {
    close()
    setChosen([])
    setPreview(null)
    refresh()
    say(joinDots(`${plural(list.length, 'file')} moved to ${target.name}`, failed.length > 0 && `${failed.length} could not be moved`), {
      label: 'Undo',
      run: () => Promise.all(list.map((file) => moveBriefcaseFile(file.id, { folder: folderId }))).then(() => say(`${plural(list.length, 'file')} moved back.`)).catch(fail).finally(refresh),
    })
  }
  const index = async (list) => {
    let ready = 0
    let done = 0
    for (const file of list) {
      setIndexing(`Reading ${++done} of ${list.length}…`)
      try { if ((await indexFile(file)).ai_processing_status === 'Completed') ready += 1 } catch { /* Counted below. */ }
    }
    setIndexing('')
    refresh()
    say(ready === list.length ? `Lex AI can now search ${ready === 1 ? `“${list[0].original_name}”` : plural(ready, 'more file')}.` : `${plural(list.length - ready, 'file')} still could not be read. Try again later, or upload a clearer copy.`)
  }

  const menuItems = (file) => {
    const access = accessOf(file)
    return [
      { label: 'Preview', icon: 'visibility', onClick: () => open(file) },
      { label: 'Rename', icon: 'edit', onClick: () => setDialog({ type: 'rename', file }) },
      { label: 'Move to…', icon: 'drive_file_move', onClick: () => setDialog({ type: 'move', files: [file] }) },
      { label: 'Share', icon: 'share', onClick: () => setDialog({ type: 'share', file }) },
      { label: 'Copy link', icon: 'content_copy', onClick: () => actions.copyLink(file), hidden: access.key !== 'shared' || !file.share_url },
      { label: 'Stop sharing', icon: 'link_off', onClick: () => setDialog({ type: 'stop', file }), hidden: !file.share_with_client_portal },
      { label: 'Download', icon: 'download', onClick: () => download([file]) },
      { label: 'Ask Lex AI about this file', icon: 'auto_awesome', onClick: () => navigate('/ask-lex-ai', lexState(file)) },
      { label: 'Versions and activity', icon: 'history', onClick: () => open(file, 'versions') },
      { label: 'Move to Recycle Bin', icon: 'delete', onClick: () => setDialog({ type: 'delete', files: [file] }), danger: true },
    ]
  }
  const menu = (file, index) => <MoreMenu items={menuItems(file)} label={`Actions for ${file.original_name}`} up={index > 3 && index >= visible.length - 4} />

  if (!item) {
    return (
      <section aria-label="Folder" className="lw-dash cl-page">
        <Path steps={[['My Briefcase', '/documents']]}>Folder</Path>
        <section className="lw-card">{folder.error
          ? <EmptyState action={<div className="cl-actions"><button className="lw-btn is-tonal" onClick={refresh} type="button"><Sym name="refresh" size={20} />Try again</button><Link className="lw-btn is-outline" to="/documents">Back to My Briefcase</Link></div>} icon="cloud_off" title="We couldn’t open this folder">It may be in the Recycle Bin, or your connection dropped.</EmptyState>
          : <div aria-label="Loading folder" className="lw-skeleton-rows" role="status">{[1, 2, 3, 4, 5].map((row) => <div key={row}><i /><span><b /><b /></span><span><b /></span></div>)}</div>}</section>
        {actions.view}
      </section>
    )
  }

  const inside = (folders.data || []).filter((other) => String(other.parent_id) === String(folderId))
  const indexed = all.filter((file) => aiKey(file) === 'Completed').length
  const failed = all.filter((file) => aiKey(file) === 'Failed')
  const pending = all.filter((file) => aiKey(file) === 'Pending').length
  const off = all.length - indexed - failed.length - pending
  const upload = <Link className="lw-btn is-primary" to={`/documents/upload?folder=${folderId}`}><Sym name="upload" size={20} />Upload</Link>
  const shareButton = <button className="lw-btn is-outline" onClick={() => actions.share(item)} type="button"><Sym name="share" size={20} />Share</button>
  const history = activity.data || []

  return (
    <section aria-label={item.name} className={`lw-dash cl-page bf-page ${drop.over ? 'is-over' : ''}`} {...drop.props}>
      <header className="cl-head">
        <div>
          <Path steps={[['My Briefcase', '/documents'], ...(item.path || []).slice(0, -1).map((step) => [step.name, `/documents/${step.id}`])]}>{item.name}</Path>
          <h1>{item.name}</h1>
          <p>{joinDots(folderType(item), item.linked_case ? `Linked to ${item.linked_case}` : item.client_name, accessOf(item).label, `${plural(all.length, 'file')}, ${item.size_label}`)}</p>
        </div>
        <div className="cl-actions"><MoreMenu items={actions.items(item)} label="Folder actions" />{shareButton}{upload}</div>
      </header>

      {all.length > 0 && indexed < all.length && <section className="lw-card bf-ai">
        <span><Sym name="auto_awesome" size={20} /></span>
        <div><b>{indexed} of {plural(all.length, 'file')} {all.length === 1 ? 'is' : 'are'} indexed for Lex AI</b><p>{joinDots(failed.length > 0 && `${plural(failed.length, 'file')} could not be read`, pending > 0 && `${pending} being read`, off > 0 && `Indexing is off for ${off}`)}. Lex AI answers only from indexed files.</p></div>
        {failed.length > 0 && <button className="lw-btn is-outline" disabled={Boolean(indexing)} onClick={() => index(failed)} type="button"><Sym className={indexing ? 'lw-spin' : ''} name={indexing ? 'progress_activity' : 'refresh'} size={20} />{indexing || 'Retry failed'}</button>}
      </section>}

      {item.notes && <section className="lw-card bf-notes"><Sym name="sticky_note_2" size={20} /><div><b>Internal notes</b><p>{item.notes}</p></div></section>}

      {uploads.rows.length > 0 && <section className="lw-card"><UploadRows onRetry={(id) => { uploads.retry(id); send() }} uploads={uploads} /></section>}

      {inside.length > 0 && <section aria-label="Subfolders"><ul className="cl-cards bf-cards bf-subfolders">{sorted(inside, 'name').map((sub) => <li key={sub.id}><Link to={`/documents/${sub.id}`}><FolderIcon folder={sub} /><span><b>{sub.name}</b><small>{joinDots(sub.files_label, folderAi(sub).label)}</small></span></Link></li>)}</ul></section>}

      <section className="lw-card cl-list">
        {picked.length > 0 ? (
          <div aria-label="Selected files" className="bf-bulk" role="toolbar">
            <button aria-label="Clear selection" className="lw-icon-btn" onClick={() => setChosen([])} type="button"><Sym name="close" size={20} /></button>
            <b role="status">{plural(picked.length, 'file')} selected</b>
            <span>
              <button className="lw-btn is-text" onClick={() => download(picked)} type="button"><Sym name="download" size={20} />Download</button>
              <button className="lw-btn is-text" onClick={() => setDialog({ type: 'move', files: picked })} type="button"><Sym name="drive_file_move" size={20} />Move</button>
              {picked.length === 1 && <button className="lw-btn is-text" onClick={() => setDialog({ type: 'share', file: picked[0] })} type="button"><Sym name="share" size={20} />Share</button>}
              <button className="lw-btn is-text is-alert" onClick={() => setDialog({ type: 'delete', files: picked })} type="button"><Sym name="delete" size={20} />Delete</button>
            </span>
          </div>
        ) : all.length > 0 && <div className="cl-toolbar">
          <label className="cl-search"><Sym name="search" size={20} /><input aria-label="Search in this folder" onChange={(event) => { setText(event.target.value); setPage(1) }} placeholder="Search in this folder" type="search" value={text} /></label>
          <FilterMenu label="Document type" onChange={(types) => change({ types })} options={documentTypeOptions(all)} value={filters.types} />
          {people.length > 0 && <PillSelect label="Uploaded by" onChange={(by) => change({ by })} options={[['', 'Uploaded by'], ...people.map((name) => [name, name])]} value={filters.by} />}
          <PillSelect label="AI status" onChange={(ai) => change({ ai })} options={[['', 'AI status'], ...AI_FILTERS]} value={filters.ai} />
          {tags.length > 0 && <PillSelect label="Tag" onChange={(tag) => change({ tag })} options={[['', 'Tag'], ...tags.map((tag) => [tag, tag])]} value={filters.tag} />}
          <span className="bf-right"><PillSelect icon="sort" label="Sort" onChange={setSort} options={SORT_OPTIONS} value={sort} />
            {!narrow && <Segmented label="View" name="file-view" onChange={setView} options={[['list', 'List', 'view_list'], ['grid', 'Grid', 'grid_view']]} value={view} />}</span>
        </div>}

        {files.error && !files.data ? (
          <EmptyState action={<button className="lw-btn is-tonal" onClick={refresh} type="button"><Sym name="refresh" size={20} />Try again</button>} icon="cloud_off" title="We couldn’t load the files">Check your internet connection and try again. Your files are safe.</EmptyState>
        ) : !files.data ? (
          <div aria-label="Loading files" className="lw-skeleton-rows" role="status">{[1, 2, 3, 4, 5].map((row) => <div key={row}><i /><span><b /><b /></span><span><b /></span></div>)}</div>
        ) : !all.length ? (
          <DropZone disabled={uploads.busy} onFiles={(list) => { uploads.add(list, policy); send() }} policy={policy} />
        ) : !rows.length ? (
          <EmptyState action={<button className="lw-btn is-tonal" onClick={reset} type="button">Clear search and filters</button>} icon="search" title="No files match">Try another word, or clear the filters.</EmptyState>
        ) : narrow || view === 'grid' ? (
          <ul className="cl-cards bf-cards bf-files">{visible.map((file, index) => (
            <li className={chosen.includes(file.id) ? 'is-chosen' : undefined} key={file.id}>
              <div className="cl-card-top"><FileIcon name={file.original_name} /><input aria-label={`Select ${file.original_name}`} checked={chosen.includes(file.id)} onChange={() => toggle(file.id)} type="checkbox" />{menu(file, index)}</div>
              <button className="bf-open" onClick={() => open(file)} title={file.original_name} type="button">{file.original_name}</button>
              <small>{joinDots(fileKind(file.original_name).label, file.size_label, file.document_type)}</small>
              <hr />
              <p><Access item={file} /><AiChip ai={fileAi(file)} /></p>
            </li>
          ))}</ul>
        ) : (
          <table className="cl-table bf-table bf-file-table">
            <thead><tr>
              <th><input aria-label="Select all files on this page" checked={pagePicked === visible.length} onChange={toggleAll} ref={headBox} type="checkbox" /></th>
              <th>Name</th><th>Document type</th><th>Size</th><th>Modified</th><th>Uploaded by</th><th><span className="bf-th">AI status<AiHelp /></span></th><th><span className="cl-hidden">Actions</span></th>
            </tr></thead>
            <tbody>{visible.map((file, index) => (
              <tr className={chosen.includes(file.id) ? 'is-chosen' : undefined} key={file.id}>
                <td><input aria-label={`Select ${file.original_name}`} checked={chosen.includes(file.id)} onChange={() => toggle(file.id)} type="checkbox" /></td>
                <td><div className="bf-name"><FileIcon name={file.original_name} /><span><button className="bf-open" onClick={() => open(file)} title={file.original_name} type="button">{file.original_name}</button><small>{file.share_with_client_portal && <Sym name={accessOf(file).icon} size={14} />}{joinDots(fileKind(file.original_name).label, file.version_count > 0 && `Version ${file.version_count + 1}`, file.share_with_client_portal && accessOf(file).label)}</small></span></div></td>
                <td className={file.document_type ? undefined : 'is-muted'}>{file.document_type || '—'}</td>
                <td>{file.size_label}</td>
                <td>{shortDate(file.updated_at)}</td>
                <td title={file.uploaded_by_name}>{file.uploaded_by_name || '—'}</td>
                <td><AiChip ai={fileAi(file)} /></td>
                <td><div className="bf-row-actions"><button aria-label={`Preview ${file.original_name}`} className="lw-icon-btn" onClick={() => open(file)} title="Preview" type="button"><Sym name="visibility" size={20} /></button>{menu(file, index)}</div></td>
              </tr>
            ))}</tbody>
          </table>
        )}
        {rows.length > 0 && <Pager at={at} count={rows.length} onPage={setPage} onSize={(value) => { setSize(value); setPage(1) }} pages={pages} size={size} />}
      </section>

      <Panel action={history.length > 5 && <button className="lw-link" onClick={() => setAllActivity(!allActivity)} type="button">{allActivity ? 'Show less' : `Show all ${history.length}`}</button>} detail="Uploads, moves, sharing and previews in this folder" empty={!history.length && <p>Nothing has happened here yet.</p>} load={activity} title="Folder activity">
        <Timeline items={history.slice(0, allActivity ? undefined : 5).map((entry) => ({ key: entry.id, icon: 'history', title: entry.title, body: entry.detail, meta: joinDots(entry.actor_name || 'System', formatDateTime(entry.created_at)) }))} />
      </Panel>

      {drop.over > 0 && all.length > 0 && <div className="bf-overlay"><Sym name="download" size={28} /><b>Drop to upload {plural(drop.over, 'file')} to this folder</b></div>}
      {shownFile && <FilePreview file={shownFile} folder={item} key={shownFile.id} onChanged={refresh} onClose={closePreview} onIndex={(file) => index([file])} onMove={(file) => setDialog({ type: 'move', files: [file] })} onRename={(file) => setDialog({ type: 'rename', file })} onShare={(file) => setDialog({ type: 'share', file })} section={preview.section} />}
      {dialog?.type === 'rename' && <RenameFile file={dialog.file} onClose={close} onDone={(updated) => { close(); refresh(); say(`Renamed to “${updated.original_name}”.`) }} />}
      {dialog?.type === 'move' && <MoveFiles files={dialog.files} folderId={folderId} onClose={close} onDone={moved} />}
      {dialog?.type === 'share' && <ShareLink clientName={item.client_name} item={dialog.file} kind="file" onClose={close} onDone={refresh} onStop={(file) => setDialog({ type: 'stop', file })} />}
      {dialog?.type === 'stop' && <StopSharing item={dialog.file} kind="file" onClose={close} onDone={() => { refresh(); say(`“${dialog.file.original_name}” is private again.`) }} />}
      {dialog?.type === 'delete' && <Confirm busyLabel="Moving…" confirm="Move to Recycle Bin" onClose={close} run={() => remove(dialog.files)} title="Move to Recycle Bin?">{dialog.files.length === 1 ? `“${dialog.files[0].original_name}” stays` : `${plural(dialog.files.length, 'file')} stay`} in the Recycle Bin for 30 days. You can restore {dialog.files.length === 1 ? 'it' : 'them'} until then.</Confirm>}
      <DuplicateFile question={uploads.question} />
      {actions.view}
    </section>
  )
}

/** Each folder starts fresh, so nothing of the last one is ever shown. */
function FolderDocuments() {
  const { folderId, fileId } = useParams()
  return <Folder fileId={fileId} folderId={folderId} key={`${folderId}/${fileId || ''}`} />
}

export default FolderDocuments
