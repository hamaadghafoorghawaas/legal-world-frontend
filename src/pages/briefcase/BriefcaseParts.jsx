import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Dialog from '../../components/Dialog'
import Sym from '../../components/Sym'
import { formatFileSize } from '../../utils/uploadPolicy'
import { joinDots, plural } from '../clients/clientData'
import { PillSelect } from '../clients/ClientParts'
import { accessOf, fileKind, PAGE_SIZES } from './briefcaseData'
import useDrop from './useDrop'

export function Access({ item }) {
  const access = accessOf(item)
  return <span className="bf-access" title={access.help}><Sym name={access.icon} size={18} />{access.label}</span>
}

/** "ai" is what folderAi() or fileAi() returns. */
export function AiChip({ ai }) {
  return <span className={`lw-chip ${ai.tone ? `tone-${ai.tone}` : ''}`} title={ai.help}><Sym name={ai.icon} size={16} />{ai.label}</span>
}

export function FolderIcon({ folder }) {
  return <span className={`lw-file-icon bf-folder-icon is-${String(folder.label_color || 'Purple').toLowerCase()}`}><Sym name={folder.share_with_client_portal ? 'folder_shared' : 'folder'} size={20} /></span>
}

export function FileIcon({ name }) {
  return <span className="lw-file-icon"><Sym name={fileKind(name).icon} size={20} /></span>
}

