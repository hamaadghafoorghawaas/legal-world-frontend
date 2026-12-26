import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom'
import Dialog from '../../components/Dialog'
import Sym from '../../components/Sym'
import { createBriefcaseFolder, fetchBriefcaseFolder, updateBriefcaseFolder } from '../../services/briefcaseService'
import { showSuccessToast } from '../../utils/appToast'
import { folderDraft } from '../../utils/caseDraftStorage'
import { formatDateTime } from '../../utils/datePreferences'
import { duplicateFolderWarning, folderOptionLabel } from '../../utils/folderLabels'
import { formatPakistanTime } from '../../utils/pakistanTime'
import { fetchCases } from '../case-management/caseData'
import { fetchAllClients, joinDots, plural, useLoad } from '../clients/clientData'
import { EmptyState, GuideLink } from '../clients/ClientParts'
import { FolderTypes } from './BriefcaseDialogs'
import { FOLDER_TYPES, folderAndInside, folderTree, folderType, LABEL_COLORS, loadFolders, loadFolderTypes } from './briefcaseData'
import { AiChip, FolderIcon, Path } from './BriefcaseParts'

const blank = { name: '', folder_type: '', parent_id: '', client: '', case: '', notes: '', is_pinned: false, is_important: false, label_color: 'Purple', share: false }
const FIELDS = Object.keys(blank)
const tidy = (name) => name.trim().replace(/\s+/g, ' ')
const caseClientId = (item) => String(item?.client?.id || item?.client || '')

const formFrom = (folder) => ({
  ...blank, name: folder.name || '', folder_type: folderType(folder), notes: folder.notes || '',
  parent_id: String(folder.parent_id || ''), client: String(folder.client || ''), case: String(folder.case || ''),
  is_pinned: Boolean(folder.is_pinned), is_important: Boolean(folder.is_important), label_color: folder.label_color || 'Purple',
})

function Field({ label, required, hint, error, wide, action, children }) {
  return (
    <div className={`cl-field ${error ? 'has-error' : ''} ${wide ? 'is-wide' : ''}`}>
      <label><span>{label}{required && ' *'}</span><div className="cl-control">{children}{error && <Sym name="error" size={20} />}</div></label>
      <small role={error ? 'alert' : undefined}>{error || hint}</small>
      {action}
    </div>
  )
}

function Switch({ name, title, detail, checked, onChange }) {
  return <label className="bf-switch"><span><b>{title}</b><small>{detail}</small></span><input checked={checked} name={name} onChange={(event) => onChange(event.target.checked)} role="switch" type="checkbox" /></label>
}

