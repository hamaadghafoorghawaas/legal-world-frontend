import { useState } from 'react'
import Dialog from '../../components/Dialog'
import Sym from '../../components/Sym'
import { createBriefcaseFolder, createBriefcaseFolderType, deleteBriefcaseFolderType, moveBriefcaseFile, renameBriefcaseFolder, renameBriefcaseFolderType, updateBriefcaseFile, updateBriefcaseFolder } from '../../services/briefcaseService'
import { formatDate } from '../../utils/datePreferences'
import { duplicateFolderWarning, folderContext } from '../../utils/folderLabels'
import { Confirm } from '../case-management/CaseParts'
import { joinDots, plural, useLoad } from '../clients/clientData'
import { accessOf, copyText, extensionOf, FOLDER_TYPES, folderTree, loadFolders } from './briefcaseData'
import { FolderIcon } from './BriefcaseParts'

const firstMessage = (value) => (Array.isArray(value) ? value[0] : value)

/** Runs one save at a time and keeps its error. */
function useSave() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const save = async (work) => {
    if (busy) return
    setBusy(true)
    setError('')
    try { await work() } catch (reason) { setError(reason.message || 'Something went wrong. Try again.') }
    setBusy(false)
  }
  return { busy, error, setError, save }
}

const Problem = ({ children }) => (children ? <p className="is-alert" role="alert">{children}</p> : null)

export function RenameFile({ file, onClose, onDone }) {
  const extension = extensionOf(file.original_name)
  const [name, setName] = useState(() => (extension ? file.original_name.trim().slice(0, -extension.length) : file.original_name))
  const { busy, error, setError, save } = useSave()
  const submit = () => {
    if (!name.trim()) { setError('Enter a file name.'); return }
    // A typed extension is not doubled.
    const base = extension && name.trim().toLowerCase().endsWith(extension) ? name.trim().slice(0, -extension.length) : name.trim()
    save(async () => {
      try {
        onDone(await updateBriefcaseFile(file.id, { original_name: `${base}${extension}` }))
      } catch (reason) {
        throw new Error(firstMessage(reason.data?.original_name) || reason.message, { cause: reason })
      }
    })
  }
  return (
    <Dialog busy={busy} className="is-small" footer={<button className="lw-btn is-primary" disabled={busy} type="submit">{busy ? 'Saving…' : 'Rename'}</button>} onClose={onClose} onSubmit={submit} title="Rename file">
      <label className="lx-field"><span>File name</span><input maxLength={Math.max(20, 250 - extension.length)} onChange={(event) => { setName(event.target.value); setError('') }} onFocus={(event) => event.target.select()} value={name} />{extension && <small>The {extension} extension stays the same.</small>}</label>
      <Problem>{error}</Problem>
    </Dialog>
  )
}

export function RenameFolder({ folder, onClose, onDone }) {
  const [name, setName] = useState(folder.name)
  const [warning, setWarning] = useState('')
  const { busy, error, setError, save } = useSave()
  const submit = () => {
    if (!name.trim()) { setError('Enter a folder name.'); return }
    if (name.trim() === folder.name) { onClose(); return }
    save(async () => {
      try {
        onDone(await renameBriefcaseFolder(folder.id, name.trim(), { allowDuplicateName: Boolean(warning) }))
      } catch (reason) {
        const duplicate = duplicateFolderWarning(reason)
        if (!duplicate) throw reason
        setWarning(duplicate)
      }
    })
  }
  return (
    <Dialog busy={busy} className="is-small" footer={<button className="lw-btn is-primary" disabled={busy} type="submit">{busy ? 'Saving…' : warning ? 'Rename anyway' : 'Rename'}</button>} onClose={onClose} onSubmit={submit} title="Rename folder">
      <label className="lx-field"><span>Folder name</span><input maxLength="180" onChange={(event) => { setName(event.target.value); setWarning(''); setError('') }} onFocus={(event) => event.target.select()} value={name} /></label>
      {warning && <p className="bf-warning" role="alert"><Sym name="warning" size={20} />{warning}</p>}
      <Problem>{error}</Problem>
    </Dialog>
  )
}

