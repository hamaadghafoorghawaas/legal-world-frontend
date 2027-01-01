import { useEffect, useRef, useState } from 'react'
import Dialog from '../../components/Dialog'
import DateInput from '../../components/DateInput'
import Sym from '../../components/Sym'
import { COURT_OPTIONS } from '../../data/courtOptions'
import { createHearing, fetchCustomCourts, fetchDefaultReminder, fetchHearingClashes } from '../../services/hearingService'
import { createTask, fetchDefaultPriority } from '../../services/taskReminderService'
import { formatPakistanDate, hearingDateError, hearingDateRange, pakistanDateTimeValue, pakistanToday, taskDateError, taskDateRange } from '../../utils/pakistanTime'
import { reminderMoments } from '../../utils/taskSchedule'
import { joinDots, plural, useLoad } from '../clients/clientData'
import { REPEAT_OPTIONS, TASK_TYPES } from '../task-reminder/taskOptions'
import { caseClient, closeCase, isFutureHearing, reopenCase, saveNote, updateCase } from './caseData'
import { Chips } from './CaseParts'

/** Runs a dialog's save once at a time and keeps its error. */
function useSave(run) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const running = useRef(false)
  const save = async () => {
    // A state update is too late for a second Enter press; this ref is not.
    if (running.current) return
    running.current = true
    setBusy(true)
    setError('')
    try {
      await run()
    } catch (reason) {
      setError(reason.message || 'This could not be saved. Try again.')
      setBusy(false)
    } finally {
      running.current = false
    }
  }
  return { busy, error, setError, save }
}

const need = (test, message) => { if (!test) throw new Error(message) }
const SaveButton = ({ busy, icon, children }) => <button className="lw-btn is-primary" disabled={busy} type="submit">{busy ? <Sym className="lw-spin" name="progress_activity" size={20} /> : icon && <Sym name={icon} size={20} />}{busy ? 'Saving…' : children}</button>
const ErrorLine = ({ children }) => children && <p className="is-alert" role="alert">{children}</p>
const Field = ({ label, hint, wide, children }) => <label className={`lx-field ${wide ? 'is-wide' : ''}`}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>

/* ---------- Close and reopen ---------- */

const CLOSING_REASONS = ['Decided', 'Settled', 'Withdrawn', 'Dismissed', 'Transferred', 'Other']
const OUTCOMES = ['Allowed', 'Dismissed', 'Settled', 'Withdrawn', 'Partly Allowed', 'Other']

export function CloseDialog({ item, hearings, onClose, onDone }) {
  const [form, setForm] = useState({ date: pakistanToday(), reason: '', outcome: '', hearings: 'keep', tasks: 'keep' })
  const future = hearings.filter(isFutureHearing).length
  const open = (item.tasks || []).filter((task) => !task.is_completed).length
  const set = (field) => (event) => setForm({ ...form, [field]: event.target.value })
  const { busy, error, save } = useSave(async () => {
    const opened = item.start_date?.slice(0, 10)
    need(form.date, 'Enter a closing date.')
    need(!opened || form.date >= opened, `The closing date cannot be before ${formatPakistanDate(opened)}, when the case opened.`)
    need(form.date <= pakistanToday(), 'The closing date cannot be in the future.')
    need(form.reason, 'Select a closing reason.')
    need(form.outcome, 'Select the final outcome.')
    await closeCase(item.id, { end_date: form.date, closing_reason: form.reason, final_outcome: form.outcome, future_hearings: form.hearings, future_tasks: form.tasks })
    onDone('Case closed. Its records are kept.')
  })
  const pick = (field, legend, options) => <fieldset className="lx-field"><legend>{legend}</legend><div className="lx-choices">{options.map(([value, label]) => <label key={value}><input checked={form[field] === value} name={`close-${field}`} onChange={() => setForm({ ...form, [field]: value })} type="radio" />{label}</label>)}</div></fieldset>
  return (
    <Dialog busy={busy} cancelLabel="Keep open" footer={<SaveButton busy={busy}>Close Case</SaveButton>} onClose={onClose} onSubmit={save} title="Close this case?">
      <p>{item.case_number || item.name} moves to Closed. Its hearings, documents and notes are kept, and you can reopen it any time.</p>
      <Field label="Closing date *"><DateInput max={pakistanToday()} onChange={set('date')} value={form.date} /></Field>
      <div className="cl-pair">
        <Field label="Closing reason *"><select onChange={set('reason')} value={form.reason}><option value="">Select</option>{CLOSING_REASONS.map((text) => <option key={text}>{text}</option>)}</select></Field>
        <Field label="Final outcome *"><select onChange={set('outcome')} value={form.outcome}><option value="">Select</option>{OUTCOMES.map((text) => <option key={text}>{text}</option>)}</select></Field>
      </div>
      {future > 0 && pick('hearings', plural(future, 'upcoming hearing'), [['keep', 'Keep scheduled'], ['cancel', 'Cancel']])}
      {open > 0 && pick('tasks', plural(open, 'open task'), [['keep', 'Keep in task list'], ['cancel', 'Mark as done']])}
      <ErrorLine>{error}</ErrorLine>
    </Dialog>
  )
}

