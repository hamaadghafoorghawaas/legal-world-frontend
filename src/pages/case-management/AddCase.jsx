import { cloneElement, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Dialog from '../../components/Dialog'
import DateInput from '../../components/DateInput'
import Sym from '../../components/Sym'
import { COURT_OPTIONS, matchCourtOption } from '../../data/courtOptions'
import { isFirmWorkspace } from '../../data/workspaceAccess'
import { createCustomCourt, fetchCustomCourts } from '../../services/hearingService'
import { showSuccessToast } from '../../utils/appToast'
import { clearCaseDraft, loadCaseDraft, saveCaseDraft } from '../../utils/caseDraftStorage'
import { displayCaseNumber } from '../../utils/caseNumber'
import { formatDateTime } from '../../utils/datePreferences'
import { formatPakistanTime } from '../../utils/pakistanTime'
import { fetchAllClients, joinDots, plural, useLoad } from '../clients/clientData'
import { Breadcrumb, EmptyState, GuideLink } from '../clients/ClientParts'
import { CASE_TYPES, createCase, fetchCase, fetchTeam, typeLabel, updateCase } from './caseData'
import { BASIC_FIELDS, caseErrors, changedFields, COURT_FIELDS, emptyCase, fieldText, formFromCase, hasContent, payloadFromCase } from './caseForm'
import QuickClient from './QuickClient'

const LAWYER_ROLES = ['admin', 'partner', 'lawyer', 'associate']
const SUMMARY_LIMIT = 1000

/** A labelled field. On an edit it also shows what the saved value was.
 *  A required field has one child, its input. */
function Field({ label, required, hint, error, was, wide, action, children }) {
  return (
    <div className={`cl-field ${error ? 'has-error' : ''} ${was ? 'is-changed' : ''} ${wide ? 'is-wide' : ''}`}>
      {was && <span className="cs-was"><span className="lw-chip tone-new"><Sym name="edit" size={16} />Changed</span><small>Was: {was}</small></span>}
      <label>
        <span>{label}{required && ' *'}</span>
        <div className="cl-control">{required ? cloneElement(children, { 'aria-required': true }) : children}{error && <Sym name="error" size={20} />}</div>
      </label>
      {action}
      <small role={error ? 'alert' : undefined}>{error || hint}</small>
    </div>
  )
}

function Review({ title, fields, values, saved, changed, names, isEdit, onEdit }) {
  return (
    <section className="cs-review">
      <header><h3>{title}</h3><button className="lw-link" onClick={onEdit} type="button"><Sym name="edit" size={18} />Edit</button></header>
      <dl className="cl-facts is-plain">{fields.map(([field, label]) => {
        const isNew = isEdit && changed.includes(field)
        return (
          <div className={`${field === 'description' ? 'is-wide' : ''} ${isNew ? 'is-changed' : ''}`} key={field}>
            <dt>{label}{isNew && <span className="lw-chip tone-new"><Sym name="edit" size={14} />Changed</span>}</dt>
            <dd className={fieldText(field, values[field], names) ? undefined : 'is-blank'}>{fieldText(field, values[field], names) || 'Not added'}</dd>
            {isNew && <dd><small>Was: {fieldText(field, saved[field], names) || 'Not added'}</small></dd>}
          </div>
        )
      })}</dl>
    </section>
  )
}

function CaseForm({ id }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const isEdit = Boolean(id)
  const isFirm = isFirmWorkspace()
  const preselected = String((!isEdit && (params.get('clientId') || params.get('newClientId') || location.state?.newClientId)) || '')

  const [draft, setDraft] = useState(() => (isEdit ? null : loadCaseDraft()))
  const [resumed, setResumed] = useState(() => Boolean(draft) && params.get('draft') === '1')
  const [start] = useState(() => ({ ...emptyCase, client: preselected }))
  const [edited, setEdited] = useState(() => (resumed ? { ...emptyCase, ...draft.values } : null))
  const [step, setStep] = useState(0)
  const [seen, setSeen] = useState(0)
  const [showErrors, setShowErrors] = useState(false)
  const [refused, setRefused] = useState({})
  const [saveError, setSaveError] = useState('')
  const [busy, setBusy] = useState(false)
  const [savedAt, setSavedAt] = useState(null)
  const [dialog, setDialog] = useState('')
  const [added, setAdded] = useState([])
  const saving = useRef(false)
  const done = useRef(false)
  const card = useRef(null)

  const loaded = useLoad(() => fetchCase(id), isEdit)
  const clientList = useLoad(fetchAllClients)
  const team = useLoad(fetchTeam)
  const ownCourts = useLoad(fetchCustomCourts)

  const saved = useMemo(() => (isEdit ? loaded.data && formFromCase(loaded.data) : start), [isEdit, loaded.data, start])
  const values = edited || saved
  const ready = Boolean(values)

  const clients = useMemo(() => [...added, ...(clientList.data || []).filter((item) => !added.some((other) => other.id === item.id))], [added, clientList.data])
  const names = useMemo(() => {
    const byId = new Map(clients.map((client) => [String(client.id), client.display_name || client.name || `Client ${client.id}`]))
    // An archived client is not in the list but stays selected on its case.
    const own = loaded.data
    if (own?.client && !byId.has(String(own.client))) byId.set(String(own.client), `${own.client_display_name || own.client_name || 'Client'}${own.client_archived ? ' (archived)' : ''}`)
    return { clients: byId, lawyers: new Map((team.data || []).map((member) => [String(member.id), member.full_name || member.name || `Lawyer ${member.id}`])) }
  }, [clients, loaded.data, team.data])
  const lawyers = (team.data || []).filter((member) => LAWYER_ROLES.includes(String(member.role_key || '').trim().toLowerCase()) || String(member.id) === values?.responsible_lawyer)
  const courts = useMemo(() => [...new Set([...COURT_OPTIONS, ...(ownCourts.data || []).map((court) => court.name)])], [ownCourts.data])

  const errors = ready ? caseErrors(values) : {}
  const problems = Object.keys(errors)
  const changed = ready ? changedFields(values, saved) : []
  const isDirty = changed.length > 0
  // A draft kept from an earlier visit is not written over until it is
  // resumed or discarded.
  const autosaves = !isEdit && (!draft || resumed)
  const errorOf = (field) => refused[field] || (showErrors ? errors[field] : '')

  useEffect(() => {
    if (!autosaves || !isDirty || !hasContent(values)) return undefined
    const timer = setTimeout(() => {
      if (done.current) return
      try { setSavedAt(saveCaseDraft(values).savedAt) } catch { /* The Save Draft button says why. */ }
    }, 800)
    return () => clearTimeout(timer)
  }, [autosaves, isDirty, values])

  useEffect(() => {
    if (!isDirty) return undefined
    const warn = (event) => { if (!done.current) event.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [isDirty])

  const set = (field, value) => {
    setEdited((current) => ({ ...(current || saved), [field]: value }))
    setRefused((current) => ({ ...current, [field]: '' }))
    setSaveError('')
  }
  const focusField = (field) => requestAnimationFrame(() => {
    const input = card.current?.querySelector(`[name="${field}"]`)
    input?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    input?.focus({ preventScroll: true })
  })
  const goTo = (next) => {
    if (next > 0 && problems.length) {
      setShowErrors(true)
      setStep(0)
      focusField(problems[0])
      return
    }
    setStep(next)
    setSeen((current) => Math.max(current, next))
    // The heading takes the focus, so a second Enter cannot save the case.
    requestAnimationFrame(() => {
      card.current?.querySelector('h2')?.focus({ preventScroll: true })
      window.scrollTo({ top: 0, behavior: 'smooth' })
    })
  }

  const home = isEdit ? `/cases/view/${id}` : '/cases'
  const leave = (to) => { done.current = true; navigate(to) }

  const save = async () => {
    if (saving.current) return
    saving.current = true
    setBusy(true)
    setSaveError('')
    try {
      const court = values.court.trim().replace(/\s+/g, ' ')
      const known = matchCourtOption(court, courts)
      // A court that is not listed joins the workspace's own list, so the
      // hearing forms offer it next time.
      if (court && !known) await createCustomCourt(court).catch(() => {})
      const client = clients.find((item) => String(item.id) === String(values.client))
      // An individual lawyer is responsible for all of their own cases.
      const lawyer = values.responsible_lawyer || (!isFirm && team.data?.[0] ? String(team.data[0].id) : '')
      const payload = payloadFromCase({ ...values, court: known || court, responsible_lawyer: lawyer }, client)
      if (isEdit) {
        // The stage is changed on the case page. Sending the one loaded here
        // could reopen a case that was closed while this form was open.
        delete payload.status
        delete payload.matter_status
      }
      const result = isEdit ? await updateCase(id, payload) : await createCase(payload)
      if (autosaves) clearCaseDraft()
      showSuccessToast(`Case ${isEdit ? 'updated' : 'created'} successfully.`)
      leave(!isEdit && result.id ? `/cases/opened?case=${result.id}` : home)
    } catch (reason) {
      const fields = reason.fields || {}
      const first = [...BASIC_FIELDS, ...COURT_FIELDS].find(([field]) => fields[field])?.[0]
      if (first) {
        setRefused(fields)
        setStep(BASIC_FIELDS.some(([field]) => field === first) ? 0 : 1)
        focusField(first)
      }
      setSaveError(reason.status === 400 ? reason.message : 'Could not save the case. Check your connection and try again.')
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  const saveDraft = () => {
    if (!hasContent(values)) { setSaveError('Add some case details before saving a draft.'); return }
    try {
      saveCaseDraft(values)
      leave('/cases/draft-saved')
    } catch (reason) {
      setSaveError(reason.message || 'The draft could not be saved in this browser.')
    }
  }
  const discardDraft = () => { clearCaseDraft(); setDraft(null) }

  const title = isEdit ? 'Edit Case' : 'Add New Case'
  if (!ready) {
    return (
      <section aria-label={title} className="lw-dash cl-page">
        <Breadcrumb parent="Cases" to="/cases">{title}</Breadcrumb>
        <section className="lw-card">{loaded.error
          ? <EmptyState action={<button className="lw-btn is-tonal" onClick={loaded.reload} type="button"><Sym name="refresh" size={20} />Try again</button>} icon="cloud_off" title="We couldn’t load this case">Check your internet connection and try again.</EmptyState>
          : <div aria-label="Loading case" className="lw-skeleton-rows" role="status">{[1, 2, 3, 4, 5].map((row) => <div key={row}><span><b /><b /></span><span><b /><b /></span></div>)}</div>}</section>
      </section>
    )
  }

  const inStep = (fields) => fields.filter(([field]) => changed.includes(field)).length
  const countText = (fields) => (inStep(fields) ? plural(inStep(fields), 'change') : 'No changes')
  const filled = COURT_FIELDS.some(([field]) => values[field])
  const steps = [
    ['Basic details', isEdit ? countText(BASIC_FIELDS) : !problems.length ? (step === 0 ? 'In progress' : 'Completed') : 'In progress', !problems.length && step > 0],
    ['Court & parties', isEdit ? countText(COURT_FIELDS) : filled ? (step === 1 ? 'In progress' : 'Completed') : 'Optional · add later', step > 1 || (step !== 1 && seen > 1)],
    [isEdit ? 'Review & save' : 'Review & create', step === 2 ? 'In progress' : 'Not started', false],
  ]
  const was = (field) => (isEdit && changed.includes(field) ? fieldText(field, saved[field], names) || 'Not added' : '')
  const input = (field, { type, ...props } = {}) => {
    const shared = { 'aria-invalid': Boolean(errorOf(field)), name: field, onChange: (event) => set(field, event.target.value), value: values[field], ...props }
    return type === 'date' ? <DateInput {...shared} /> : <input type={type} {...shared} />
  }
  const plain = (field, label, props, hint) => <Field error={errorOf(field)} hint={hint} label={label} was={was(field)}>{input(field, props)}</Field>
  const criminal = values.case_type === 'Criminal'
  const types = [...new Set([...CASE_TYPES, saved.case_type].filter(Boolean))]
  const status = isEdit
    ? ['edit', isDirty ? plural(changed.length, 'unsaved change') : 'No changes yet']
    : savedAt ? ['check_circle', `Draft saved at ${formatPakistanTime(savedAt)}`] : ['info', draft && !resumed ? 'Not saved automatically yet' : 'Your draft saves as you type']

  return (
    <section aria-label={title} className="lw-dash cl-page cl-add">
      <header className="cl-head">
        <div><Breadcrumb parent="Cases" to="/cases">{title}</Breadcrumb><h1>{title}</h1><p>{isEdit ? joinDots(displayCaseNumber(loaded.data, values.name), 'Changes are saved only when you choose Update Case.') : '3 short steps. Your draft saves automatically.'}</p></div>
        <div className="cl-actions"><GuideLink /></div>
      </header>

      {draft && !resumed && <div className="cl-banner cs-draft" role="status"><Sym name="edit_note" size={20} /><p>You have a saved draft: <b>{draft.values.name || 'Untitled case'}</b>{draft.savedAt && ` · ${formatDateTime(draft.savedAt, '')}`}</p><button className="lw-link" onClick={discardDraft} type="button">Discard</button><button className="lw-btn is-tonal" onClick={() => { setEdited({ ...emptyCase, ...draft.values }); setResumed(true) }} type="button">Resume draft</button></div>}

      <div className="cs-form-grid">
        <nav aria-label="Steps" className="lw-card cs-steps"><ol>{steps.map(([name, detail, isDone], index) => (
          <li className={`${index === step ? 'is-current' : ''} ${isDone ? 'is-done' : ''}`} key={name}>
            <button aria-current={index === step ? 'step' : undefined} onClick={() => goTo(index)} type="button"><i>{isDone ? <Sym name="check" size={18} /> : index + 1}</i><span><b>{name}</b><small>{detail}</small></span></button>
          </li>
        ))}</ol></nav>

        <form className="lw-card cs-form" id="case-form" noValidate onSubmit={(event) => { event.preventDefault(); if (step < 2) goTo(step + 1); else save() }} ref={card}>
          <header>
            <div>
              <small>Step {step + 1} of 3{step === 1 && ' · Optional'}</small>
              <h2 tabIndex={-1}>{['Basic case details', 'Court & parties', isEdit ? 'Review & save changes' : 'Review & create'][step]}</h2>
              <p>{[
                isEdit ? 'Edited fields are marked so you can review them before saving.' : 'Fields marked * are required.',
                'Not filed yet? Skip this step and add court details later from the case.',
                isEdit ? (isDirty ? `${plural(changed.length, 'field')} changed. Highlighted values replace the old ones.` : 'Nothing has been changed yet.') : 'Check the details. You can still edit any section.',
              ][step]}</p>
            </div>
            {step === 1 && !isEdit && !filled && <button className="lw-btn is-tonal" onClick={() => goTo(2)} type="button">Skip for now</button>}
          </header>

          {showErrors && step === 0 && problems.length > 0 && <div className="cl-banner is-error" role="alert"><Sym name="warning" size={20} /><p>{problems.length === 1 ? '1 required field needs' : `${problems.length} required fields need`} attention before you continue.</p><button className="lw-link" onClick={() => focusField(problems[0])} type="button">Review now</button><button aria-label="Dismiss" className="lw-icon-btn" onClick={() => setShowErrors(false)} type="button"><Sym name="close" size={20} /></button></div>}
          {saveError && <div className="cl-banner is-error" role="alert"><Sym name="warning" size={20} /><p>{saveError}</p>{step === 2 && <button className="lw-link" onClick={save} type="button">Try again</button>}<button aria-label="Dismiss" className="lw-icon-btn" onClick={() => setSaveError('')} type="button"><Sym name="close" size={20} /></button></div>}

          {step === 0 && <div className="cs-fields">
            <Field
              action={<button className="lw-btn is-tonal" onClick={() => setDialog('client')} type="button"><Sym name="person_add" size={20} />Quick Add Client</button>}
              error={errorOf('client')} hint={clientList.error ? 'Your clients could not be loaded. Reload the page to try again.' : clientList.loading ? 'Loading your clients…' : isEdit && !was('client') ? 'Existing client' : 'Pick a client, or add a new one here'} label="Client" required was={was('client')} wide
            >
              <select aria-invalid={Boolean(errorOf('client'))} name="client" onChange={(event) => set('client', event.target.value)} value={values.client}><option value="">Select a client</option>{[...names.clients].map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select>
            </Field>
            <Field error={errorOf('name')} label="Case Title" required was={was('name')} wide>{input('name', { maxLength: 220, placeholder: 'e.g. Raza vs Federation of Pakistan' })}</Field>
            <Field error={errorOf('case_type')} label="Case Type" required was={was('case_type')}><select aria-invalid={Boolean(errorOf('case_type'))} name="case_type" onChange={(event) => set('case_type', event.target.value)} value={values.case_type}><option value="">Select case type</option>{types.map((type) => <option key={type} value={type}>{typeLabel(type)}</option>)}</select></Field>
            {plain('start_date', 'Opening Date', { type: 'date' }, 'Optional')}
            {isFirm && <Field error={errorOf('responsible_lawyer')} hint="Optional" label="Responsible Lawyer" was={was('responsible_lawyer')} wide><select name="responsible_lawyer" onChange={(event) => set('responsible_lawyer', event.target.value)} value={values.responsible_lawyer}><option value="">Select a lawyer</option>{lawyers.map((member) => <option key={member.id} value={member.id}>{names.lawyers.get(String(member.id))}</option>)}</select></Field>}
            <Field error={errorOf('description')} hint={`Optional · ${values.description.length} / ${Math.max(SUMMARY_LIMIT, saved.description.length)}`} label="Case Summary" was={was('description')} wide><textarea maxLength={Math.max(SUMMARY_LIMIT, saved.description.length)} name="description" onChange={(event) => set('description', event.target.value)} placeholder="What the case is about, in a few lines" rows={4} value={values.description} /></Field>
          </div>}

          {step === 1 && <div className="cs-fields">
            <Field error={errorOf('court')} hint="Pick a court, or type one that is not listed" label="Court / Forum" was={was('court')}>{input('court', { list: 'case-courts', onBlur: () => { const match = matchCourtOption(values.court, courts); if (match && match !== values.court) set('court', match) }, placeholder: 'Search or type a court' })}<datalist id="case-courts">{courts.map((court) => <option key={court} value={court} />)}</datalist></Field>
            {plain('city', 'City / District', { placeholder: 'e.g. Lahore' })}
            {plain('case_number', 'Case Number', { placeholder: 'Leave blank if not assigned' }, 'Use the court format, e.g. WP-2026-0412')}
            {plain('judge_bench_officer', 'Judge / Bench', { placeholder: 'e.g. Justice Ayesha Malik' })}
            {plain('fir_diary', 'FIR / Diary Number', { placeholder: criminal ? 'Enter the FIR or diary number' : '' }, criminal ? 'Recommended for criminal matters' : 'Optional · criminal matters')}
            {plain('police_station', 'Police Station', {}, criminal ? 'Recommended for criminal matters' : 'Optional · criminal matters')}
            {plain('opposing_party', 'Opposing Party', { placeholder: 'Person, company or department' })}
            {plain('opposing_counsel', 'Opposing Counsel')}
          </div>}

          {step === 2 && [['Basic details', BASIC_FIELDS.filter(([field]) => isFirm || field !== 'responsible_lawyer'), 0], ['Court & parties', COURT_FIELDS, 1]].map(([name, fields, index]) => <Review changed={changed} fields={fields} isEdit={isEdit} key={name} names={names} onEdit={() => goTo(index)} saved={saved} title={name} values={values} />)}
        </form>
      </div>

      <footer className="cl-savebar">
        <button className="lw-btn is-text" onClick={() => (isDirty ? setDialog('leave') : leave(home))} type="button">Cancel</button>
        <span role="status"><Sym name={status[0]} size={18} />{status[1]}</span>
        {step > 0 && <button className="lw-btn is-outline" onClick={() => goTo(step - 1)} type="button"><Sym name="arrow_back" size={20} />Back</button>}
        {!isEdit && <button className="lw-btn is-text" onClick={saveDraft} type="button">Save Draft</button>}
        <button className="lw-btn is-primary" disabled={busy || (step === 2 && isEdit && !isDirty)} form="case-form" type="submit">{busy ? <><Sym className="lw-spin" name="progress_activity" size={20} />Saving…</> : step < 2 ? <>Continue<Sym name="arrow_forward" size={20} /></> : <><Sym name="check" size={20} />{isEdit ? 'Update Case' : 'Create Case'}</>}</button>
      </footer>

      {dialog === 'client' && <QuickClient onClose={() => setDialog('')} onCreated={(client) => { setAdded((current) => [client, ...current]); set('client', String(client.id)); setDialog('') }} />}
      {dialog === 'leave' && (isEdit
        ? <Dialog cancelLabel="Keep editing" className="is-small" footer={<button className="lw-btn is-primary" type="submit">Discard changes</button>} onClose={() => setDialog('')} onSubmit={() => leave(home)} title="Discard unsaved changes?"><p>You edited {plural(changed.length, 'field')} in {saved.name}. If you leave now, these changes will be lost.</p></Dialog>
        : <Dialog cancelLabel="Keep editing" className="is-small" footer={<><button className="lw-btn is-outline" onClick={() => { if (autosaves) clearCaseDraft(); leave(home) }} type="button">Discard</button>{autosaves && <button className="lw-btn is-primary" type="submit">Keep draft</button>}</>} onClose={() => setDialog('')} onSubmit={() => { if (!autosaves) return; try { saveCaseDraft(values); leave(home) } catch (reason) { setSaveError(reason.message); setDialog('') } }} title="Leave this case?"><p>{autosaves ? 'The case is not created yet. Keep the draft in this browser to finish it later, or discard it.' : 'The case is not created yet. Use Save Draft to keep it; that replaces your older saved draft.'}</p></Dialog>)}
    </section>
  )
}

/** Each case gets a fresh form, so nothing of the last one is ever shown. */
function AddCase() {
  const { id } = useParams()
  return <CaseForm id={id} key={id || 'new'} />
}

export default AddCase