function FolderForm({ id }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const isEdit = Boolean(id)
  const asked = params.get('returnTo') || ''
  const returnTo = /^\/(?!\/)/.test(asked) ? asked : ''

  const [start] = useState(() => ({ ...blank, client: params.get('client') || '', case: params.get('case') || '', parent_id: params.get('parent') || '' }))
  const [draft, setDraft] = useState(() => (isEdit ? null : folderDraft.load()))
  const [edited, setEdited] = useState(null)
  const [step, setStep] = useState(0)
  const [showErrors, setShowErrors] = useState(false)
  const [warning, setWarning] = useState('')
  const [saveError, setSaveError] = useState('')
  const [busy, setBusy] = useState(false)
  const [savedAt, setSavedAt] = useState(null)
  const [dialog, setDialog] = useState('')
  const done = useRef(false)
  const card = useRef(null)

  const loaded = useLoad(() => fetchBriefcaseFolder(id), isEdit)
  const folders = useLoad(loadFolders)
  const ownTypes = useLoad(loadFolderTypes)
  const clients = useLoad(fetchAllClients)
  const cases = useLoad(() => fetchCases(false))

  const saved = useMemo(() => (isEdit ? loaded.data && formFrom(loaded.data) : start), [isEdit, loaded.data, start])
  const values = edited || saved
  const changed = values ? FIELDS.filter((field) => values[field] !== saved[field]) : []
  const isDirty = changed.length > 0
  const autosaves = !isEdit && !draft

  useEffect(() => {
    if (!autosaves || !isDirty) return undefined
    const timer = setTimeout(() => {
      if (done.current) return
      try { setSavedAt(folderDraft.save(values).savedAt) } catch { /* The Save Draft button says why. */ }
    }, 800)
    return () => clearTimeout(timer)
  }, [autosaves, isDirty, values])
  useEffect(() => {
    if (!isDirty) return undefined
    const warn = (event) => { if (!done.current) event.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [isDirty])

  const title = isEdit ? 'Edit Folder' : 'Create Folder'
  const home = returnTo || (isEdit ? `/documents/${id}` : '/documents')
  const leave = (to, options) => { done.current = true; navigate(to, options) }

  if (!values) {
    return (
      <section aria-label={title} className="lw-dash cl-page">
        <Path steps={[['My Briefcase', '/documents']]}>{title}</Path>
        <section className="lw-card">{loaded.error
          ? <EmptyState action={<button className="lw-btn is-tonal" onClick={loaded.reload} type="button"><Sym name="refresh" size={20} />Try again</button>} icon="cloud_off" title="We couldn’t load this folder">Check your internet connection and try again.</EmptyState>
          : <div aria-label="Loading folder" className="lw-skeleton-rows" role="status">{[1, 2, 3, 4].map((row) => <div key={row}><span><b /><b /></span><span><b /><b /></span></div>)}</div>}</section>
      </section>
    )
  }

  const set = (next) => {
    setEdited((current) => ({ ...(current || saved), ...next }))
    if ('name' in next) setWarning('')
    setSaveError('')
  }
  const all = folders.data || []
  const blocked = isEdit ? folderAndInside(all, id) : new Set()
  const places = folderTree(all).filter((folder) => !blocked.has(String(folder.id)))
  const custom = ownTypes.data || []
  const types = [...new Set([...FOLDER_TYPES, ...custom.map((type) => type.name), values.folder_type].filter(Boolean))]

  // What the folder is linked to stays selectable, also when it was archived since.
  const own = loaded.data
  const clientOptions = (clients.data || []).map((client) => [String(client.id), client.display_name || client.name || `Client ${client.id}`])
  if (own?.client && !clientOptions.some(([key]) => key === String(own.client))) clientOptions.push([String(own.client), own.client_name || 'Client'])
  const caseList = (cases.data || []).filter((item) => !values.client || caseClientId(item) === values.client)
  const caseOptions = caseList.map((item) => [String(item.id), item.name || item.case_number || `Case ${item.id}`])
  if (own?.case && String(own.client || '') === values.client && !caseOptions.some(([key]) => key === String(own.case))) caseOptions.push([String(own.case), own.linked_case || 'Case'])
  const caseName = caseOptions.find(([key]) => key === values.case)?.[1] || ''

  const name = tidy(values.name)
  const same = name ? all.filter((folder) => String(folder.id) !== String(id) && tidy(folder.name || '').toLowerCase() === name.toLowerCase()) : []
  const missing = showErrors && !name
  const hint = same.length ? `You already have a folder with this name: ${same.map((folder) => folderOptionLabel(folder)).join('; ')}` : 'Use the case or client name so it is easy to find.'

  const goTo = (next) => {
    if (next > 0 && !name) { setShowErrors(true); card.current?.querySelector('[name="name"]')?.focus(); return }
    setStep(next)
    requestAnimationFrame(() => { card.current?.querySelector('h2')?.focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: 'smooth' }) })
  }

  const save = async () => {
    if (busy) return
    if (!name) { setStep(0); setShowErrors(true); requestAnimationFrame(() => card.current?.querySelector('[name="name"]')?.focus()); return }
    setBusy(true)
    setSaveError('')
    const every = {
      name, folder_type: values.folder_type, notes: values.notes, is_pinned: values.is_pinned, is_important: values.is_important, label_color: values.label_color,
      parent_id: values.parent_id ? Number(values.parent_id) : null, client: values.client ? Number(values.client) : null, case: values.case ? Number(values.case) : null,
    }
    // An edit sends only what changed.
    const body = isEdit ? Object.fromEntries(Object.entries(every).filter(([field]) => changed.includes(field))) : every
    // The server checks a new case against the client sent with it.
    if (body.case) body.client = every.client
    if (warning) body.allow_duplicate_name = true
    try {
      const folder = isEdit ? await updateBriefcaseFolder(id, body) : await createBriefcaseFolder(body)
      if (autosaves) folderDraft.clear()
      showSuccessToast(isEdit ? 'Folder updated.' : `“${folder.name}” created.`)
      if (values.share) leave(`/documents/${folder.id}`, { replace: true, state: { share: true } })
      else if (returnTo && params.get('returnSelectFolder') === '1' && !isEdit) leave(`${returnTo}${returnTo.includes('?') ? '&' : '?'}selectedFolder=${folder.id}`, { state: location.state })
      else leave(returnTo || `/documents/${folder.id}`)
    } catch (error) {
      const duplicate = duplicateFolderWarning(error)
      if (duplicate) { setWarning(duplicate); setStep(0) } else setSaveError(error.message || 'The folder could not be saved. Check your connection and try again.')
      setBusy(false)
    }
  }

  const saveDraft = () => {
    if (!isDirty) { setSaveError('Add some folder details before saving a draft.'); return }
    try {
      folderDraft.save(values)
      showSuccessToast('Draft saved. Open Create Folder to continue.')
      leave(home)
    } catch (error) { setSaveError(error.message || 'The draft could not be saved in this browser.') }
  }

  const status = isEdit ? ['edit', isDirty ? plural(changed.length, 'unsaved change') : 'No changes yet']
    : savedAt ? ['check_circle', `Draft saved at ${formatPakistanTime(savedAt)}`] : ['info', isDirty ? 'Not saved yet' : 'Your draft saves as you type']
  const select = (field, options, empty) => <select name={field} onChange={(event) => set({ [field]: event.target.value })} value={values[field]}>{empty && <option value="">{empty}</option>}{options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select>
  const steps = [['Folder details', step === 0 ? 'In progress' : 'Done', step > 0], ['Advanced settings · optional', step === 1 ? 'In progress' : 'Not started', false]]

  return (
    <section aria-label={title} className="lw-dash cl-page cl-add bf-page">
      <header className="cl-head">
        <div><Path steps={[['My Briefcase', '/documents'], ...(isEdit ? [[own?.name || 'Folder', `/documents/${id}`]] : [])]}>{title}</Path><h1>{title}</h1><p>{isEdit ? 'Changes are saved only when you choose Update Folder.' : 'Two short steps. Only the folder name is required.'}</p></div>
        <div className="cl-actions"><GuideLink /></div>
      </header>

      {draft && <div className="cl-banner cs-draft" role="status"><Sym name="edit_note" size={20} /><p>You have a saved draft: <b>{draft.values.name || 'Untitled folder'}</b>{draft.savedAt && ` · ${formatDateTime(draft.savedAt, '')}`}</p><button className="lw-link" onClick={() => { folderDraft.clear(); setDraft(null) }} type="button">Discard</button><button className="lw-btn is-tonal" onClick={() => { setEdited({ ...blank, ...draft.values }); setDraft(null) }} type="button">Resume draft</button></div>}

      <nav aria-label="Steps" className="lw-card cs-steps bf-steps"><ol>{steps.map(([label, detail, isDone], index) => (
        <li className={`${index === step ? 'is-current' : ''} ${isDone ? 'is-done' : ''}`} key={label}><button aria-current={index === step ? 'step' : undefined} onClick={() => goTo(index)} type="button"><i>{isDone ? <Sym name="check" size={18} /> : index + 1}</i><span><b>{label}</b><small>{detail}</small></span></button></li>
      ))}</ol></nav>

      <div className="cl-form-grid">
        <form className="lw-card cs-form" id="folder-form" noValidate onSubmit={(event) => { event.preventDefault(); save() }} ref={card}>
          <header><div><small>Step {step + 1} of 2{step === 1 && ' · Optional'}</small><h2 tabIndex={-1}>{step ? 'Advanced settings' : 'Folder details'}</h2><p>{step ? 'Skip this step to keep the folder private.' : 'Fields marked * are required.'}</p></div></header>

          {(missing || saveError) && <div className="cl-banner is-error bf-error" role="alert"><Sym name="error" size={20} /><p>{saveError || 'Add a folder name to continue.'}</p></div>}
          {warning && <div className="cl-banner is-warning" role="alert"><Sym name="warning" size={20} /><p>{warning}</p></div>}

          {step === 0 ? <div className="cs-fields">
            <Field error={missing ? 'Folder name is required' : ''} hint={hint} label="Folder Name" required wide><input aria-invalid={missing} maxLength="180" name="name" onChange={(event) => set({ name: event.target.value })} placeholder="e.g. Bail Petition – Evidence" value={values.name} /></Field>
            <Field action={<button className="lw-link bf-add" onClick={() => setDialog('types')} type="button"><Sym name="add" size={18} />Add New Type</button>} label="Folder Type">{select('folder_type', types.filter((type) => type !== 'General').map((type) => [type, type]).concat([['General', 'General']]), values.folder_type ? '' : 'Select a type')}</Field>
            <Field hint="Nest it inside another folder" label="Parent Folder">{select('parent_id', places.map((folder) => [String(folder.id), `${'— '.repeat(folder.depth)}${folderOptionLabel(folder)}`]), 'My Briefcase (top level)')}</Field>
            <Field hint={clients.error ? 'Your clients could not be loaded. Reload the page to try again.' : 'Optional'} label="Link to Client"><select name="client" onChange={(event) => set({ client: event.target.value, case: '' })} value={values.client}><option value="">No client</option>{clientOptions.map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select></Field>
            <Field hint={cases.error ? 'Your cases could not be loaded. Reload the page to try again.' : values.client ? 'Only this client’s cases are listed' : 'Optional'} label="Link to Case"><select name="case" onChange={(event) => { const item = caseList.find((other) => String(other.id) === event.target.value); set({ case: event.target.value, ...(item && !values.client ? { client: caseClientId(item) } : {}) }) }} value={values.case}><option value="">No case</option>{caseOptions.map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select></Field>
            <Field hint="Visible to your team only, never to clients" label="Internal Notes (team only)" wide><textarea name="notes" onChange={(event) => set({ notes: event.target.value })} placeholder="Anything your team should know about this folder" rows={4} value={values.notes} /></Field>
          </div> : <div className="bf-advanced">
            {!isEdit && <Switch checked={values.share} detail="After the folder is created you choose the end date and access code, and copy the link." name="share" onChange={(share) => set({ share })} title="Share with the client by link" />}
            <Switch checked={values.is_pinned} detail="It stays at the top of My Briefcase." name="is_pinned" onChange={(value) => set({ is_pinned: value })} title="Pin to top" />
            <Switch checked={values.is_important} detail="Adds a flag next to the folder’s name." name="is_important" onChange={(value) => set({ is_important: value })} title="Mark as important" />
            <fieldset className="bf-colors"><legend>Folder color</legend>{LABEL_COLORS.map((color) => <label className={`is-${color.toLowerCase()}`} key={color} title={color}><input aria-label={color} checked={values.label_color === color} name="label_color" onChange={() => set({ label_color: color })} type="radio" /><Sym name="check" size={18} /></label>)}<small>{values.label_color}</small></fieldset>
          </div>}
        </form>

        <aside className="lw-side-cards bf-aside">
          <small><Sym name="visibility" size={16} />Preview</small>
          <div className="lw-card bf-sample"><FolderIcon folder={values} /><b>{name || 'Untitled folder'}</b><small>{joinDots(own?.files_label || '0 files', values.folder_type || 'General')}</small><hr /><p><span>{caseName || 'No case linked'}</span><AiChip ai={{ tone: '', icon: 'lock', label: values.share ? 'Client link next' : 'Private' }} /></p></div>
          {!isEdit && <div className="lw-card"><h2>What happens next</h2><ul className="bf-next">
            <li><Sym name="lock" size={20} />The folder is private until you share it.</li>
            <li><Sym name="auto_awesome" size={20} />Files you upload are indexed, so Lex AI can cite them.</li>
            <li><Sym name="public" size={20} />{values.share ? 'Next you set up the client link. Nothing is sent for you.' : 'Client sharing is off. Turn it on in Advanced settings, or later from the folder.'}</li>
          </ul></div>}
        </aside>
      </div>

      <footer className="cl-savebar">
        <button className="lw-btn is-text" onClick={() => (isDirty ? setDialog('leave') : leave(home))} type="button">Cancel</button>
        <span role="status"><Sym name={status[0]} size={18} />{status[1]}</span>
        <button className="lw-btn is-outline" onClick={() => goTo(step ? 0 : 1)} type="button"><Sym name={step ? 'arrow_back' : 'tune'} size={20} />{step ? 'Back' : 'Advanced settings'}</button>
        {!isEdit && <button className="lw-btn is-text" onClick={saveDraft} type="button">Save Draft</button>}
        <button className="lw-btn is-primary" disabled={busy || missing || (isEdit && !isDirty)} form="folder-form" type="submit"><Sym className={busy ? 'lw-spin' : ''} name={busy ? 'progress_activity' : isEdit ? 'check' : 'create_new_folder'} size={20} />{busy ? 'Saving…' : warning ? 'Save anyway' : isEdit ? 'Update Folder' : 'Create Folder'}</button>
      </footer>

      {dialog === 'types' && <FolderTypes onAdded={(type) => { ownTypes.reload(); set({ folder_type: type.name }); setDialog('') }} onChanged={(before, after) => { ownTypes.reload(); if (values.folder_type === before.name) set({ folder_type: after?.name || '' }) }} onClose={() => setDialog('')} types={custom} />}
      {dialog === 'leave' && <Dialog cancelLabel="Keep editing" className="is-small" footer={<><button className={`lw-btn ${isEdit ? 'is-primary' : 'is-outline'}`} onClick={() => { if (autosaves) folderDraft.clear(); leave(home) }} type="button">Discard</button>{autosaves && <button className="lw-btn is-primary" type="submit">Keep draft</button>}</>} onClose={() => setDialog('')} onSubmit={() => { if (autosaves) saveDraft() }} title={isEdit ? 'Discard unsaved changes?' : 'Leave Create Folder?'}><p>{isEdit ? `You changed ${plural(changed.length, 'field')}. If you leave now, these changes will be lost.` : 'Keep what you typed as a draft in this browser, or discard it.'}</p></Dialog>}
    </section>
  )
}

/** Each folder gets a fresh form, so nothing of the last one is ever shown. */
function CreateFolder() {
  const [params] = useSearchParams()
  const id = params.get('edit')
  return <FolderForm id={id} key={id || 'new'} />
}

export default CreateFolder