export function ReopenDialog({ item, onClose, onDone }) {
  const [date, setDate] = useState(pakistanToday)
  const [reason, setReason] = useState('')
  const { busy, error, save } = useSave(async () => {
    need(date && date <= pakistanToday(), 'Enter a reopening date that is not in the future.')
    need(reason.trim(), 'Enter the reason for reopening this case.')
    await reopenCase(item.id, { date, reason: reason.trim() })
    onDone('Case reopened. Its closing details stay in History.')
  })
  return (
    <Dialog busy={busy} footer={<SaveButton busy={busy}>Reopen Case</SaveButton>} onClose={onClose} onSubmit={save} title="Reopen this case?">
      <p>The case becomes active again. Its earlier records and closing details stay in History.</p>
      <Field label="Reopening date *"><DateInput max={pakistanToday()} onChange={(event) => setDate(event.target.value)} value={date} /></Field>
      <Field label="Reason *"><textarea onChange={(event) => setReason(event.target.value)} placeholder="Why is this case being reopened?" rows={3} value={reason} /></Field>
      <ErrorLine>{error}</ErrorLine>
    </Dialog>
  )
}

/* ---------- Hearing ---------- */

const PURPOSES = ['Notice', 'Arguments', 'Evidence', 'Order', 'Bail', 'Reconciliation', 'Adjournment']
const HEARING_REMINDERS = ['Same day', '1 day before', '3 days before', '7 days before']
const PURPOSES_KEY = 'legal-world-hearing-purposes'
function ownPurposes() {
  try {
    const stored = JSON.parse(localStorage.getItem(PURPOSES_KEY) || '[]')
    return Array.isArray(stored) ? stored.map((text) => String(text || '').trim()).filter(Boolean) : []
  } catch {
    return []
  }
}

