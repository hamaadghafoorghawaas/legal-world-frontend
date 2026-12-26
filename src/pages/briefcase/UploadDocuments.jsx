import { useMemo, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import Sym from '../../components/Sym'
import { fetchClient } from '../../services/clientService'
import { DOCUMENT_TYPES, parseTags } from '../../utils/documentTypes'
import { folderContext, folderOptionLabel } from '../../utils/folderLabels'
import { useUploadPolicy } from '../../utils/uploadPolicy'
import { fetchCases } from '../case-management/caseData'
import { Snack } from '../case-management/CaseParts'
import { joinDots, plural, useLoad } from '../clients/clientData'
import { GuideLink } from '../clients/ClientParts'
import { NewFolder } from './BriefcaseDialogs'
import { FOLDER_TYPES, folderTree, loadFolders, loadFolderTypes } from './briefcaseData'
import { DropZone, DuplicateFile, Path, UploadRows } from './BriefcaseParts'
import useUploads from './useUploads'

const TAG_LIMIT = 255

function TagInput({ value, onChange, disabled }) {
  const [text, setText] = useState('')
  const add = (words) => {
    const next = parseTags([...value, words].join(','))
    setText('')
    if (next.join(', ').length <= TAG_LIMIT) onChange(next)
  }
  return (
    <div className="cl-field"><span id="tags-label">Tags</span>
      <div className="cl-control bf-tag-input">
        {value.map((tag) => <span className="lw-chip" key={tag}>{tag}<button aria-label={`Remove tag ${tag}`} disabled={disabled} onClick={() => onChange(value.filter((other) => other !== tag))} type="button"><Sym name="close" size={14} /></button></span>)}
        <input
          aria-labelledby="tags-label" disabled={disabled} maxLength="60" onBlur={() => text.trim() && add(text)} placeholder="Add a tag…" value={text}
          onChange={(event) => (event.target.value.includes(',') ? add(event.target.value) : setText(event.target.value))}
          onKeyDown={(event) => {
            if (event.key === 'Enter') { event.preventDefault(); if (text.trim()) add(text) }
            if (event.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1))
          }}
        />
      </div>
      <small>Press Enter after each tag. Tags make files easier to find.</small>
    </div>
  )
}