/** A folder made in place, without leaving the page. "defaults" may hold parent_id, client and case. */
export function NewFolder({ defaults = {}, types = FOLDER_TYPES, cases, submitLabel = 'Create folder', onClose, onDone }) {
  const [name, setName] = useState('')
  const [type, setType] = useState('')
  const [caseId, setCaseId] = useState(String(defaults.case || ''))
  const [warning, setWarning] = useState('')
  const { busy, error, setError, save } = useSave()
  const submit = () => {
    if (!name.trim()) { setError('Enter a folder name.'); return }
    save(async () => {
      const chosen = cases?.find((item) => String(item.id) === caseId)
      const client = defaults.client || chosen?.client?.id || chosen?.client
      try {
        onDone(await createBriefcaseFolder({
          name: name.trim(), folder_type: type, parent_id: defaults.parent_id || null,
          ...(client ? { client: Number(client) } : {}), ...(caseId ? { case: Number(caseId) } : {}),
          ...(warning ? { allow_duplicate_name: true } : {}),
        }))
      } catch (reason) {
        const duplicate = duplicateFolderWarning(reason)
        if (!duplicate) throw reason
        setWarning(duplicate)
      }
    })
  }
  return (
    <Dialog busy={busy} footer={<button className="lw-btn is-primary" disabled={busy} type="submit">{busy ? 'Creating…' : warning ? 'Create anyway' : submitLabel}</button>} onClose={onClose} onSubmit={submit} title="Create new folder">
      <label className="lx-field"><span>Folder Name *</span><input maxLength="180" onChange={(event) => { setName(event.target.value); setWarning(''); setError('') }} placeholder="e.g. Bail Petition – Evidence" value={name} /></label>
      <label className="lx-field"><span>Folder Type</span><select onChange={(event) => setType(event.target.value)} value={type}><option value="">General</option>{types.filter((item) => item !== 'General').map((item) => <option key={item}>{item}</option>)}</select></label>
      {cases && <label className="lx-field"><span>Link to Case</span><select onChange={(event) => setCaseId(event.target.value)} value={caseId}><option value="">No case</option>{cases.map((item) => <option key={item.id} value={item.id}>{item.name || item.case_no}</option>)}</select></label>}
      {warning && <p className="bf-warning" role="alert"><Sym name="warning" size={20} />{warning}</p>}
      <Problem>{error}</Problem>
    </Dialog>
  )
}

export function MoveFiles({ files, folderId, onClose, onDone }) {
  const [text, setText] = useState('')
  const [target, setTarget] = useState(null)
  const [adding, setAdding] = useState(false)
  const folders = useLoad(loadFolders)
  const { busy, error, save } = useSave()
  const words = text.trim().toLowerCase()
  const all = folders.data || []
  const names = new Map(all.map((folder) => [String(folder.id), folder.name]))
  const shown = folderTree(all).filter((folder) => !words || `${folder.name} ${folderContext(folder)}`.toLowerCase().includes(words))

  const submit = () => save(async () => {
    const moved = []
    const failed = []
    for (const file of files) {
      try { await moveBriefcaseFile(file.id, { folder: target.id }); moved.push(file) } catch { failed.push(file) }
    }
    if (!moved.length) throw new Error('The files could not be moved. Check your connection and try again.')
    onDone(moved, target, failed)
  })

  if (adding) return <NewFolder onClose={() => setAdding(false)} onDone={(folder) => { folders.reload(); setTarget(folder); setText(''); setAdding(false) }} />
  return (
    <Dialog
      busy={busy} onClose={onClose} onSubmit={submit} title={`Move ${plural(files.length, 'file')} to…`}
      footer={<><button className="lw-btn is-text bf-left" disabled={busy} onClick={() => setAdding(true)} type="button"><Sym name="create_new_folder" size={20} />New folder</button><button className="lw-btn is-primary" disabled={busy || !target} type="submit">{busy ? 'Moving…' : 'Move here'}</button></>}
    >
      <small>{files.length > 3 ? joinDots(...files.slice(0, 2).map((file) => file.original_name), `${files.length - 2} more`) : joinDots(...files.map((file) => file.original_name))}</small>
      <label className="cl-search cs-wide-search"><Sym name="search" size={20} /><input aria-label="Search folders" onChange={(event) => setText(event.target.value)} placeholder="Search folders" type="search" value={text} /></label>
      {folders.error ? <p className="is-alert" role="alert">Your folders could not be loaded. <button className="lw-link" onClick={folders.reload} type="button">Try again</button></p>
        : folders.loading ? <div aria-label="Loading folders" className="lw-skeleton-rows" role="status">{[1, 2, 3].map((row) => <div key={row}><i /><span><b /><b /></span></div>)}</div>
          : <ul className="bf-folders">{shown.map((folder) => {
            const here = String(folder.id) === String(folderId)
            const on = target?.id === folder.id
            const parent = names.get(String(folder.parent_id))
            return <li key={folder.id} style={{ paddingLeft: words ? 0 : folder.depth * 20 }}><button aria-pressed={on} disabled={here || busy} onClick={() => setTarget(folder)} type="button"><FolderIcon folder={folder} /><span><b>{folder.name}</b><small>{here ? 'Current folder' : joinDots(parent && `Subfolder of ${parent}`, folderContext(folder)) || 'No case linked'}</small></span>{on && <Sym name="check" size={20} />}</button></li>
          })}{!shown.length && <li><p>No folder matches.</p></li>}</ul>}
      <Problem>{error}</Problem>
    </Dialog>
  )
}