export function HearingDialog({ item, onClose, onDone }) {
  const [form, setForm] = useState({ date: '', time: '', open: false, court: item.court || '', purpose: '', reminders: null, notes: '' })
  const [purposes, setPurposes] = useState(() => [...new Set([...PURPOSES, ...ownPurposes()])])
  const [other, setOther] = useState(null)
  const [clash, setClash] = useState({ key: '', items: [] })
  const courts = useLoad(fetchCustomCourts)
  // null until the user picks: the default from Settings is used.
  const defaultReminder = useLoad(fetchDefaultReminder)
  const reminders = form.reminders || (defaultReminder.data ? [defaultReminder.data] : [])
  const set = (field) => (event) => setForm({ ...form, [field]: event.target.value })

  const slot = form.date && form.time && !form.open && !hearingDateError(form.date) ? `${form.date} ${form.time}` : ''
  useEffect(() => {
    if (!slot) return undefined
    let active = true
    const [date, time] = slot.split(' ')
    const timer = setTimeout(() => {
      fetchHearingClashes({ date, time }).then((items) => { if (active) setClash({ key: slot, items }) }).catch(() => {})
    }, 250)
    return () => { active = false; clearTimeout(timer) }
  }, [slot])
  const clashes = clash.key === slot ? clash.items : []

  const addPurpose = () => {
    const text = other.trim().replace(/\s+/g, ' ')
    const known = purposes.find((purpose) => purpose.toLowerCase() === text.toLowerCase())
    if (text && !known) {
      setPurposes([...purposes, text])
      localStorage.setItem(PURPOSES_KEY, JSON.stringify([...ownPurposes(), text]))
    }
    if (text) setForm({ ...form, purpose: known || text })
    setOther(null)
  }

  const { busy, error, save } = useSave(async () => {
    need(form.date, 'Enter the hearing date.')
    need(!hearingDateError(form.date), `${hearingDateError(form.date)}.`)
    need(form.date >= pakistanToday(), 'The hearing date cannot be in the past.')
    need(form.open || form.time, 'Enter the time, or tick “Time not fixed”.')
    need(form.court.trim(), 'Enter the court or forum.')
    const chosenReminders = form.reminders || [await fetchDefaultReminder()]
    const hearing = await createHearing({
      case_id: Number(item.id), client_id: item.client || null, case_title: item.name, case_number: item.case_number || '', city: item.city || '',
      // Typed times are Pakistan time. A date-only hearing is kept at 09:00.
      hearing_datetime: pakistanDateTimeValue(form.date, form.open ? '09:00' : form.time), time_not_fixed: form.open,
      court_forum: form.court.trim(), purpose: form.purpose, notes: form.notes.trim(), reminder: chosenReminders.join(', '), preparation_status: 'Pending',
    })
    onDone(`Hearing added for ${formatPakistanDate(hearing.hearing_datetime)}.`)
  })

  return (
    <Dialog busy={busy} footer={<SaveButton busy={busy}>Save</SaveButton>} onClose={onClose} onSubmit={save} title="Add Hearing">
      <div className="cl-pair">
        <Field label="Hearing Date *"><DateInput max={hearingDateRange().max} min={pakistanToday()} onChange={set('date')} value={form.date} /></Field>
        <Field label={form.open ? 'Time (Pakistan)' : 'Time (Pakistan) *'}><input disabled={form.open} onChange={set('time')} type="time" value={form.open ? '' : form.time} /></Field>
      </div>
      <label className="cl-check"><input checked={form.open} onChange={(event) => setForm({ ...form, open: event.target.checked })} type="checkbox" />Time not fixed: the court has not given a time yet</label>
      {clashes.length > 0 && <div className="cl-banner is-warning" role="status"><Sym name="warning" size={20} /><p>You have another hearing at this time: {clashes.map((hearing) => `${hearing.case_title} (${hearing.court_forum || 'court not added'})`).join(', ')}.</p></div>}
      <Field hint={item.court && form.court === item.court ? 'From this case. Change it if the hearing is elsewhere' : ''} label="Court / Forum *"><input list="hearing-courts" onChange={set('court')} placeholder="Search or type a court" value={form.court} /></Field>
      <datalist id="hearing-courts">{[...new Set([...COURT_OPTIONS, ...(courts.data || []).map((court) => court.name)])].map((court) => <option key={court} value={court} />)}</datalist>
      <div className="lx-field"><span>Purpose</span>
        <Chips label="Purpose" onPick={(purpose) => (purpose === '+' ? setOther('') : setForm({ ...form, purpose: form.purpose === purpose ? '' : purpose }))} options={[...purposes, ...(other === null ? [['+', '+ Other']] : [])]} value={form.purpose} />
        {other !== null && <div className="cs-inline"><input aria-label="New purpose" autoFocus maxLength={80} onChange={(event) => setOther(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addPurpose() } }} placeholder="Type a purpose" value={other} /><button className="lw-btn is-tonal" onClick={addPurpose} type="button">Add</button></div>}
      </div>
      <div className="lx-field"><span>Reminders</span>
        <Chips label="Reminders" onPick={(text) => setForm({ ...form, reminders: text ? HEARING_REMINDERS.filter((other_) => (other_ === text) !== reminders.includes(other_)) : [] })} options={[['', 'No reminder'], ...HEARING_REMINDERS]} value={reminders.length ? reminders : form.reminders || !defaultReminder.loading ? [''] : []} />
      </div>
      <Field label="Notes (Optional)"><textarea onChange={set('notes')} rows={3} value={form.notes} /></Field>
      <ErrorLine>{error}</ErrorLine>
    </Dialog>
  )
}

/* ---------- Task ---------- */

const TASK_REMINDERS = [['none', 'No reminder'], ['same day', 'On the due date'], ['1 day before', '1 day before'], ['3 days before', '3 days before'], ['7 days before', '7 days before'], ['multiple', '3 days, 1 day and on the day']]

