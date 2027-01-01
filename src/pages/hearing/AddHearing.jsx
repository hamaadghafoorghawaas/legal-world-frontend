import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Dialog from '../../components/Dialog'
import DateInput from '../../components/DateInput'
import Sym from '../../components/Sym'
import { COURT_OPTIONS } from '../../data/courtOptions'
import { createCustomCourt, createHearing, fetchCustomCourts, fetchDefaultReminder, fetchHearing, fetchHearingClashes, updateHearing } from '../../services/hearingService'
import { showSuccessToast } from '../../utils/appToast'
import { hearingDraft } from '../../utils/caseDraftStorage'
import { formatDateTime } from '../../utils/datePreferences'
import { formatPakistanTime, hearingCourt, hearingDateError, hearingDateRange, pakistanDateTimeValue, pakistanTimeValue, pakistanToday } from '../../utils/pakistanTime'
import { Field } from '../billing/BillingParts'
import { Path } from '../briefcase/BriefcaseParts'
import { caseClient, fetchCaseHearings, fetchCases, isUpcoming, typeLabel } from '../case-management/caseData'
import { Chips } from '../case-management/CaseParts'
import { StageChip } from '../clients/ClientOverview'
import { joinDots, plural, useLoad } from '../clients/clientData'
import { EmptyState } from '../clients/ClientParts'
import CasePicker from './CasePicker'
import { allPurposes, caseName, dayOf, fromToday, longDay, REMINDERS, resultLine, saveOwnPurpose, splitReminders, timeText } from './hearingData'

const blank = { caseId: '', court: '', caseNumber: '', date: '', time: '', open: false, purpose: '', reminder: '', notes: '', bench: '', judge: '', listNumber: '' }
const FIELDS = Object.keys(blank)
const LIST = '/court-deadlines'
/** A new form keeps reminder as null, "not chosen yet", so it follows the default from Settings until the user picks. */
const withReminder = (values, reminder) => (values && values.reminder === null ? { ...values, reminder } : values)

const formFrom = (hearing) => ({
  caseId: String(hearing.case_id || ''), court: hearing.court_forum || '', caseNumber: hearing.case_number || '', date: dayOf(hearing), open: Boolean(hearing.time_not_fixed),
  time: hearing.time_not_fixed ? '' : pakistanTimeValue(hearing.hearing_datetime), purpose: hearing.purpose || '', reminder: splitReminders(hearing.reminder).join(', '),
  notes: hearing.notes || '', bench: hearing.bench || '', judge: hearing.judge_bench_officer || '', listNumber: hearing.cause_list_no || '',
})

function CaseCard({ item }) {
  const load = useLoad(() => fetchCaseHearings(item))
  const list = load.data || []
  const next = list.find(isUpcoming)
  const last = list.filter((hearing) => !isUpcoming(hearing) && hearing.status !== 'Cancelled').at(-1)
  const facts = [
    ['Case number', item.case_number], ['Client', caseClient(item)], ['Court', item.court],
    ['Last hearing', last && joinDots(longDay(last.hearing_datetime), resultLine(last).slice(0, 80) || last.purpose)], ['Next hearing', next && longDay(next.hearing_datetime)],
  ]
  return <><p className="hr-case-name"><b>{item.name}</b></p><StageChip status={item.status} /><dl className="bf-facts">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd className={value ? undefined : 'is-blank'}>{value || (load.loading && /hearing/.test(label) ? '…' : /hearing/.test(label) ? 'None' : 'Not added')}</dd></div>)}</dl></>
}

