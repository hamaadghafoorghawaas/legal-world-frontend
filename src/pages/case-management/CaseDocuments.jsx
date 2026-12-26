import { useState } from 'react'
import { Link } from 'react-router-dom'
import { resolveFileUrl } from '../../@utils/constants'
import Dialog from '../../components/Dialog'
import Sym from '../../components/Sym'
import { fetchBriefcaseFiles, linkBriefcaseFileToCase, unlinkBriefcaseFileFromCase, uploadBriefcaseFiles } from '../../services/briefcaseService'
import { formatDate } from '../../utils/datePreferences'
import { uploadProblems, useUploadPolicy } from '../../utils/uploadPolicy'
import { joinDots, plural, useLoad } from '../clients/clientData'
import { EmptyState, Segmented } from '../clients/ClientParts'
import { caseDocuments, fetchCase, fetchCaseFolders, updateCase } from './caseData'
import { Confirm, TabHead } from './CaseParts'

const loadFiles = () => fetchBriefcaseFiles({ search: '' }).then((data) => (Array.isArray(data) ? data : data?.results || []))
const fileIcon = (name) => (/\.pdf$/i.test(name) ? 'picture_as_pdf' : /\.(png|jpe?g)$/i.test(name) ? 'image' : 'description')

function AddDocument({ item, files, onClose, onDone }) {
  const [mode, setMode] = useState('link')
  const [text, setText] = useState('')
  const [chosen, setChosen] = useState([])
  const [folder, setFolder] = useState('')
  const [upload, setUpload] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const policy = useUploadPolicy()
  const folders = useLoad(() => fetchCaseFolders(item.id))
  const folderId = folder || String((folders.data?.find((entry) => entry.is_default) || folders.data?.[0])?.id || '')
  const linked = new Set((item.briefcase_documents || []).map((document) => String(document.briefcase_file_id)))
  const shown = (files.data || []).filter((file) => `${file.original_name} ${file.folder_name || ''} ${file.case_name || ''}`.toLowerCase().includes(text.trim().toLowerCase()))

  const link = async () => {
    const failed = []
    // One after another: each link moves a file into the case's own folder.
    for (const id of chosen) {
      try { await linkBriefcaseFileToCase(id, item.id) } catch { failed.push(id) }
    }
    const done = chosen.length - failed.length
    if (!failed.length) { onDone(`${plural(done, 'file')} linked to this case.`); return }
    if (done) onDone('', true)
    setChosen(failed)
    throw new Error(`${plural(failed.length, 'file')} could not be linked${done ? `; ${done} linked` : ''}. Try again.`)
  }
  const send = async () => {
    const problem = uploadProblems([upload], policy)[0]
    if (problem) throw new Error(problem)
    const body = new FormData()
    body.append('folder', folderId)
    body.append('files', upload)
    const result = await uploadBriefcaseFiles(body)
    // The case also keeps its own record of the upload, for its history. It
    // points at the in-app document page, because file links expire.
    const added = (Array.isArray(result) ? result : [result]).map((file) => ({ description: file.original_name, file: `/documents/${file.folder || folderId}/${file.id}` }))
    try {
      await updateCase(item.id, { documents: [...(item.documents || []).map(({ description, file }) => ({ description, file })), ...added], replace_documents: true })
    } catch { /* The file itself is already saved in the case's folder. */ }
    onDone('Document uploaded and linked to this case.')
  }
  const save = async () => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await (mode === 'link' ? link() : send())
    } catch (reason) {
      setError(reason.message)
      setBusy(false)
    }
  }
  const toggle = (id) => setChosen(chosen.includes(id) ? chosen.filter((other) => other !== id) : [...chosen, id])

  return (
    <Dialog
      busy={busy} onClose={onClose} onSubmit={save} title="Add Document"
      footer={<button className="lw-btn is-primary" disabled={busy || (mode === 'link' ? !chosen.length : !upload || !folderId)} type="submit"><Sym className={busy ? 'lw-spin' : ''} name={busy ? 'progress_activity' : mode === 'link' ? 'link' : 'upload_file'} size={20} />{busy ? 'Saving…' : mode === 'link' ? (chosen.length ? `Link ${plural(chosen.length, 'file')}` : 'Link files') : 'Upload & link'}</button>}
    >
      <Segmented disabled={busy} label="How to add" name="document-mode" onChange={(next) => { setMode(next); setError('') }} options={[['link', 'Link from Briefcase', 'folder_open'], ['upload', 'Upload new', 'upload_file']]} value={mode} />
      {mode === 'link' ? <>
        <label className="cl-search cs-wide-search"><Sym name="search" size={20} /><input aria-label="Search My Briefcase" onChange={(event) => setText(event.target.value)} placeholder="Search My Briefcase" type="search" value={text} /></label>
        {files.error ? <p className="is-alert" role="alert">Your Briefcase files could not be loaded. <button className="lw-link" onClick={files.reload} type="button">Try again</button></p>
          : files.loading ? <div aria-label="Loading files" className="lw-skeleton-rows" role="status">{[1, 2, 3].map((row) => <div key={row}><i /><span><b /><b /></span></div>)}</div>
            : !shown.length ? <EmptyState icon="folder_open" title={files.data.length ? 'No files match' : 'My Briefcase is empty'}>{files.data.length ? 'Try another word.' : 'Upload a new document instead.'}</EmptyState>
              : <ul className="cs-pick">{shown.map((file) => {
                const isLinked = linked.has(String(file.id))
                return <li key={file.id}><label><input checked={isLinked || chosen.includes(file.id)} disabled={isLinked || busy} onChange={() => toggle(file.id)} type="checkbox" /><span className="lw-file-icon"><Sym name={fileIcon(file.original_name)} size={20} /></span><span><b>{file.original_name}</b><small>{isLinked ? 'Already linked to this case' : joinDots(file.folder_name || 'My Briefcase', file.size_label, file.case_name && 'moves here from its case')}</small></span></label></li>
              })}</ul>}
      </> : <>
        {folders.data?.length > 1 && <label className="lx-field"><span>Folder</span><select onChange={(event) => setFolder(event.target.value)} value={folderId}>{folders.data.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}{entry.is_default ? ' (case folder)' : ''}</option>)}</select></label>}
        {(folders.error || (folders.data && !folders.data.length)) && <p className="is-alert" role="alert">This case’s folder could not be opened. <button className="lw-link" onClick={folders.reload} type="button">Try again</button></p>}
        <label className="cl-drop"><Sym name={upload ? fileIcon(upload.name) : 'upload_file'} size={28} /><b>{upload ? upload.name : 'Choose a file'}</b><small>{policy.help_text}</small><input accept={policy.accept} aria-label="Choose a file" onChange={(event) => { setUpload(event.target.files?.[0] || null); setError('') }} type="file" /></label>
      </>}
      {error && <p className="is-alert" role="alert">{error}</p>}
    </Dialog>
  )
}