export function TaskDialog({ item, onClose, onDone }) {
  const [form, setForm] = useState({ title: '', type: 'general', priority: '', date: '', time: '', reminder: '1 day before', repeat: 'none', notes: '' })
  const set = (field) => (event) => setForm({ ...form, [field]: event.target.value })
  const defaultPriority = useLoad(fetchDefaultPriority)
  const priority = form.priority || defaultPriority.data || ''
  // A repeating task follows its repeat, so the one-time reminder is not used.
  const repeats = form.repeat !== 'none'
  const moments = reminderMoments({ dueDate: form.date, dueTime: form.time, reminder: repeats ? 'none' : form.reminder })
  const tooLate = moments.length > 0 && moments.every((moment) => moment.past)
  const { busy, error, save } = useSave(async () => {
    need(form.title.trim(), 'Enter a task title.')
    need(form.date, 'Enter a due date.')
    need(!taskDateError(form.date), `${taskDateError(form.date)}.`)
    need(!tooLate, 'The reminder time has already passed. Choose a later reminder or No reminder.')
    await createTask({
      title: form.title.trim(), task_type: form.type, description: form.notes.trim(), client_id: item.client || null, case_id: Number(item.id), hearing_id: null,
      court_forum: item.court || '', case_number: item.case_number || '', due_date: form.date, due_time: form.time || null,
      reminder: form.reminder, reminders: form.reminder === 'multiple' ? [3, 1, 0] : undefined, custom_reminder_days: null, repeat: form.repeat,
      priority: priority || await fetchDefaultPriority(), status: 'Pending', assigned: null, support: null, notify: 'Lawyer only', internal_note: '',
    })
    onDone('Task added.')
  })
  return (
    <Dialog busy={busy} footer={<SaveButton busy={busy}>Save Task</SaveButton>} onClose={onClose} onSubmit={save} title="Add Task">
      <Field label="Task title *"><input maxLength={220} onChange={set('title')} placeholder="e.g. Draft written arguments" value={form.title} /></Field>
      <div className="cl-pair">
        <Field label="Task type"><select onChange={set('type')} value={form.type}>{TASK_TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}</select></Field>
        <Field label="Case"><input disabled value={item.name} /></Field>
      </div>
      <div className="lx-field"><span>Priority</span><Chips label="Priority" onPick={(picked) => setForm({ ...form, priority: picked })} options={['High', 'Medium', 'Low']} value={priority} /></div>
      <div className="cl-pair">
        <Field label="Due date *"><DateInput {...taskDateRange()} onChange={set('date')} value={form.date} /></Field>
        <Field label="Due time"><input onChange={set('time')} type="time" value={form.time} /></Field>
        <Field label="Reminder"><select disabled={repeats} onChange={set('reminder')} value={form.reminder}>{TASK_REMINDERS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
        <Field label="Repeat"><select onChange={set('repeat')} value={form.repeat}>{REPEAT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></Field>
      </div>
      {tooLate && !error && <p className="is-alert">This reminder time has already passed. Choose a later reminder or No reminder.</p>}
      <Field label="Notes"><textarea onChange={set('notes')} rows={3} value={form.notes} /></Field>
      <ErrorLine>{error}</ErrorLine>
    </Dialog>
  )
}

/* ---------- Party and note ---------- */

const PARTY_ROLES = ['Respondent', 'Defendant', 'Plaintiff', 'Petitioner', 'Department', 'Other']

export function PartyDialog({ item, onClose, onDone }) {
  const [form, setForm] = useState({ role: 'Respondent', side: 'opposing', name: '', phone: '', email: '' })
  const set = (field) => (event) => setForm({ ...form, [field]: event.target.value })
  const { busy, error, save } = useSave(async () => {
    need(form.name.trim(), 'Enter the party name.')
    const party = { name: form.name.trim(), side: form.side, role: form.role, contact_details: joinDots(form.phone.trim(), form.email.trim()) }
    await updateCase(item.id, { opposing_parties: [...(item.opposing_parties || []), party] })
    onDone('Party added.')
  })
  return (
    <Dialog busy={busy} footer={<SaveButton busy={busy}>Add party</SaveButton>} onClose={onClose} onSubmit={save} title="Add Another Party">
      <div className="cl-pair">
        <Field label="Role *"><select onChange={set('role')} value={form.role}>{PARTY_ROLES.map((role) => <option key={role}>{role}</option>)}</select></Field>
        <Field label="Side *"><select onChange={set('side')} value={form.side}><option value="opposing">Opposing side</option><option value="client">{caseClient(item) ? 'Client’s side' : 'Our side'}</option></select></Field>
      </div>
      <Field label="Name *"><input maxLength={240} onChange={set('name')} placeholder="Person, company or department" value={form.name} /></Field>
      <div className="cl-pair">
        <Field label="Phone"><input inputMode="tel" maxLength={40} onChange={set('phone')} value={form.phone} /></Field>
        <Field label="Email"><input maxLength={200} onChange={set('email')} type="email" value={form.email} /></Field>
      </div>
      <ErrorLine>{error}</ErrorLine>
    </Dialog>
  )
}

export function NoteDialog({ item, note, onClose, onDone }) {
  const [form, setForm] = useState({ subject: note?.subject || '', body: note?.body || '' })
  const { busy, error, save } = useSave(async () => {
    const values = { subject: form.subject.trim(), body: form.body.trim() }
    need(values.subject && values.body, 'Enter both a title and a note.')
    await saveNote(note?.id, note ? values : { ...values, case: item.id, note_type: 'Internal', visibility: 'internal', communication_at: new Date().toISOString() })
    onDone(note ? 'Note updated.' : 'Note added.')
  })
  return (
    <Dialog busy={busy} footer={<SaveButton busy={busy}>Save note</SaveButton>} onClose={onClose} onSubmit={save} title={note ? 'Edit Note' : 'Add New Note'}>
      <Field label="Title *"><input maxLength={240} onChange={(event) => setForm({ ...form, subject: event.target.value })} placeholder="e.g. Client meeting" value={form.subject} /></Field>
      <Field hint={note ? '' : 'Saved with your name, date and time'} label="Note *"><textarea onChange={(event) => setForm({ ...form, body: event.target.value })} placeholder="Write your observations or instructions" rows={5} value={form.body} /></Field>
      <ErrorLine>{error}</ErrorLine>
    </Dialog>
  )
}