function HearingForm({ id }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const isEdit = Boolean(id)
  const [start] = useState(() => ({ ...blank, reminder: null, date: /^\d{4}-\d{2}-\d{2}$/.test(params.get('date') || '') ? params.get('date') : '' }))
  const [draft, setDraft] = useState(() => (isEdit ? null : hearingDraft.load()))
  const [edited, setEdited] = useState(null)
  const [showErrors, setShowErrors] = useState(false)
  const [hidePast, setHidePast] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [busy, setBusy] = useState(false)
  const [savedAt, setSavedAt] = useState(null)
  const [leaving, setLeaving] = useState(false)
  const [purposes, setPurposes] = useState(() => allPurposes())
  const [other, setOther] = useState(null)
  const [newCourt, setNewCourt] = useState(null)
  const [courtError, setCourtError] = useState('')
  const [clash, setClash] = useState({ slot: '', items: [] })
  const done = useRef(false)
  const card = useRef(null)

  const loaded = useLoad(() => fetchHearing(id), isEdit)
  const cases = useLoad(() => fetchCases(false))
  const customCourts = useLoad(fetchCustomCourts)
  const defaultReminder = useLoad(fetchDefaultReminder, !isEdit)

  const saved = useMemo(() => (isEdit ? loaded.data && formFrom(loaded.data) : start), [isEdit, loaded.data, start])
  const values = useMemo(() => withReminder(edited || saved, defaultReminder.data || ''), [edited, saved, defaultReminder.data])
  const initial = withReminder(saved, defaultReminder.data || '')
  const changed = values ? FIELDS.filter((field) => values[field] !== initial[field]) : []
  const isDirty = changed.length > 0
  const autosaves = !isEdit && !draft

  useEffect(() => {
    if (!autosaves || !isDirty) return undefined
    const timer = setTimeout(() => {
      if (done.current) return
      try { setSavedAt(hearingDraft.save(values).savedAt) } catch { /* The Save Draft button says why. */ }
    }, 800)
    return () => clearTimeout(timer)
  }, [autosaves, isDirty, values])
  useEffect(() => {
    if (!isDirty) return undefined
    const warn = (event) => { if (!done.current) event.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [isDirty])

  const slot = values?.date && values.time && !values.open && !hearingDateError(values.date) ? `${values.date} ${values.time}` : ''
  useEffect(() => {
    if (!slot) return undefined
    let active = true
    const [date, time] = slot.split(' ')
    const timer = setTimeout(() => {
      fetchHearingClashes({ date, time, excludeId: id }).then((items) => { if (active) setClash({ slot, items }) }).catch(() => {})
    }, 250)
    return () => { active = false; clearTimeout(timer) }
  }, [slot, id])
  const clashes = clash.slot === slot ? clash.items : []

  const title = isEdit ? 'Edit Hearing' : 'Add Hearing'
  const home = isEdit ? `${LIST}/${id}/details` : LIST
  const steps = [['Hearings & Calendar', LIST], ...(isEdit ? [['Hearing', home]] : [])]
  const leave = (to, options) => { done.current = true; navigate(to, options) }

  if (!values) {
    return (
      <section aria-label={title} className="lw-dash cl-page bf-page hr-page">
        <Path steps={steps}>{title}</Path>
        <section className="lw-card">{loaded.error
          ? <EmptyState action={<button className="lw-btn is-tonal" onClick={loaded.reload} type="button"><Sym name="refresh" size={20} />Try again</button>} icon="cloud_off" title="We couldn’t load this hearing">It may have been deleted, or the connection was lost.</EmptyState>
          : <div aria-label="Loading hearing" className="lw-skeleton-rows" role="status">{[1, 2, 3, 4].map((row) => <div key={row}><span><b /><b /></span><span><b /><b /></span></div>)}</div>}</section>
      </section>
    )
  }

  const set = (next) => { setEdited((current) => ({ ...(current || saved), ...next })); setSaveError('') }
  const input = (field) => (event) => set({ [field]: event.target.value })

  // Closed cases get no new hearings; the case of the hearing being edited stays.
  const own = loaded.data
  const options = (cases.data || []).filter((item) => item.status !== 'Closed' || String(item.id) === saved.caseId)
  if (own?.case_id && !options.some((item) => String(item.id) === String(own.case_id))) options.push({ ...own.case_detail, id: own.case_id, name: caseName(own), case_number: own.case_number, court: own.court_forum, partial: true })
  const chosen = options.find((item) => String(item.id) === values.caseId)
  const pickCase = (item) => {
    // What came from the last case is replaced; what the user typed stays.
    const typedCourt = values.court && values.court !== chosen?.court
    const typedNumber = values.caseNumber && values.caseNumber !== chosen?.case_number
    set({ caseId: String(item.id), court: typedCourt ? values.court : item.court || '', caseNumber: typedNumber ? values.caseNumber : item.case_number || '' })
  }
  const courts = [...new Set([...COURT_OPTIONS, ...(customCourts.data || []).map((court) => court.name), values.court].filter(Boolean))]
  const today = pakistanToday()
  const moved = !isEdit || changed.some((field) => ['date', 'time', 'open'].includes(field))
  // Also true for a moment while a year is typed (0002, 0020, 0202), so it is only shown on saving.
  const oddYear = moved ? hearingDateError(values.date) : ''
  const isPast = Boolean(values.date) && !oddYear && moved && (values.time && !values.open ? new Date(pakistanDateTimeValue(values.date, values.time)) < new Date() : values.date < today)
  const errors = {
    caseId: !values.caseId && !(isEdit && !saved.caseId) && 'Choose a case to continue',
    court: !values.court && 'Choose a court to continue',
    date: values.date ? oddYear : 'Enter the hearing date',
    time: !values.open && !values.time && 'Enter the time, or tick “Time not fixed yet”',
  }
  const errorOf = (field) => (showErrors && errors[field]) || ''
  const reminders = values.reminder ? values.reminder.split(', ') : []

  const addPurpose = () => {
    const text = (other || '').trim().replace(/\s+/g, ' ')
    const known = purposes.find((purpose) => purpose.toLowerCase() === text.toLowerCase())
    if (text && !known) { saveOwnPurpose(text); setPurposes([...purposes, text]) }
    if (text) set({ purpose: known || text })
    setOther(null)
  }
  const addCourt = async () => {
    const name = (newCourt || '').trim().replace(/\s+/g, ' ')
    if (!name) { setNewCourt(null); return }
    try {
      const court = await createCustomCourt(name)
      customCourts.reload()
      set({ court: court.name })
      setNewCourt(null)
      setCourtError('')
    } catch (error) { setCourtError(error.message || 'This court could not be added.') }
  }
  const focusOn = (name) => setTimeout(() => card.current?.querySelector(`[name="${name}"]`)?.focus(), 0)

  const save = async () => {
    if (busy) return
    const first = Object.keys(errors).find((field) => errors[field])
    if (first) { setShowErrors(true); focusOn(first); return }
    setBusy(true)
    setSaveError('')
    // Saved before the default arrived: wait for it instead of saving without a reminder.
    const reminder = !isEdit && (edited || saved).reminder === null ? await fetchDefaultReminder() : values.reminder
    const every = {
      caseId: { case_id: Number(values.caseId) || null, client_id: Number(chosen?.client?.id || chosen?.client) || null, case_title: chosen?.name || (own && caseName(own)) || '', city: chosen?.city || '' },
      court: { court_forum: values.court }, caseNumber: { case_number: values.caseNumber.trim() }, purpose: { purpose: values.purpose }, reminder: { reminder }, notes: { notes: values.notes.trim() },
      bench: { bench: values.bench.trim() }, judge: { judge_bench_officer: values.judge.trim() }, listNumber: { cause_list_no: values.listNumber.trim() },
    }
    // A hearing without a time is kept at 09:00 and marked "Time not fixed".
    const when = { hearing_datetime: pakistanDateTimeValue(values.date, values.open ? '09:00' : values.time), time_not_fixed: values.open }
    const body = Object.assign({}, ...Object.entries(every).filter(([field]) => !isEdit || changed.includes(field)).map(([, part]) => part), moved && when)
    // A cancelled hearing that gets a new date is on the calendar again, and so is a completed one moved to a later day.
    if (isEdit && moved && (['Cancelled', 'Postponed'].includes(own.status) || (own.status === 'Completed' && values.date > pakistanToday()))) body.status = 'Scheduled'
    try {
      const hearing = isEdit ? await updateHearing(id, body) : await createHearing({ ...body, preparation_status: 'Pending' })
      if (!isEdit) hearingDraft.clear()
      showSuccessToast(isEdit ? 'Hearing updated.' : `Hearing added for ${longDay(values.date)}.`)
      // A past hearing goes on to its page, where the result is recorded next.
      if (isEdit || isPast) leave(`${LIST}/${hearing.id}/details`, { replace: true })
      else leave(LIST, { replace: true })
    } catch (error) {
      setSaveError(error.message || 'The hearing could not be saved. Check your connection and try again.')
      setBusy(false)
    }
  }
  const saveDraft = () => {
    if (!isDirty) { setSaveError('Add some hearing details before saving a draft.'); return }
    try {
      hearingDraft.save(values)
      showSuccessToast('Draft saved. Open Add Hearing to continue.')
      leave(LIST)
    } catch (error) { setSaveError(error.message || 'The draft could not be saved in this browser.') }
  }

  const back = () => (isDirty ? setLeaving(true) : leave(home))
  const status = isEdit ? ['edit', isDirty ? plural(changed.length, 'unsaved change') : 'No changes yet']
    : savedAt ? ['check_circle', `Draft saved at ${formatPakistanTime(savedAt)}`] : ['info', isDirty ? 'Not saved yet' : 'Your draft saves as you type']
  const draftCase = draft && (cases.data || []).find((item) => String(item.id) === draft.values.caseId)
  const ownPicked = purposes.includes(values.purpose) || !values.purpose ? purposes : [...purposes, values.purpose]

  return (
    <section aria-label={title} className="lw-dash cl-page cl-add bf-page hr-page">
      <header className="cl-head">
        <div><Path steps={steps}>{title}</Path><h1>{title}</h1><p>{isEdit ? 'Changes are saved only when you choose Update Hearing.' : 'Takes under a minute. We remind you before the date.'}</p></div>
      </header>

      {draft && <div className="cl-banner cs-draft" role="status"><Sym name="edit_note" size={20} /><p>You have a saved draft: <b>{draftCase?.name || (draft.values.date ? longDay(draft.values.date) : 'Untitled hearing')}</b>{draft.savedAt && ` · ${formatDateTime(draft.savedAt, '')}`}</p><button className="lw-link" onClick={() => { hearingDraft.clear(); setDraft(null) }} type="button">Discard</button><button className="lw-btn is-tonal" onClick={() => { setEdited({ ...blank, ...draft.values }); setDraft(null) }} type="button">Resume draft</button></div>}
      {saveError && <div className="cl-banner is-error bf-error" role="alert"><Sym name="error" size={20} /><p>{saveError}</p></div>}
      {isPast && !hidePast && <div className="cl-banner is-warning hr-past" role="status"><Sym name="warning" size={20} /><p>This date {values.time && !values.open ? 'and time have' : 'has'} already passed. Change the date, or save it as a past hearing and record its result next.</p><button className="lw-link" onClick={() => focusOn('date')} type="button">Change date</button><button aria-label="Dismiss" className="lw-icon-btn" onClick={() => setHidePast(true)} type="button"><Sym name="close" size={20} /></button></div>}

      <div className="cl-form-grid">
        <form className="lw-card cs-form hr-form" id="hearing-form" noValidate onSubmit={(event) => { event.preventDefault(); save() }} ref={card}>
          <h2>Case &amp; court</h2>
          <div className="cs-fields">
            <Field error={errorOf('caseId')} hint={cases.error ? '' : chosen ? joinDots(chosen.case_number, caseClient(chosen) && `Client: ${caseClient(chosen)}`, typeLabel(chosen.case_type)) : cases.loading ? 'Loading your cases…' : ''} label="Case" required={!(isEdit && !saved.caseId)} wide><CasePicker cases={options} disabled={cases.loading && !options.length} invalid={Boolean(errorOf('caseId'))} onPick={pickCase} value={values.caseId} /></Field>
            {cases.error && <p className="is-wide is-alert" role="alert">Your cases could not be loaded. <button className="lw-link" onClick={cases.reload} type="button">Try again</button></p>}
            <div className="hr-court">
              <Field error={errorOf('court')} hint={chosen?.court && values.court === chosen.court ? 'Filled from the case. Change it if this hearing is elsewhere.' : 'Where this hearing takes place'} label="Court" required><select aria-invalid={Boolean(errorOf('court'))} name="court" onChange={(event) => (event.target.value === '+' ? setNewCourt('') : set({ court: event.target.value }))} value={values.court}><option value="">Choose a court</option>{courts.map((court) => <option key={court}>{court}</option>)}<option value="+">+ Add another court…</option></select></Field>
              {newCourt !== null && <div className="cs-inline"><input aria-label="New court name" autoFocus maxLength={220} onChange={(event) => setNewCourt(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addCourt() } }} placeholder="Court name" value={newCourt} /><button className="lw-btn is-tonal" onClick={addCourt} type="button">Add</button></div>}
              {courtError && <small className="is-alert" role="alert">{courtError}</small>}
            </div>
            <Field hint="Optional: as written on the cause list" label="Case number"><input maxLength={120} name="caseNumber" onChange={input('caseNumber')} placeholder="e.g. WP-2026-0412" value={values.caseNumber} /></Field>
          </div>

          <div><h2>Date &amp; time</h2><p>Pakistan time (PKT, UTC+5)</p></div>
          <div className="cs-fields">
            <Field error={errorOf('date')} hint={values.date && !oddYear ? (isPast && values.date < today ? 'This date has passed' : fromToday(values.date)) : ''} label="Hearing date" required><DateInput {...hearingDateRange()} aria-invalid={Boolean(errorOf('date'))} name="date" onChange={(event) => { set({ date: event.target.value }); setHidePast(false) }} value={values.date} /></Field>
            <Field error={errorOf('time')} hint={values.open ? 'Time not fixed' : 'e.g. 10:30 AM'} label="Time" required={!values.open}><input aria-invalid={Boolean(errorOf('time'))} disabled={values.open} name="time" onChange={input('time')} type="time" value={values.open ? '' : values.time} /></Field>
            <label className="cl-check is-wide"><input checked={values.open} onChange={(event) => set({ open: event.target.checked })} type="checkbox" />Time not fixed yet (court will announce it on the cause list)</label>
            {clashes.length > 0 && <div className="cl-banner is-warning is-wide" role="status"><Sym name="warning" size={20} /><p>You have another hearing at this time: {clashes.map((hearing) => `${caseName(hearing)} (${hearingCourt(hearing)})`).join(', ')}.</p></div>}
          </div>

          <div className="lx-field"><span>Purpose</span>
            <Chips label="Purpose" onPick={(purpose) => (purpose === '+' ? setOther('') : set({ purpose: values.purpose === purpose ? '' : purpose }))} options={[...ownPicked, ...(other === null ? [['+', '+ Other']] : [])]} value={values.purpose} />
            {other !== null && <div className="cs-inline"><input aria-label="New purpose" autoFocus maxLength={80} onChange={(event) => setOther(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addPurpose() } }} placeholder="Type a purpose" value={other} /><button className="lw-btn is-tonal" onClick={addPurpose} type="button">Add</button></div>}
          </div>
          <div className="lx-field"><span>Reminders</span><small>Pick as many as you like</small>
            <Chips label="Reminders" onPick={(text) => set({ reminder: text ? REMINDERS.filter((item) => (item === text) !== reminders.includes(item)).join(', ') : '' })} options={[['', 'No reminder'], ...REMINDERS]} value={reminders.length ? reminders : !isEdit && defaultReminder.loading && (edited || saved).reminder === null ? [] : ['']} />
          </div>
          <Field hint="Visible only to your team" label="Preparation notes" wide><textarea name="notes" onChange={input('notes')} placeholder="e.g. Bring the original notice and the 2019 judgment" rows={4} value={values.notes} /></Field>
          {isEdit && <><h2>Court room details</h2><div className="cs-fields">
            <Field label="Bench / court room"><input maxLength={120} name="bench" onChange={input('bench')} placeholder="e.g. Court 4" value={values.bench} /></Field>
            <Field label="Judge"><input maxLength={220} name="judge" onChange={input('judge')} value={values.judge} /></Field>
            <Field label="Cause-list number"><input maxLength={120} name="listNumber" onChange={input('listNumber')} value={values.listNumber} /></Field>
          </div></>}
        </form>

        <aside className="lw-side-cards bf-aside">
          <section className="lw-card"><h2>Selected case</h2>{chosen && !chosen.partial ? <CaseCard item={chosen} key={chosen.id} /> : <p className="hr-case-name">{chosen ? chosen.name : 'Choose a case to see its client, court and last hearing here.'}</p>}</section>
          {!isEdit && <section className="lw-card hr-tip-card"><Sym name="lightbulb" size={20} /><div><b>After the hearing</b><p>Choose <b>Record result</b> on the hearing to log the order and set the next date in one step.</p></div></section>}
          {isEdit && own && <section className="lw-card"><h2>Saved as</h2><p className="hr-case-name">{joinDots(longDay(own.hearing_datetime), timeText(own))}</p><Link className="lw-link" to={home}>Open hearing<Sym name="chevron_right" size={18} /></Link></section>}
        </aside>
      </div>

      <footer className="cl-savebar">
        <button className="lw-btn is-text" onClick={back} type="button">Cancel</button>
        <span role="status"><Sym name={status[0]} size={18} />{status[1]}</span>
        {!isEdit && <button className="lw-btn is-outline" onClick={back} type="button"><Sym name="arrow_back" size={20} />Back</button>}
        {!isEdit && <button className="lw-btn is-text" onClick={saveDraft} type="button">Save Draft</button>}
        <button className="lw-btn is-primary" disabled={busy || (isEdit && !isDirty)} form="hearing-form" type="submit"><Sym className={busy ? 'lw-spin' : ''} name={busy ? 'progress_activity' : 'check'} size={20} />{busy ? 'Saving…' : isEdit ? 'Update Hearing' : 'Save Hearing'}</button>
      </footer>

      {leaving && <Dialog cancelLabel="Keep editing" className="is-small" footer={<><button className={`lw-btn ${isEdit ? 'is-primary' : 'is-outline'}`} onClick={() => { if (autosaves) hearingDraft.clear(); leave(home) }} type="button">Discard</button>{autosaves && <button className="lw-btn is-primary" type="submit">Keep draft</button>}</>} onClose={() => setLeaving(false)} onSubmit={() => { if (autosaves) saveDraft() }} title={isEdit ? 'Discard unsaved changes?' : 'Leave Add Hearing?'}><p>{isEdit ? `You changed ${plural(changed.length, 'field')}. If you leave now, these changes will be lost.` : 'Keep what you typed as a draft in this browser, or discard it.'}</p></Dialog>}
    </section>
  )
}

/** Each hearing gets a fresh form, so nothing of the last one is ever shown. */
function AddHearing() {
  const { id } = useParams()
  return <HearingForm id={id} key={id || 'new'} />
}

export default AddHearing