/** Closes on Escape and on a click outside. */
function usePopover() {
  const [open, setOpen] = useState(false)
  const root = useRef(null)
  useEffect(() => {
    if (!open) return undefined
    const close = (event) => {
      if (event.type === 'keydown' ? event.key === 'Escape' : !root.current?.contains(event.target)) {
        setOpen(false)
        if (event.type === 'keydown') root.current?.querySelector('button')?.focus()
      }
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])
  return { open, setOpen, root }
}

/** A filter pill with check boxes; the choice is used after "Apply". Options: values or [value, label] pairs; "render" draws one another way. */
export function FilterMenu({ label, title = label, options, value, onChange, render }) {
  const { open, setOpen, root } = usePopover()
  const [draft, setDraft] = useState([])
  const pairs = options.map((option) => (Array.isArray(option) ? option : [option, option]))
  const names = pairs.filter(([key]) => value.includes(key)).map(([, text]) => text)
  return (
    <div className="lw-menu bf-filter" ref={root}>
      <button aria-expanded={open} className={value.length ? 'is-set' : undefined} onClick={() => { setDraft(value); setOpen(!open) }} type="button">
        <span>{label}{names.length > 0 && `: ${names.length > 2 ? `${names.length} chosen` : names.join(', ')}`}</span><Sym name="arrow_drop_down" size={20} />
      </button>
      {open && <div aria-label={title} className="lw-pop" role="group">
        <b>{title}</b>
        <div className="bf-options">{pairs.length ? pairs.map(([key, text]) => <label className="cl-check" key={key}><input checked={draft.includes(key)} onChange={() => setDraft(draft.includes(key) ? draft.filter((item) => item !== key) : [...draft, key])} type="checkbox" />{render ? render(key) : text}</label>) : <p>Nothing to choose from yet.</p>}</div>
        <footer>
          <button className="lw-btn is-text" onClick={() => { onChange([]); setOpen(false) }} type="button">Clear</button>
          <button className="lw-btn is-primary" onClick={() => { onChange(draft); setOpen(false) }} type="button">Apply</button>
        </footer>
      </div>}
    </div>
  )
}

const AI_HELP = [
  ['Indexed', 'Lex AI has read every file and can cite it in answers.'],
  ['Indexing', 'Files are being read right now. Usually ready within a few minutes.'],
  ['Partly indexed', 'Some files are ready. Indexing is off for the others.'],
  ['Failed', 'A file could not be read (scanned or locked). Open the folder to retry.'],
  ['Not indexed', 'Indexing is off for these files. Lex AI will not search them.'],
]
export function AiHelp() {
  const { open, setOpen, root } = usePopover()
  return (
    <span className="lw-menu bf-help" ref={root}>
      <button aria-expanded={open} aria-label="What does AI status mean?" onClick={() => setOpen(!open)} type="button"><Sym name="info" size={16} /></button>
      {open && <span className="bf-tip" role="note"><b>What does AI status mean?</b>{AI_HELP.map(([name, text]) => <span key={name}><b>{name}</b> {text}</span>)}</span>}
    </span>
  )
}

export function Pager({ count, at, pages, size, onPage, onSize }) {
  return (
    <footer className="cl-pager">
      <label>Rows per page<PillSelect label="Rows per page" onChange={(value) => onSize(Number(value))} options={PAGE_SIZES.map((value) => [value, String(value)])} value={size} /></label>
      <span role="status">{(at - 1) * size + 1}–{Math.min(at * size, count)} of {count}</span>
      <button aria-label="Previous page" className="lw-icon-btn" disabled={at <= 1} onClick={() => onPage(at - 1)} type="button"><Sym name="chevron_left" /></button>
      <button aria-label="Next page" className="lw-icon-btn" disabled={at >= pages} onClick={() => onPage(at + 1)} type="button"><Sym name="chevron_right" /></button>
    </footer>
  )
}

/** Dashboard-style breadcrumb with any number of steps: [label, to] pairs, then the page itself. */
export function Path({ steps, children }) {
  return <nav aria-label="Breadcrumb" className="cl-crumbs">{steps.map(([label, to]) => <span key={to}><Link to={to}>{label}</Link><Sym name="chevron_right" size={16} /></span>)}<span aria-current="page">{children}</span></nav>
}

export function DropZone({ policy, onFiles, disabled }) {
  const input = useRef(null)
  const { over, props } = useDrop((files) => { if (!disabled) onFiles(files) })
  return (
    <div className={`bf-drop ${over ? 'is-over' : ''}`} {...props}>
      <span><Sym name={over ? 'download' : 'upload_file'} /></span>
      <b>{over ? `Drop to add ${plural(over, 'file')}` : 'Drag and drop files here'}</b>
      {!over && <><small>or</small><button className="lw-btn is-outline" disabled={disabled} onClick={() => input.current.click()} type="button"><Sym name="folder_open" size={20} />Browse files</button></>}
      <small>{policy.help_text}</small>
      <input accept={policy.accept} aria-label="Choose files" hidden multiple onChange={(event) => { onFiles([...event.target.files]); event.target.value = '' }} ref={input} type="file" />
    </div>
  )
}

function uploadText({ status, progress, file, error }) {
  if (status === 'done') return joinDots(formatFileSize(file.size), 'Uploaded')
  if (status === 'uploading') return progress >= 100 ? 'Saving, and reading it for Lex AI…' : `${formatFileSize((file.size * progress) / 100)} of ${formatFileSize(file.size)} · ${progress}%`
  if (status === 'waiting') return joinDots(formatFileSize(file.size), 'Waiting…')
  return error
}

export function UploadRows({ uploads, idleText = 'Waiting…', onRetry }) {
  const { rows, clearDone, remove, busy } = uploads
  const done = rows.filter((row) => row.status === 'done').length
  return (
    <div className="bf-uploads">
      <header><b>{joinDots(plural(rows.length, 'file'), done > 0 && `${done} uploaded`)}</b>{done > 0 && <button className="lw-link" onClick={clearDone} type="button">Clear finished</button>}</header>
      <ul aria-live="polite">{rows.map((row) => {
        const bad = ['failed', 'refused'].includes(row.status)
        return (
          <li className={bad ? 'is-failed' : undefined} key={row.id}>
            <FileIcon name={row.file.name} />
            <span><b>{row.file.name}</b><small className={bad ? 'is-alert' : undefined}>{row.status === 'waiting' && !busy ? joinDots(formatFileSize(row.file.size), idleText) : uploadText(row)}</small>
              {row.status === 'uploading' && <span aria-label={`Upload of ${row.file.name}`} aria-valuemax="100" aria-valuemin="0" aria-valuenow={row.progress} className="bf-bar" role="progressbar"><i style={{ width: `${row.progress}%` }} /></span>}
            </span>
            {row.status === 'failed' && <button aria-label={`Retry ${row.file.name}`} className="lw-icon-btn" onClick={() => onRetry(row.id)} title="Retry" type="button"><Sym name="refresh" size={20} /></button>}
            {row.status === 'done' ? <Sym className="is-good" name="check_circle" size={20} /> : <button aria-label={`${row.status === 'uploading' ? 'Cancel' : 'Remove'} ${row.file.name}`} className="lw-icon-btn" onClick={() => remove(row.id)} title={row.status === 'uploading' ? 'Cancel' : 'Remove'} type="button"><Sym name="close" size={20} /></button>}
          </li>
        )
      })}</ul>
    </div>
  )
}

/** Shown while an upload waits for an answer about a name that is already taken. */
export function DuplicateFile({ question }) {
  if (!question) return null
  return (
    <Dialog cancelLabel="Skip file" className="is-small" footer={<><button className="lw-btn is-outline" onClick={() => question.answer('keep_both')} type="button">Keep both</button><button className="lw-btn is-primary" type="submit">New version</button></>} onClose={() => question.answer('')} onSubmit={() => question.answer('new_version')} title="This file is already here">
      <p>“{question.name}” is already in this folder. Save it as a new version of that file, or keep both?</p>
    </Dialog>
  )
}