const nameOf = (item) => item.original_name || item.name
const updateItem = (kind, id, body) => (kind === 'folder' ? updateBriefcaseFolder(id, body) : updateBriefcaseFile(id, body))

/** Makes a link for the client, or shows the one there is. "kind" is folder or file. */
export function ShareLink({ item, kind, clientName, onClose, onDone, onStop }) {
  const [current, setCurrent] = useState(item)
  const [editing, setEditing] = useState(accessOf(item).key !== 'shared')
  const [person, setPerson] = useState(item.share_recipient_name || clientName || item.client_name || '')
  const [days, setDays] = useState('7')
  const [withCode, setWithCode] = useState(false)
  const [code, setCode] = useState('')
  const [copied, setCopied] = useState(false)
  const { busy, error, setError, save } = useSave()

  const submit = () => {
    if (!editing) { onClose(); return }
    if (!person.trim()) { setError('Enter the name of the person you are sharing with.'); return }
    if (withCode && !code.trim()) { setError('Enter an access code, or turn it off.'); return }
    save(async () => {
      const expires = new Date()
      expires.setDate(expires.getDate() + Number(days))
      const updated = await updateItem(kind, item.id, {
        share_with_client_portal: true, require_code: withCode, share_expires_at: expires.toISOString(),
        share_recipient_name: person.trim(), share_access_code: withCode ? code.trim() : '',
      })
      setCurrent(updated)
      setEditing(false)
      onDone(updated)
    })
  }
  const copy = () => copyText(current.share_url).then(() => setCopied(true)).catch((reason) => setError(reason.message))

  return (
    <Dialog
      busy={busy} cancelLabel={editing ? 'Cancel' : 'Stop sharing'} onCancel={editing ? onClose : () => onStop(current)} onClose={onClose} onSubmit={submit} title={`Share “${nameOf(item)}”`}
      footer={<button className="lw-btn is-primary" disabled={busy} type="submit">{busy ? 'Creating…' : editing ? <><Sym name="link" size={20} />Create link</> : 'Done'}</button>}
    >
      {editing ? <>
        <label className="lx-field"><span>Shared with *</span><input maxLength="120" onChange={(event) => { setPerson(event.target.value); setError('') }} placeholder="Name of the client you will send the link to" value={person} /></label>
        <label className="lx-field"><span>Link stops working after</span><select onChange={(event) => setDays(event.target.value)} value={days}><option value="7">7 days</option><option value="30">30 days</option><option value="90">90 days</option></select></label>
        <label className="bf-switch"><span><b>Ask for an access code</b><small>Give the code to the client separately. They need it to open the link.</small></span><input checked={withCode} onChange={(event) => { setWithCode(event.target.checked); setError('') }} role="switch" type="checkbox" /></label>
        {withCode && <label className="lx-field"><span>Access code *</span><input autoComplete="new-password" maxLength="64" onChange={(event) => { setCode(event.target.value); setError('') }} type="password" value={code} /></label>}
        <p className="bf-note"><Sym name="info" size={18} />Legal World does not send the link. Copy it and send it to your client yourself, for example by email or WhatsApp.</p>
      </> : <>
        <div className="bf-link"><Sym name="public" size={20} /><span><b>{current.share_recipient_name || 'Client'} can open this {kind}</b><small>{joinDots(current.shared_via_folder && 'Shared with its folder', current.share_expires_at ? `Until ${formatDate(current.share_expires_at)}` : 'No end date')}</small></span></div>
        {current.share_url && <div className="cs-inline"><input aria-label="Client link" onFocus={(event) => event.target.select()} readOnly value={current.share_url} /><button className="lw-btn is-tonal" onClick={copy} type="button"><Sym name={copied ? 'check' : 'content_copy'} size={20} />{copied ? 'Copied' : 'Copy link'}</button></div>}
        <button className="lw-link" onClick={() => setEditing(true)} type="button">Change the name, end date or access code</button>
      </>}
      <Problem>{error}</Problem>
    </Dialog>
  )
}