function CaseDocuments({ item, refresh, say }) {
  const [dialog, setDialog] = useState(null)
  const files = useLoad(loadFiles)
  const documents = caseDocuments(item)
  const details = new Map((files.data || []).map((file) => [String(file.id), file]))
  const changed = () => { files.reload(); refresh() }

  const unlink = async (document) => {
    const id = document.briefcase_file_id
    await unlinkBriefcaseFileFromCase(id)
    // An uploaded file also has the case's own record of it, which would now
    // show up in the list again.
    try {
      const { documents: own = [] } = await fetchCase(item.id)
      const kept = own.filter(({ file }) => !(String(file).startsWith('/documents/') && String(file).endsWith(`/${id}`)))
      if (kept.length < own.length) await updateCase(item.id, { documents: kept.map(({ description, file }) => ({ description, file })), replace_documents: true })
    } catch { /* The file is unlinked; only its record stays. */ }
    changed()
    say('Document unlinked.', { label: 'Undo', run: () => linkBriefcaseFileToCase(id, item.id).then(() => { changed(); say('Document linked again.') }).catch((error) => say(error.message)) })
  }

  const add = <button className="lw-btn is-primary" onClick={() => setDialog({ type: 'add' })} type="button"><Sym name="add" size={20} />Add Document</button>
  return <>
    <TabHead detail={documents.length ? `${documents.length} linked · files stay in My Briefcase` : 'Files from My Briefcase that belong to this case'} title="Documents">{add}</TabHead>
    <section className="lw-card">
      {!documents.length ? <EmptyState action={add} icon="folder_open" title="No documents yet">Link files from My Briefcase, or upload a new one.</EmptyState> : <ul className="cs-list">{documents.map((document) => {
        const file = details.get(String(document.briefcase_file_id))
        const name = document.description || file?.original_name || String(document.file || 'Document').split('/').at(-1)
        const inApp = document.briefcase_file_id ? `/documents/${document.folder_id}/${document.briefcase_file_id}` : String(document.file).startsWith('/documents/') && document.file
        const view = <><Sym name="visibility" size={20} />View</>
        return (
          <li key={`${document.briefcase_file_id ? 'b' : 'd'}${document.id}`}>
            <span className="lw-file-icon"><Sym name={fileIcon(name)} size={20} /></span>
            <span className="cs-main"><b>{name}</b><small><Sym name="link" size={16} />{joinDots('Linked to this case', document.briefcase_file_id && 'From Briefcase', file?.size_label, file?.created_at && formatDate(file.created_at))}</small></span>
            <span className="cs-row-actions">
              {inApp ? <Link className="lw-btn is-text" to={inApp}>{view}</Link> : document.file && <a className="lw-btn is-text" href={resolveFileUrl(document.file)} rel="noreferrer" target="_blank">{view}</a>}
              {document.briefcase_file_id && <button className="lw-btn is-text" onClick={() => setDialog({ type: 'unlink', document, name })} type="button"><Sym name="link_off" size={20} />Unlink</button>}
            </span>
          </li>
        )
      })}</ul>}
    </section>
    {dialog?.type === 'add' && <AddDocument files={files} item={item} onClose={() => setDialog(null)} onDone={(message, stay) => { changed(); if (!stay) { setDialog(null); say(message) } }} />}
    {dialog?.type === 'unlink' && <Confirm busyLabel="Unlinking…" confirm="Unlink" onClose={() => setDialog(null)} run={() => unlink(dialog.document)} title="Unlink this document?">{dialog.name} will be removed from this case. The file stays in My Briefcase.</Confirm>}
  </>
}

export default CaseDocuments