function UploadDocuments() {
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  // Opened from a client's page: files must go into one of that client's folders.
  const clientId = params.get('clientId') || ''
  const policy = useUploadPolicy()
  const uploads = useUploads()
  const [chosen, setChosen] = useState(params.get('folder') || params.get('selectedFolder') || '')
  const [type, setType] = useState(params.get('documentType') || '')
  const [ownType, setOwnType] = useState(null)
  const [tags, setTags] = useState(() => parseTags(params.get('tags')))
  const [share, setShare] = useState(false)
  const [needsFolder, setNeedsFolder] = useState(false)
  const [adding, setAdding] = useState(false)
  const [snack, setSnack] = useState(null)

  const folders = useLoad(() => loadFolders(clientId ? { client: clientId } : undefined))
  const ownTypes = useLoad(loadFolderTypes)
  const client = useLoad(() => fetchClient(clientId), Boolean(clientId))
  const cases = useLoad(() => fetchCases(false))

  const places = useMemo(() => folderTree((folders.data || []).filter((folder) => !clientId || String(folder.client ?? '') === clientId)), [clientId, folders.data])
  const folder = places.find((item) => String(item.id) === String(chosen))
  const { rows, busy } = uploads
  const waiting = rows.filter((row) => row.status === 'waiting').length
  const done = rows.filter((row) => row.status === 'done').length
  const failed = rows.length - waiting - done - rows.filter((row) => row.status === 'uploading').length
  const clientName = client.data?.display_name || client.data?.name || client.data?.full_name || ''
  const caseOptions = (cases.data || []).filter((item) => !clientId || String(item.client?.id || item.client || '') === clientId)
  const back = clientId ? `/clients/${clientId}` : folder && params.get('folder') ? `/documents/${folder.id}` : '/documents'

  const save = async () => {
    if (busy) return
    if (!folder) { setNeedsFolder(true); document.querySelector('[name="folder"]')?.focus(); return }
    const saved = await uploads.start({
      folder: folder.id, document_type: (ownType ?? type).trim(), tags: tags.join(', '),
      run_ocr: 'true', create_ai_summary: 'true', share_with_client_portal: String(share),
    })
    if (!saved.length) return
    folders.reload()
    const read = saved.every((file) => file.ai_processing_status === 'Completed')
    setSnack({ text: joinDots(`${plural(saved.length, 'document')} saved to ${folder.name}`, read && 'Ready for Lex AI'), action: { label: 'Open folder', run: () => navigate(`/documents/${folder.id}`) } })
  }

  const status = busy ? ['progress_activity', `${done} of ${rows.length} uploaded. Keep this page open`]
    : !rows.length ? ['info', 'Add at least one file']
      : waiting ? (folder ? ['check_circle', `${plural(waiting, 'file')} ready to save`] : ['error', 'Choose a folder to save'])
        : failed ? ['error', `${plural(failed, 'file')} not uploaded`] : ['check_circle', 'Saved']

  return (
    <section aria-label="Upload documents" className="lw-dash cl-page cl-add bf-page">
      <header className="cl-head">
        <div><Path steps={clientId ? [['Clients', '/clients'], [clientName || 'Client', `/clients/${clientId}`]] : [['My Briefcase', '/documents']]}>Upload Documents</Path><h1>Upload Documents</h1><p>{clientId ? `Add files to one of ${clientName || 'this client'}’s folders.` : 'Add files to a folder. Lex AI indexes them so you can ask questions with sources.'}</p></div>
        <div className="cl-actions"><GuideLink /></div>
      </header>

      <div className="cl-form-grid bf-upload">
        <section className="lw-card">
          <h2>Files</h2>
          <DropZone onFiles={(files) => uploads.add(files, policy)} policy={policy} />
          {rows.length > 0 && <UploadRows idleText="Ready to save" onRetry={(id) => { uploads.retry(id); save() }} uploads={uploads} />}
        </section>

        <form className="lw-card bf-details" id="upload-form" noValidate onSubmit={(event) => { event.preventDefault(); save() }}>
          <header><h2>Details</h2><p>Applies to every file in this upload. Fields marked * are required.</p></header>
          <div className={`cl-field ${needsFolder && !folder ? 'has-error' : ''}`}>
            <label className="cl-field"><span>Folder *</span><div className="cl-control"><select aria-invalid={needsFolder && !folder} disabled={busy} name="folder" onChange={(event) => { setChosen(event.target.value); setNeedsFolder(false) }} value={folder ? String(folder.id) : ''}><option value="">{folders.loading ? 'Loading folders…' : places.length ? 'Select a folder' : clientId ? 'No folders for this client yet' : 'No folders yet'}</option>{places.map((item) => <option key={item.id} value={item.id}>{'— '.repeat(item.depth)}{folderOptionLabel(item)}</option>)}</select></div></label>
            <small role={needsFolder && !folder ? 'alert' : undefined}>{needsFolder && !folder ? 'Choose a folder for these files' : folders.error ? 'Your folders could not be loaded. Reload the page to try again.' : folder ? folderContext(folder) || 'This folder has no client or case' : 'Files take the client and case of their folder'}</small>
            <button className="lw-link bf-add" disabled={busy} onClick={() => setAdding(true)} type="button"><Sym name="create_new_folder" size={18} />Create new folder</button>
          </div>
          <div className="cl-field">
            <label className="cl-field"><span>Document Type</span><div className="cl-control">{ownType === null
              ? <select disabled={busy} onChange={(event) => (event.target.value === '+' ? setOwnType('') : setType(event.target.value))} value={type}><option value="">Not set</option>{[...new Set([...DOCUMENT_TYPES, type].filter(Boolean))].map((item) => <option key={item}>{item}</option>)}<option value="+">+ Add document type…</option></select>
              : <input autoFocus disabled={busy} maxLength="40" onChange={(event) => setOwnType(event.target.value)} placeholder="e.g. Medical report" value={ownType} />}</div></label>
            {ownType !== null && <button className="lw-link bf-add" disabled={busy} onClick={() => setOwnType(null)} type="button"><Sym name="list" size={18} />Choose from the list</button>}
          </div>
          <TagInput disabled={busy} onChange={setTags} value={tags} />
          <label className="bf-switch is-tonal"><span><b>Share with client</b><small>Each file gets a client link you can copy from its folder. Nothing is sent for you.</small></span><input checked={share} disabled={busy} onChange={(event) => setShare(event.target.checked)} role="switch" type="checkbox" /></label>
          <p className="bf-note"><Sym name="auto_awesome" size={18} />Files are indexed for Lex AI while they are saved. Large files can take a little longer.</p>
        </form>
      </div>

      <footer className="cl-savebar">
        <button className="lw-btn is-text" onClick={() => navigate(back, { state: location.state })} type="button">{done && !waiting && !busy ? 'Close' : 'Cancel'}</button>
        <span role="status"><Sym className={busy ? 'lw-spin' : ''} name={status[0]} size={18} />{status[1]}</span>
        <button className="lw-btn is-primary" disabled={busy || !waiting} form="upload-form" type="submit"><Sym name="check" size={20} />{busy ? 'Saving…' : 'Save Documents'}</button>
      </footer>

      {adding && <NewFolder cases={caseOptions} defaults={{ client: clientId }} onClose={() => setAdding(false)} onDone={(created) => { folders.reload(); setChosen(String(created.id)); setNeedsFolder(false); setAdding(false) }} submitLabel="Create and select" types={[...FOLDER_TYPES, ...(ownTypes.data || []).map((item) => item.name)]} />}
      <DuplicateFile question={uploads.question} />
      <Snack onClose={() => setSnack(null)} snack={snack} />
    </section>
  )
}

export default UploadDocuments