export function StopSharing({ item, kind, onClose, onDone }) {
  const kept = kind === 'folder' ? Number(item.own_link_file_count) || 0 : 0
  return (
    <Confirm confirm="Stop sharing" busyLabel="Stopping…" onClose={onClose} run={async () => onDone(await updateItem(kind, item.id, { share_with_client_portal: false, share_access_code: '' }))} title="Stop sharing with the client?">
      The client link of “{nameOf(item)}” stops working right away.{kept > 0 && ` ${plural(kept, 'file')} shared on ${kept === 1 ? 'its' : 'their'} own ${kept === 1 ? 'keeps its link' : 'keep their links'}.`}
    </Confirm>
  )
}

const tidy = (name) => name.trim().replace(/\s+/g, ' ')

/** Adds a folder type, and lists the user's own types to rename or remove. */
export function FolderTypes({ types, onClose, onAdded, onChanged }) {
  const [name, setName] = useState('')
  const [editing, setEditing] = useState(null)
  const [removing, setRemoving] = useState(null)
  const { busy, error, setError, save } = useSave()
  const submit = () => {
    if (!tidy(name)) { setError('Enter a type name.'); return }
    save(async () => {
      if (!editing) { onAdded(await createBriefcaseFolderType(tidy(name))); return }
      onChanged(editing, await renameBriefcaseFolderType(editing.id, tidy(name)))
      setEditing(null)
      setName('')
    })
  }
  const remove = (type) => save(async () => {
    await deleteBriefcaseFolderType(type.id)
    onChanged(type, null)
    setRemoving(null)
  })
  return (
    <Dialog
      busy={busy} cancelLabel={editing ? 'Back' : 'Cancel'} onCancel={editing ? () => { setEditing(null); setName(''); setError('') } : onClose} onClose={onClose} onSubmit={submit} title={editing ? 'Rename folder type' : 'Add folder type'}
      footer={<button className="lw-btn is-primary" disabled={busy} type="submit">{busy ? 'Saving…' : editing ? 'Save name' : <><Sym name="add" size={20} />Add type</>}</button>}
    >
      <label className="lx-field"><span>Type name</span><input maxLength="80" onChange={(event) => { setName(event.target.value); setError('') }} placeholder="e.g. Affidavits" value={name} /><small>{editing ? 'Folders that use this type are updated too.' : 'You can use it for every new folder, and in the Type filter.'}</small></label>
      <Problem>{error}</Problem>
      {!editing && <div className="bf-types">
        <small>{joinDots('Built in', FOLDER_TYPES.join(', '))}</small>
        {types.length > 0 && <ul>{types.map((type) => <li key={type.id}><span><b>{type.name}</b><small>{removing === type.id ? 'Remove it? Folders keep their label.' : `${plural(type.usage_count || 0, 'folder')} use it`}</small></span>
          {removing === type.id
            ? <><button className="lw-btn is-text" disabled={busy} onClick={() => setRemoving(null)} type="button">Keep</button><button className="lw-btn is-outline" disabled={busy} onClick={() => remove(type)} type="button">Remove</button></>
            : <><button aria-label={`Rename ${type.name}`} className="lw-icon-btn" disabled={busy} onClick={() => { setEditing(type); setName(type.name); setError('') }} type="button"><Sym name="edit" size={20} /></button><button aria-label={`Remove ${type.name}`} className="lw-icon-btn" disabled={busy} onClick={() => setRemoving(type.id)} type="button"><Sym name="delete" size={20} /></button></>}
        </li>)}</ul>}
      </div>}
    </Dialog>
  )
}
