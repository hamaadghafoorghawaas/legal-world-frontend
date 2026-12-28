import { useState } from 'react'
import Dialog from '../../components/Dialog'
import Sym from '../../components/Sym'
import { uploadBriefcaseFiles } from '../../services/briefcaseService'
import { fetchLibraryRecordFile } from '../../services/libraryService'
import { folderContext } from '../../utils/folderLabels'
import { NewFolder } from '../briefcase/BriefcaseDialogs'
import { DuplicateFile, FolderIcon } from '../briefcase/BriefcaseParts'
import { folderTree, loadFolders } from '../briefcase/briefcaseData'
import { caseClient, fetchCase, fetchCaseFolders, fetchCases, recordCaseUpload } from '../case-management/caseData'
import { joinDots, useLoad } from '../clients/clientData'
import { niceFileName } from './libraryData'

/**
 * Copies a record's file into My Briefcase, or into a case's folder.
 *
 * It goes through the ordinary Briefcase upload, so the plan, size and
 * file-type rules are the ones every other upload follows. AI processing is
 * off: Lex AI already knows these records, and it would spend tokens.
 */
export default function SaveToDialog({ record, to, onClose, onDone }) {
  const toCase = to === 'case'
  const [text, setText] = useState('')
  const [target, setTarget] = useState(null)
  const [adding, setAdding] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [question, setQuestion] = useState(null)
  const folders = useLoad(loadFolders)
  const cases = useLoad(() => fetchCases(false), toCase)
  const list = toCase ? cases : folders

  const words = text.trim().toLowerCase()
  const rows = toCase
    ? (cases.data || []).map((item) => ({ id: item.id, name: item.name || item.case_no, detail: joinDots(item.case_no, caseClient(item)), depth: 0, item }))
    : folderTree(folders.data || []).map((folder) => ({ id: folder.id, name: folder.name, detail: folderContext(folder) || 'No case linked', depth: folder.depth, item: folder }))
  const shown = rows.filter((row) => !words || `${row.name} ${row.detail}`.toLowerCase().includes(words))
  // For a case this is any of its folders: which one is used is settled on save.
  const shared = target && (toCase
    ? (folders.data || []).some((folder) => String(folder.case) === String(target.id) && folder.share_with_client_portal)
    : target.item.share_with_client_portal)

  const upload = async (folderId, file) => {
    const body = new FormData()
    body.append('folder', folderId)
    body.append('files', file)
    for (const field of ['run_ocr', 'create_ai_summary', 'extract_dates_and_parties']) body.append(field, 'false')
    try {
      return await uploadBriefcaseFiles(body)
    } catch (reason) {
      if (reason.status !== 409) throw reason
      const answer = await new Promise((resolve) => setQuestion({ name: file.name, answer: resolve }))
      setQuestion(null)
      if (!answer) return null
      body.set('on_duplicate', answer)
      return uploadBriefcaseFiles(body)
    }
  }

  const save = async () => {
    if (busy || !target) return
    setBusy(true)
    setError('')
    try {
      const caseFolders = toCase ? await fetchCaseFolders(target.id) : []
      const folderId = toCase ? (caseFolders.find((folder) => folder.is_default) || caseFolders[0])?.id : target.id
      if (!folderId) throw new Error('This case has no folder to save into.')
      const blob = await fetchLibraryRecordFile(record.id, { download: true })
      const result = await upload(folderId, new File([blob], niceFileName(record), { type: blob.type }))
      if (!result) { setBusy(false); return }
      if (toCase) {
        try { await recordCaseUpload(await fetchCase(target.id), result, folderId) } catch { /* The file itself is already in the case's folder. */ }
      }
      onDone({ text: `“${record.title}” saved to ${target.name}.` })
    } catch (reason) {
      setError(reason.message || 'The file could not be saved. Try again.')
      setBusy(false)
    }
  }

  if (adding) return <NewFolder onClose={() => setAdding(false)} onDone={(folder) => { folders.reload(); setTarget({ id: folder.id, name: folder.name, item: folder }); setText(''); setAdding(false) }} />
  const noun = toCase ? 'case' : 'folder'
  return (
    <>
      <Dialog
        busy={busy} onClose={onClose} onSubmit={save} title={toCase ? 'Save to case' : 'Save to briefcase'}
        footer={<>{!toCase && <button className="lw-btn is-text bf-left" disabled={busy} onClick={() => setAdding(true)} type="button"><Sym name="create_new_folder" size={20} />New folder</button>}<button className="lw-btn is-primary" disabled={busy || !target} type="submit">{busy ? 'Saving…' : 'Save here'}</button></>}
      >
        <small><bdi>{niceFileName(record)}</bdi></small>
        <label className="cl-search cs-wide-search"><Sym name="search" size={20} /><input aria-label={`Search ${noun}s`} onChange={(event) => setText(event.target.value)} placeholder={`Search ${noun}s`} type="search" value={text} /></label>
        {list.error ? <p className="is-alert" role="alert">Your {noun}s could not be loaded. <button className="lw-link" onClick={list.reload} type="button">Try again</button></p>
          : list.loading ? <div aria-label={`Loading ${noun}s`} className="lw-skeleton-rows" role="status">{[1, 2, 3].map((row) => <div key={row}><i /><span><b /><b /></span></div>)}</div>
            : <ul className="bf-folders">{shown.map((row) => {
              const on = target?.id === row.id
              return <li key={row.id} style={{ paddingLeft: words ? 0 : row.depth * 20 }}><button aria-pressed={on} disabled={busy} onClick={() => setTarget(row)} type="button">{toCase ? <span className="lw-file-icon"><Sym name="work" size={20} /></span> : <FolderIcon folder={row.item} />}<span><b>{row.name}</b><small>{row.detail}</small></span>{on && <Sym name="check" size={20} />}</button></li>
            })}{!shown.length && <li><p>{rows.length ? `No ${noun} matches.` : toCase ? 'You have no open cases yet.' : 'You have no folders yet. Create one to save into.'}</p></li>}</ul>}
        {shared && <p className="bf-warning"><Sym name="warning" size={20} />{toCase ? 'A folder of this case is shared with the client, who may see this file too.' : 'This folder is shared with a client, who will see this file too.'}</p>}
        {error && <p className="is-alert" role="alert">{error}</p>}
      </Dialog>
      <DuplicateFile question={question} />
    </>
  )
}
