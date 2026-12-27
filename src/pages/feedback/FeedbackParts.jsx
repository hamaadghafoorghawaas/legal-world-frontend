import { useRef, useState } from 'react'
import Sym from '../../components/Sym'
import { ATTACHMENT_EXTENSIONS, ATTACHMENT_HELP, FEEDBACK_CATEGORIES, visibleFeedbackModules } from '../../data/feedbackOptions'
import { downloadFeedbackAttachment } from '../../services/feedbackService'
import { showErrorToast } from '../../utils/appToast'
import { formatFileSize } from '../../utils/uploadPolicy'
import { Field, Switch } from '../billing/BillingParts'
import { FileIcon } from '../briefcase/BriefcaseParts'
import useDrop from '../briefcase/useDrop'
import { Chip } from '../case-management/CaseParts'
import { joinDots } from '../clients/clientData'
import { CATEGORY_ICONS, LIMITS, PRIORITIES, SCREENS, STATUSES } from './feedbackData'

export function StatusChip({ status }) {
  const [tone, icon] = STATUSES[status] || ['', 'info']
  return <Chip icon={icon} tone={tone}>{status}</Chip>
}

export function PriorityChip({ priority }) {
  const [tone, icon] = PRIORITIES[priority] || ['', 'equal']
  return <Chip icon={icon} tone={tone}>{priority}</Chip>
}

export function PickFiles({ files, disabled, className = 'is-outline', icon = 'folder_open', children, iconOnly }) {
  const input = useRef(null)
  return (
    <>
      <button aria-label={iconOnly ? children : undefined} className={iconOnly ? 'lw-icon-btn' : `lw-btn ${className}`} disabled={disabled} onClick={() => input.current.click()} title={iconOnly ? children : undefined} type="button"><Sym name={icon} size={20} />{!iconOnly && children}</button>
      <input accept={ATTACHMENT_EXTENSIONS.map((extension) => `.${extension}`).join(',')} aria-label="Choose files" hidden multiple onChange={(event) => { files.add(event.target.files); event.target.value = '' }} ref={input} type="file" />
    </>
  )
}

export function FileRows({ files, busy }) {
  if (!files.rows.length) return null
  return (
    <div className="bf-uploads fb-files"><ul aria-live="polite">{files.rows.map(({ id, file, status, error }) => (
      <li className={error ? 'is-failed' : undefined} key={id}>
        <FileIcon name={file.name} />
        <span><b>{file.name}</b><small className={error ? 'is-alert' : undefined}>{error || joinDots(formatFileSize(file.size), { uploading: 'Uploading…', done: 'Uploaded' }[status])}</small></span>
        {status === 'done' ? <Sym className="is-good" name="check_circle" size={20} /> : status === 'uploading' ? <Sym className="lw-spin" name="progress_activity" size={20} />
          : <button aria-label={`Remove ${file.name}`} className="lw-icon-btn" disabled={busy} onClick={() => files.remove(id)} title="Remove" type="button"><Sym name="close" size={20} /></button>}
      </li>
    ))}</ul></div>
  )
}

/** Files already on a ticket. */
export function Attachments({ items }) {
  const [busy, setBusy] = useState(null)
  const save = async (item) => {
    setBusy(item.id)
    try { await downloadFeedbackAttachment(item.id, item.original_filename || 'attachment') } catch { showErrorToast('This file could not be downloaded. Please try again.') } finally { setBusy(null) }
  }
  return <ul className="fb-attached">{items.map((item) => {
    const name = item.original_filename || 'Attachment'
    return <li key={item.id}><button aria-label={`Download ${name}`} disabled={busy === item.id} onClick={() => save(item)} type="button"><FileIcon name={name} /><span><b>{name}</b><small>{joinDots(name.includes('.') && name.split('.').pop().toUpperCase(), formatFileSize(item.file_size))}</small></span><Sym className={busy === item.id ? 'lw-spin' : ''} name={busy === item.id ? 'progress_activity' : 'download'} size={20} /></button></li>
  })}</ul>
}

/** The fields of both forms. "panel" is the narrow version of "Report a problem". */
export function FeedbackFields({ form, panel, autoFilled = {} }) {
  const { values, errors, set, files, busy } = form
  const locked = busy || Boolean(form.ticket)
  const input = (name) => ({ name, value: values[name], disabled: locked, 'aria-invalid': Boolean(errors[name]), onChange: (event) => set({ [name]: event.target.value }) })
  const filled = (name) => Boolean(autoFilled[name]) && values[name] === autoFilled[name]
  const { over, props } = useDrop((dropped) => { if (!busy) files.add(dropped) })
  const modules = visibleFeedbackModules()
  // The screen that was filled in stays in the list, also when it is not one of ours.
  const screens = [...new Set([values.screen, ...(SCREENS[values.module] || []), 'Other'].filter(Boolean))]
  return (
    <>
      <Field error={errors.subject} label="Subject" required><input maxLength={LIMITS.subject} placeholder="Short summary, e.g. “Hearing date not saving”" {...input('subject')} /></Field>
      <div className={`cl-field ${errors.category ? 'has-error' : ''}`}>
        <span id="fb-category">Category *</span>
        <div aria-labelledby="fb-category" className="fb-choices" role="radiogroup">
          {FEEDBACK_CATEGORIES.map((category) => <label key={category}><input checked={values.category === category} disabled={locked} name="category" onChange={() => set({ category })} type="radio" /><Sym name={values.category === category ? 'check' : CATEGORY_ICONS[category]} size={18} />{category}</label>)}
        </div>
        <small role={errors.category ? 'alert' : undefined}>{errors.category}</small>
      </div>
      <div className="cs-fields">
        <Field className={filled('module') ? 'is-ok' : ''} hint={filled('module') ? 'Filled in for you' : ''} label="Module"><select {...input('module')}><option value="">Choose a module</option>{modules.map((module) => <option key={module}>{module}</option>)}</select></Field>
        <Field className={filled('screen') ? 'is-ok' : ''} hint={filled('screen') ? 'Filled in for you' : ''} label="Screen"><select {...input('screen')}><option value="">Choose a screen</option>{screens.map((screen) => <option key={screen}>{screen}</option>)}</select></Field>
      </div>
      <Field error={errors.details} hint="At least 20 characters" label="Details" required><textarea maxLength={LIMITS.details} placeholder={panel ? 'What happened? What did you expect?' : 'What happened? What did you expect? Steps to reproduce help us fix it faster.'} rows={panel ? 4 : 5} {...input('details')} /></Field>
      <div className="cl-field">
        {!panel && <span>Attachments</span>}
        <div className={`fb-drop ${over ? 'is-over' : ''} ${panel ? 'is-panel' : ''}`} {...props}>
          {!panel && <><Sym name={over ? 'download' : 'upload_file'} /><span><b>{over ? 'Drop to add' : 'Drag files here or browse'}</b><small>{ATTACHMENT_HELP} each</small></span></>}
          <PickFiles disabled={busy} files={files} icon={panel ? 'attach_file' : 'folder_open'}>{panel ? 'Attach file' : 'Browse files'}</PickFiles>
          {panel && <small>Up to 10 MB each</small>}
        </div>
        <FileRows busy={busy} files={files} />
      </div>
      <div className="fb-blocking"><Switch checked={values.blocking} detail="Turn this on if you cannot go on without a fix." disabled={locked} onChange={(blocking) => set({ blocking })} title="This is blocking my work" /></div>
    </>
  )
}
