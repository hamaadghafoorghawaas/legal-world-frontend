import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Sym from '../../components/Sym'
import { fetchBriefcaseFileActivity, fetchBriefcaseFileBlob, fetchBriefcaseFileVersions, openBriefcaseFile, saveBriefcaseBlob, uploadBriefcaseFileVersion } from '../../services/briefcaseService'
import { formatDate, formatDateTime } from '../../utils/datePreferences'
import { parseTags } from '../../utils/documentTypes'
import { useUploadPolicy } from '../../utils/uploadPolicy'
import { joinDots, useLoad } from '../clients/clientData'
import { Timeline } from '../clients/ClientParts'
import { accessOf, asList, extensionOf, fileAi, fileKind, lexState } from './briefcaseData'
import { AiChip, FileIcon } from './BriefcaseParts'

const MIME = { '.pdf': 'application/pdf', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.txt': 'text/plain', '.csv': 'text/plain' }

// Most phones cannot draw a PDF inside a page; they say so here.
const viewOf = (name) => {
  const type = MIME[extensionOf(name)] || ''
  if (type === 'application/pdf') return navigator.pdfViewerEnabled === false ? '' : 'pdf'
  return type.startsWith('image/') ? 'image' : type ? 'text' : ''
}

/** The file itself, read with the user's own sign-in. */
function FileView({ file, version, onBlob, onOpen }) {
  const name = version?.original_name || file.original_name
  const view = viewOf(name)
  const [state, setState] = useState({ progress: 0 })
  const report = useRef(onBlob)
  useEffect(() => { report.current = onBlob })
  useEffect(() => {
    const controller = new AbortController()
    let url = ''
    fetchBriefcaseFileBlob(file.id, { versionId: version?.id, signal: controller.signal, onProgress: (progress) => setState((current) => ({ ...current, progress })) })
      .then(async (data) => {
        const type = MIME[extensionOf(name)]
        const blob = type ? new Blob([data], { type }) : data
        const text = view === 'text' ? await blob.text() : ''
        if (controller.signal.aborted) return
        if (view === 'pdf' || view === 'image') url = URL.createObjectURL(blob)
        setState({ url, text, ready: true })
        report.current(blob)
      })
      .catch((error) => { if (error.name !== 'AbortError') setState({ error: error.message }) })
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [file.id, name, version?.id, view])

  if (state.error) return <div className="bf-view is-message" role="alert"><Sym name="cloud_off" size={32} /><p>{state.error}</p></div>
  if (!state.ready) return <div className="bf-view is-message" role="status"><Sym className="lw-spin" name="progress_activity" size={28} /><p>Loading the file…{state.progress > 0 && state.progress < 100 && ` ${state.progress}%`}</p></div>
  if (view === 'pdf') return <iframe className="bf-view" src={`${state.url}#navpanes=0&view=FitH`} title={name} />
  if (view === 'image') return <div className="bf-view"><img alt={name} src={state.url} /></div>
  if (view === 'text') return <pre className="bf-view">{state.text}</pre>
  return <div className="bf-view is-message"><Sym name={fileKind(name).icon} size={32} /><p>{extensionOf(name) === '.pdf' ? 'This browser cannot show a PDF here.' : `${fileKind(name).label} files cannot be shown here.`}</p><button className="lw-btn is-outline" onClick={onOpen} type="button"><Sym name="open_in_new" size={20} />Open in new tab</button></div>
}

/** The panel on the right with the file, what Lex AI read in it, and its details. */
function FilePreview({ file, folder, section, onClose, onRename, onMove, onShare, onIndex, onChanged }) {
  const navigate = useNavigate()
  const panel = useRef(null)
  const input = useRef(null)
  const policy = useUploadPolicy()
  const [blob, setBlob] = useState(null)
  const [version, setVersion] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const versions = useLoad(() => fetchBriefcaseFileVersions(file.id).then(asList))
  const activity = useLoad(() => fetchBriefcaseFileActivity(file.id).then(asList))
  const name = version?.original_name || file.original_name
  const access = accessOf(file)
  const tags = parseTags(file.tags)

  const closing = useRef(onClose)
  useEffect(() => { closing.current = onClose })
  useEffect(() => {
    const opener = document.activeElement
    panel.current.querySelector('button')?.focus()
    const onKey = (event) => {
      // A dialog opened from this panel takes the keys while it is there.
      if (document.querySelector('.lx-dialog')) return
      if (event.key === 'Escape') closing.current()
      if (event.key !== 'Tab') return
      const items = [...panel.current.querySelectorAll('button:not(:disabled), a, summary, iframe')].filter((item) => item.getClientRects().length)
      const edge = event.shiftKey ? items[0] : items.at(-1)
      if (document.activeElement !== edge && panel.current.contains(document.activeElement)) return
      event.preventDefault()
      ;(event.shiftKey ? items.at(-1) : items[0])?.focus()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      opener?.focus?.({ preventScroll: true })
    }
  }, [])

  const open = () => openBriefcaseFile(file, version ? { versionId: version.id, name } : {}).catch((reason) => setError(reason.message))
  const run = async (key, work) => {
    setBusy(key)
    setError('')
    try { await work() } catch (reason) { setError(reason.message) }
    setBusy('')
  }
  const addVersion = (chosen) => chosen && run('version', async () => {
    const updated = await uploadBriefcaseFileVersion(file.id, chosen)
    setBlob(null)
    setVersion(null)
    versions.reload()
    activity.reload()
    onChanged(updated)
  })

  const facts = [
    ['Document type', file.document_type || 'Not set'],
    ['Folder', folder?.name || file.folder_name],
    ['Linked case', folder?.linked_case || file.case_name || 'No case linked'],
    ['Client', folder?.client_name || file.client_name || 'No client linked'],
    ['Uploaded', `${formatDate(file.created_at)}${file.uploaded_by_name ? ` by ${file.uploaded_by_name}` : ''}`],
    ['Access', access.label + (access.key === 'shared' && file.share_expires_at ? ` until ${formatDate(file.share_expires_at)}` : '')],
    ['Tags', tags.length > 0 && <span className="bf-tags">{tags.map((tag) => <span className="lw-chip" key={tag}>{tag}</span>)}</span>],
  ].filter(([, value]) => value)
  const number = (versions.data?.length || 0) + 1

  return (
    <div className="lx-scrim bf-side" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }} role="presentation">
      <section aria-label={`Preview of ${file.original_name}`} aria-modal="true" className="bf-preview" ref={panel} role="dialog">
        <header>
          <FileIcon name={name} />
          <div><h2 title={name}>{name}</h2><small>{joinDots(fileKind(name).label, version?.size_label || file.size_label, version ? 'Older version' : `Changed ${formatDate(file.updated_at)}`)}</small></div>
          <button aria-label="Download" className="lw-icon-btn" disabled={!blob} onClick={() => saveBriefcaseBlob(blob, name)} title="Download" type="button"><Sym name="download" size={20} /></button>
          <button aria-label="Open in new tab" className="lw-icon-btn" onClick={open} title="Open in new tab" type="button"><Sym name="open_in_new" size={20} /></button>
          <button aria-label="Close preview" className="lw-icon-btn" onClick={onClose} type="button"><Sym name="close" /></button>
        </header>
        <div className="bf-preview-body">
          {error && <p className="is-alert" role="alert">{error}</p>}
          {version && <p className="bf-warning"><Sym name="history" size={20} />You are looking at an older version.<button className="lw-link" onClick={() => { setBlob(null); setVersion(null) }} type="button">Show current</button></p>}
          <FileView file={file} key={`${file.id}-${version?.id || file.updated_at}`} onBlob={setBlob} onOpen={open} version={version} />

          <section className="bf-summary">
            <header><h3><Sym name="auto_awesome" size={20} />Lex AI summary</h3><AiChip ai={fileAi(file)} /></header>
            {file.ai_summary ? <p>{file.ai_summary}</p> : <p>{fileAi(file).help}</p>}
            {file.extracted_dates?.length > 0 && <><h4>Dates</h4><ul>{file.extracted_dates.map((item, index) => <li key={index}><b>{item.date}</b>{item.context && ` · ${item.context}`}</li>)}</ul></>}
            {file.extracted_parties?.length > 0 && <><h4>People and parties</h4><ul>{file.extracted_parties.map((item, index) => <li key={index}><b>{item.name}</b>{item.role && ` · ${item.role}`}</li>)}</ul></>}
            <div>
              <button className="lw-btn is-tonal" onClick={() => navigate('/ask-lex-ai', lexState(file))} type="button"><Sym name="auto_awesome" size={20} />Ask about this file</button>
              {['Failed', 'Not requested'].includes(file.ai_processing_status) && <button className="lw-btn is-outline" disabled={Boolean(busy)} onClick={() => run('index', () => onIndex(file))} type="button"><Sym className={busy === 'index' ? 'lw-spin' : ''} name={busy === 'index' ? 'progress_activity' : 'refresh'} size={20} />{busy === 'index' ? 'Reading…' : file.ai_processing_status === 'Failed' ? 'Retry' : 'Index this file'}</button>}
            </div>
          </section>

          <h3>Details</h3>
          <dl className="bf-facts">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>

          <details open={section === 'versions'}>
            <summary><Sym name="history" size={20} />Versions<small>{versions.data ? number : ''}</small><Sym name="expand_more" size={20} /></summary>
            {versions.error && <p className="is-alert">The versions could not be loaded. <button className="lw-link" onClick={versions.reload} type="button">Try again</button></p>}
            <ul className="bf-versions">
              <li><span><b>Version {number} · Current</b><small>{joinDots(file.original_name, file.size_label)}</small></span></li>
              {(versions.data || []).map((item, index) => <li key={item.id}><span><b>Version {number - 1 - index}</b><small>{joinDots(item.original_name, formatDate(item.created_at), item.size_label)}</small></span><button className="lw-btn is-text" disabled={version?.id === item.id} onClick={() => { setBlob(null); setVersion(item); panel.current.querySelector('.bf-preview-body').scrollTo({ top: 0 }) }} type="button">View</button></li>)}
            </ul>
            <button className="lw-btn is-outline" disabled={Boolean(busy)} onClick={() => input.current.click()} type="button"><Sym className={busy === 'version' ? 'lw-spin' : ''} name={busy === 'version' ? 'progress_activity' : 'upload_file'} size={20} />{busy === 'version' ? 'Uploading…' : 'Upload new version'}</button>
            <input accept={policy.accept} aria-label="Choose the new version" hidden onChange={(event) => { addVersion(event.target.files[0]); event.target.value = '' }} ref={input} type="file" />
          </details>

          <details>
            <summary><Sym name="schedule" size={20} />Activity<Sym name="expand_more" size={20} /></summary>
            {activity.error ? <p className="is-alert">The activity could not be loaded.</p> : activity.data?.length ? <Timeline items={activity.data.map((item) => ({ key: item.id, icon: 'history', title: item.title, body: item.detail, meta: joinDots(item.actor_name || 'System', formatDateTime(item.created_at)) }))} /> : <p>{activity.loading ? 'Loading…' : 'Nothing recorded yet.'}</p>}
          </details>
        </div>
        <footer>
          <button className="lw-btn is-text" onClick={() => onRename(file)} type="button"><Sym name="edit" size={20} />Rename</button>
          <button className="lw-btn is-outline" onClick={() => onMove(file)} type="button"><Sym name="drive_file_move" size={20} />Move</button>
          <button className="lw-btn is-primary" onClick={() => onShare(file)} type="button"><Sym name="share" size={20} />Share</button>
        </footer>
      </section>
    </div>
  )
}

export default FilePreview
