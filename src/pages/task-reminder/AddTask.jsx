import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import Dialog from '../../components/Dialog'
import DateInput from '../../components/DateInput'
import Sym from '../../components/Sym'
import { isFirmWorkspace } from '../../data/workspaceAccess'
import { fetchHearings } from '../../services/hearingService'
import { createTask, fetchDefaultPriority, fetchTask, fetchTaskUsers, updateTask } from '../../services/taskReminderService'
import { showSuccessToast } from '../../utils/appToast'
import { taskDraft } from '../../utils/caseDraftStorage'
import { formatDateTime } from '../../utils/datePreferences'
import { formatPakistanTime, hearingCourt, pakistanToday, taskDateError, taskDateRange } from '../../utils/pakistanTime'
import { clockTime, dayMonthYearTime, isPastDue, taskDueLabel } from '../../utils/taskSchedule'
import { Field } from '../billing/BillingParts'
import { Path } from '../briefcase/BriefcaseParts'
import { caseClient, fetchCases } from '../case-management/caseData'
import { Chips } from '../case-management/CaseParts'
import { joinDots, plural, useLoad } from '../clients/clientData'
import { EmptyState } from '../clients/ClientParts'
import CasePicker from '../hearing/CasePicker'
import { byTime, caseName, dayOf, fromToday, isResolved, shortDate, timeText } from '../hearing/hearingData'
import { can, LIST, momentsOf, offsetsOf, offsetText, PRIORITIES, repeatOf, scheduleBody, timeOf } from './taskData'
import { REPEAT_OPTIONS, TASK_TYPES } from './taskOptions'
import { TaskHistory } from './TaskParts'

// No priority yet: the one from Settings is used until another is picked.
const blank = { title: '', type: 'general', caseId: '', client: '', hearing: '', priority: '', status: 'Pending', date: '', time: '', reminder: '1', customDays: '', repeat: 'none', lawyer: '', support: '', notes: '' }
const FIELDS = Object.keys(blank)
// The value of a choice is the days before the due date.
const REMINDERS = [['', 'None'], ['1', '1 day before'], ['0', 'On due date'], ['3,1,0', '3 days + 1 day + due date'], ['custom', 'Custom']]
const SCHEDULE = ['date', 'time', 'reminder', 'customDays', 'repeat']
const idOf = (value) => (value && typeof value === 'object' ? value.id : value) || ''
const clientIdOf = (item) => String(idOf(item?.client_detail) || idOf(item?.client) || item?.client_id || '')
const inApp = (path) => (/^\/(?!\/)/.test(path || '') ? path : LIST)

function formFrom(task) {
  const offsets = offsetsOf(task)
  const repeat = repeatOf(task)
  // Reminders this form does not offer are kept: one other day as "Custom", a set as a choice of its own.
  const isCustom = offsets.length === 1 && offsets[0] > 1
  return {
    title: task.title || '', type: TASK_TYPES.some((type) => type.value === task.task_type) ? task.task_type : 'general', caseId: String(task.case_id || ''), client: String(task.client_id || ''), hearing: String(task.hearing_id || ''),
    priority: task.priority || 'Medium', status: ['In Progress', 'Completed'].includes(task.work_status || task.status) ? task.work_status || task.status : 'Pending', date: task.due_date || '', time: timeOf(task),
    reminder: repeat !== 'none' ? '1' : isCustom ? 'custom' : offsets.join(','), customDays: isCustom ? String(offsets[0]) : '', repeat,
    lawyer: String(idOf(task.assigned)), support: String(idOf(task.support)), notes: task.description || '',
  }
}

function formFromLink(params) {
  const get = (name) => params.get(name) || ''
  return {
    ...blank, title: get('title'), type: TASK_TYPES.some((type) => type.value === get('taskType')) ? get('taskType') : 'general', client: get('client'), caseId: get('case'), hearing: get('hearing'),
    date: /^\d{4}-\d{2}-\d{2}$/.test(get('dueDate')) ? get('dueDate') : '', lawyer: get('assignedLawyer'), status: get('status') === 'In Progress' ? 'In Progress' : 'Pending',
  }
}

const daysOf = (values) => (values.repeat !== 'none' ? [] : values.reminder === 'custom' ? (/^\d+$/.test(values.customDays) ? [Number(values.customDays)] : []) : values.reminder.split(',').filter(Boolean).map(Number))
const withPriority = (values, priority) => values && { ...values, priority: values.priority || priority }
const personName = (user) => user.name || user.full_name || user.email

function PreparingFor({ hearing, values, moments }) {
  const [clock, half] = hearing.time_not_fixed ? ['—', 'not fixed'] : timeText(hearing).split(' ')
  const due = values.date && values.time && new Date(`${values.date}T${values.time}:00+05:00`)
  const gap = due && !hearing.time_not_fixed ? Math.round((new Date(hearing.hearing_datetime) - due) / 60_000) : null
  const lead = gap === null || gap >= 2880 ? '' : gap <= 0 ? 'Due after the hearing starts. ' : gap < 60 ? `Due ${plural(gap, 'minute')} before the hearing. ` : `Due ${plural(Math.round(gap / 60), 'hour')} before the hearing. `
  const next = moments.find((moment) => !moment.past)
  return (
    <section className="lw-card">
      <h2>Preparing for</h2>
      <ul><li className="lw-hearing tk-for">
        <time dateTime={hearing.hearing_datetime}><b>{clock}</b><small>{half}</small></time><i aria-hidden="true" />
        <div><b>{caseName(hearing)}</b><p>{joinDots(shortDate(hearing.hearing_datetime), hearingCourt(hearing), hearing.bench)}</p>{hearing.purpose && <small><Sym name="flag" size={16} />Purpose: {hearing.purpose}</small>}<Link className="lw-btn is-outline" to={`/court-deadlines/${hearing.id}/details`}><Sym name="edit_note" size={20} />Open hearing</Link></div>
      </li></ul>
      {(lead || next) && <p className={gap !== null && gap <= 0 ? 'is-alert' : undefined}>{lead}{next && `We will remind you on ${dayMonthYearTime(next.at)}.`}</p>}
    </section>
  )
}

function TaskForm({ id }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const isEdit = Boolean(id)
  const isFirm = isFirmWorkspace()
  // Where to go after saving, such as the case the task was opened from.
  const home = inApp(params.get('returnTo'))
  const [start] = useState(() => formFromLink(params))
  const [draft, setDraft] = useState(() => (isEdit ? null : taskDraft.load()))
  const [edited, setEdited] = useState(null)
  const [showErrors, setShowErrors] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [busy, setBusy] = useState(false)
  const [savedAt, setSavedAt] = useState(null)
  const [leaving, setLeaving] = useState(false)
  const [asking, setAsking] = useState(false)
  const done = useRef(false)
  const card = useRef(null)

  const loaded = useLoad(() => fetchTask(id), isEdit)
  const cases = useLoad(() => fetchCases(false))
  const users = useLoad(fetchTaskUsers, isFirm)
  const defaultPriority = useLoad(fetchDefaultPriority, !isEdit)
  const hearings = useLoad(fetchHearings, can.hearings())

  const saved = useMemo(() => (isEdit ? loaded.data && formFrom(loaded.data) : start), [isEdit, loaded.data, start])
  const values = useMemo(() => withPriority(edited || saved, defaultPriority.data || ''), [edited, saved, defaultPriority.data])
  const initial = withPriority(saved, defaultPriority.data || '')
  const changed = values ? FIELDS.filter((field) => values[field] !== initial[field]) : []
  const isDirty = changed.length > 0
  const autosaves = !isEdit && !draft

  useEffect(() => {
    if (!autosaves || !isDirty) return undefined
    const timer = setTimeout(() => {
      if (done.current) return
      try { setSavedAt(taskDraft.save(values).savedAt) } catch { /* Without a draft the form still works. */ }
    }, 800)
    return () => clearTimeout(timer)
  }, [autosaves, isDirty, values])
  useEffect(() => {
    if (!isDirty) return undefined
    const warn = (event) => { if (!done.current) event.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [isDirty])

  const title = isEdit ? 'Edit Task' : 'Add Task'
  const steps = [home.startsWith('/cases/') ? ['Case', home] : ['Tasks & Reminders', LIST]]
  const leave = (options) => { done.current = true; navigate(home, options) }

  if (!values) {
    return (
      <section aria-label={title} className="lw-dash cl-page bf-page hr-page tk-page">
        <Path steps={steps}>{title}</Path>
        <section className="lw-card">{loaded.error
          ? <EmptyState action={<button className="lw-btn is-tonal" onClick={loaded.reload} type="button"><Sym name="refresh" size={20} />Try again</button>} icon="cloud_off" title="We couldn’t load this task">It may have been deleted, or the connection was lost.</EmptyState>
          : <div aria-label="Loading task" className="lw-skeleton-rows" role="status">{[1, 2, 3, 4].map((row) => <div key={row}><span><b /><b /></span><span><b /><b /></span></div>)}</div>}</section>
      </section>
    )
  }

  const own = loaded.data
  const set = (next) => { setEdited((current) => ({ ...(current || saved), ...next })); setSaveError('') }
  const input = (field) => (event) => set({ [field]: event.target.value })

  // Closed cases get no new tasks; the case of the task being edited stays.
  const options = (cases.data || []).filter((item) => item.status !== 'Closed' || String(item.id) === values.caseId)
  if (own?.case_id && !options.some((item) => String(item.id) === String(own.case_id))) options.push({ id: own.case_id, name: own.case_name || own.case_number, case_number: own.case_number, client_id: own.client_id, client_name: own.client_name })
  const chosen = options.find((item) => String(item.id) === values.caseId)
  const clients = new Map([...(cases.data || []), ...options].filter(clientIdOf).map((item) => [clientIdOf(item), caseClient(item) || `Client ${clientIdOf(item)}`]))
  if (own?.client_id && !clients.has(String(own.client_id))) clients.set(String(own.client_id), own.client_name || 'Client')
  const pickCase = (item) => {
    const hearing = (hearings.data || []).find((entry) => String(entry.id) === values.hearing)
    set({ caseId: String(item.id), client: clientIdOf(item) || values.client, hearing: hearing && String(hearing.case_id) !== String(item.id) ? '' : values.hearing })
  }

  const isPrepTask = values.type === 'hearing_prep'
  const coming = (hearings.data || []).filter((hearing) => String(hearing.id) === values.hearing || (!isResolved(hearing) && dayOf(hearing) >= pakistanToday() && (!values.caseId || String(hearing.case_id) === values.caseId))).sort(byTime)
  const hearing = isPrepTask ? coming.find((item) => String(item.id) === values.hearing) : null
  const pickHearing = (event) => {
    const picked = coming.find((item) => String(item.id) === event.target.value)
    const item = picked && !values.caseId && options.find((entry) => String(entry.id) === String(picked.case_id))
    set({ hearing: event.target.value, ...(item ? { caseId: String(item.id), client: clientIdOf(item) || values.client } : {}) })
  }

  const offsets = daysOf(values)
  const scheduleChanged = !isEdit || changed.some((field) => SCHEDULE.includes(field))
  const checks = scheduleChanged && values.status !== 'Completed'
  // Also true for a moment while a year is typed (0002, 0020, 0202), so it is only shown on saving.
  const oddYear = !isEdit || changed.includes('date') ? taskDateError(values.date) : ''
  const isPast = !oddYear && isPastDue(values.date, values.time)
  const moments = oddYear ? [] : momentsOf(offsets, values.date, values.time)
  const allPast = moments.length > 0 && moments.every((moment) => moment.past)
  const errors = {
    title: !values.title.trim() && 'Enter a task title',
    date: values.date ? oddYear : 'Choose a due date',
    lawyer: isFirm && !values.lawyer && 'Choose the lawyer who will do this',
    customDays: values.reminder === 'custom' && values.repeat === 'none' && !(/^\d{1,4}$/.test(values.customDays) && Number(values.customDays) <= 3650) && 'Enter the number of days, up to 3650',
  }
  const errorOf = (field) => (showErrors && errors[field]) || ''
  const reminderProblem = checks && allPast && !isPast ? (moments.length > 1 ? 'All of these reminders have already passed. Choose a later one, or None.' : 'This reminder has already passed. Choose a later one, or None.') : ''

  const save = async (confirmed = false) => {
    if (busy) return
    const first = Object.keys(errors).find((field) => errors[field])
    if (first) { setShowErrors(true); setTimeout(() => card.current?.querySelector(`[name="${first}"]`)?.focus(), 0); return }
    if (checks && isPast && !confirmed) { setAsking(true); return }
    if (reminderProblem) { setSaveError(reminderProblem); return }
    setAsking(false)
    setBusy(true)
    setSaveError('')
    // Saved before the default arrived: wait for it.
    const priority = values.priority || await fetchDefaultPriority()
    const hearingId = isPrepTask ? Number(values.hearing) || null : null
    const every = [
      [['title'], { title: values.title.trim() }], [['type'], { task_type: values.type }], [['type', 'hearing'], { hearing_id: hearingId }], [['caseId'], values.caseId ? { case_id: Number(values.caseId) } : { case_id: null, court_forum: '', case_number: '' }],
      [['caseId', 'client'], { client_id: Number(values.client) || null }], [['priority'], { priority }], [['status'], { status: values.status }], [['notes'], { description: values.notes.trim() }],
      [['date', 'time'], { due_date: values.date, due_time: values.time || null }],
      // A reminder for a time that is over can never be sent, so work of the past is saved without one.
      [SCHEDULE, scheduleBody(isPast && allPast ? [] : offsets, values.repeat)],
      ...(isFirm ? [[['lawyer'], { assigned: Number(values.lawyer) || null }], [['support'], { support: Number(values.support) || null }]] : []),
    ]
    const body = Object.assign({}, ...every.filter(([fields]) => !isEdit || fields.some((field) => changed.includes(field))).map(([, part]) => part))
    // Set by the page that linked here; the server fills them from the case otherwise.
    if (!isEdit && values.caseId === start.caseId) Object.assign(body, params.get('courtForum') && { court_forum: params.get('courtForum') }, params.get('caseNo') && { case_number: params.get('caseNo') })
    try {
      if (isEdit) await updateTask(id, body)
      else { await createTask({ ...body, notify: 'Lawyer only' }); taskDraft.clear() }
      showSuccessToast(isEdit ? 'Task updated.' : `Task added, due ${taskDueLabel(values.date, values.time)}.`)
      leave({ replace: true })
    } catch (error) {
      setSaveError(error.message || 'The task could not be saved. Check your connection and try again.')
      setBusy(false)
    }
  }

  const status = isEdit ? ['edit', isDirty ? plural(changed.length, 'unsaved change') : 'No changes yet']
    : savedAt ? ['check_circle', `Draft saved at ${formatPakistanTime(savedAt)}`] : ['cloud', 'Not saved yet']
  const ownSet = REMINDERS.some(([key]) => key === saved.reminder) ? [] : [[saved.reminder, joinDots(...saved.reminder.split(',').map((day) => offsetText(Number(day))))]]
  const people = (users.data || []).map((user) => [String(user.id), personName(user)])
  const withOwn = (value, name) => (value && !people.some(([key]) => key === value) ? [...people, [value, name || 'Current choice']] : people)

  return (
    <section aria-label={title} className="lw-dash cl-page cl-add bf-page hr-page tk-page">
      <header className="cl-head">
        <div><Path steps={steps}>{title}</Path><h1>{title}</h1><p>{isEdit ? 'Update the details and press Save Task.' : `Only the title${isFirm ? ', due date and lawyer' : ' and due date'} are required.`}</p></div>
        <div className="cl-actions"><a aria-label="How tasks work" className="lw-icon-btn" href="/watch-guides/task-calendar-management" rel="noreferrer" target="_blank" title="Guide"><Sym name="help" /></a></div>
      </header>

      {draft && <div className="cl-banner cs-draft" role="status"><Sym name="edit_note" size={20} /><p>You have a saved draft: <b>{draft.values.title || 'Untitled task'}</b>{draft.savedAt && ` · ${formatDateTime(draft.savedAt, '')}`}</p><button className="lw-link" onClick={() => { taskDraft.clear(); setDraft(null) }} type="button">Discard</button><button className="lw-btn is-tonal" onClick={() => { setEdited({ ...blank, ...draft.values }); setDraft(null) }} type="button">Resume draft</button></div>}
      {saveError && <div className="cl-banner is-error bf-error" role="alert"><Sym name="error" size={20} /><p>{saveError}</p></div>}

      <div className="cl-form-grid">
        <form className="lw-card cs-form hr-form" id="task-form" noValidate onSubmit={(event) => { event.preventDefault(); save() }} ref={card}>
          <h2>Task</h2>
          <Field error={errorOf('title')} label="Task title" required wide><input aria-invalid={Boolean(errorOf('title'))} maxLength={280} name="title" onChange={input('title')} placeholder="e.g. Draft written arguments for stay" value={values.title} /></Field>
          <div className="lx-field"><span>Task type</span><Chips label="Task type" onPick={(type) => set({ type })} options={TASK_TYPES.map((type) => [type.value, type.label])} value={values.type} /></div>

          <div><h2>Linked to</h2><p>Optional · links the task to the case timeline</p></div>
          <div className="cs-fields">
            <div className="tk-case">
              <Field hint={chosen?.case_number || (cases.loading ? 'Loading your cases…' : '')} label="Related case"><CasePicker cases={options} disabled={cases.loading && !options.length} onPick={pickCase} value={values.caseId} /></Field>
              {cases.error && <small className="is-alert" role="alert">Your cases could not be loaded. <button className="lw-link" onClick={cases.reload} type="button">Try again</button></small>}
              {values.caseId && <button className="lw-link" onClick={() => set({ caseId: '', client: values.client === clientIdOf(chosen) ? '' : values.client })} type="button">Remove case</button>}
            </div>
            <Field hint={chosen && values.client && values.client === clientIdOf(chosen) ? 'Filled from the case' : ''} label="Client"><select name="client" onChange={input('client')} value={values.client}><option value="">No client</option>{[...clients].map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></Field>
            {isPrepTask && can.hearings() && <Field hint={hearings.error ? 'Your hearings could not be loaded.' : values.caseId && !coming.length && !hearings.loading ? 'This case has no upcoming hearing' : 'The hearing this work is for'} label="Hearing" wide><select name="hearing" onChange={pickHearing} value={values.hearing}><option value="">No hearing chosen</option>{values.hearing && !hearing && <option value={values.hearing}>{hearings.loading ? 'Loading…' : 'Linked hearing'}</option>}{coming.map((item) => <option key={item.id} value={item.id}>{joinDots(shortDate(item.hearing_datetime), timeText(item), caseName(item))}</option>)}</select></Field>}
            {isFirm && <>
              <Field error={errorOf('lawyer')} hint={users.error ? 'Your team could not be loaded.' : ''} label="Assigned lawyer" required><select aria-invalid={Boolean(errorOf('lawyer'))} name="lawyer" onChange={input('lawyer')} value={values.lawyer}><option value="">Choose a lawyer</option>{withOwn(values.lawyer, own?.lawyer_name).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></Field>
              <Field label="Support staff"><select name="support" onChange={input('support')} value={values.support}><option value="">Nobody</option>{withOwn(values.support, own?.support_name).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></Field>
            </>}
          </div>

          <h2>Priority &amp; due date</h2>
          <div className="cs-fields">
            <div className="lx-field"><span>Priority</span><Chips label="Priority" onPick={(priority) => set({ priority })} options={PRIORITIES} value={values.priority} /></div>
            <div className="lx-field"><span>Status</span><Chips label="Status" onPick={(next) => set({ status: next })} options={['Pending', 'In Progress', ...(saved.status === 'Completed' ? ['Completed'] : [])]} value={values.status} /></div>
            <Field error={errorOf('date')} hint={values.date && !oddYear ? `${fromToday(values.date)}${isPast && checks ? ' · this has already passed' : ''}` : ''} label="Due date" required><DateInput {...taskDateRange()} aria-invalid={Boolean(errorOf('date'))} name="date" onChange={input('date')} value={values.date} /></Field>
            <Field hint="Optional · Pakistan time (PKT)" label="Due time"><input name="time" onChange={input('time')} type="time" value={values.time} /></Field>
          </div>

          <div className="lx-field"><span>Reminder schedule</span>
            {values.repeat !== 'none' ? <small>Reminders go out {values.repeat} until the due date, so no single reminder is needed.</small> : <>
              <Chips label="Reminder schedule" onPick={(reminder) => set({ reminder })} options={[...REMINDERS.slice(0, -1), ...ownSet, REMINDERS.at(-1)]} value={values.reminder} />
              {values.reminder === 'custom' && <Field className="tk-days" error={errorOf('customDays')} hint="0 is the due date itself" label="Days before the due date" required><input inputMode="numeric" max="3650" min="0" name="customDays" onChange={input('customDays')} placeholder="e.g. 2" type="number" value={values.customDays} /></Field>}
              {moments.length > 0 && <ul aria-label="When reminders go out" aria-live="polite" className="tk-moments">{moments.map((moment) => <li className={moment.past ? 'is-past' : undefined} key={moment.daysBefore}><Sym name="notifications" size={16} />{dayMonthYearTime(moment.at)}{moment.past && ' · already passed, not sent'}</li>)}</ul>}
              {reminderProblem && <small className="is-alert" role="alert">{reminderProblem}</small>}
            </>}
          </div>
          <div className="lx-field"><span>Repeat</span><Chips label="Repeat" onPick={(repeat) => set({ repeat })} options={REPEAT_OPTIONS.map((option) => [option.value, option.label])} value={values.repeat} /><small>Repeats the reminder, not the task</small></div>

          <h2>Notes</h2>
          <Field hint={isFirm ? 'Visible only to your team' : 'Never shown to your client'} label="Notes" wide><textarea name="notes" onChange={input('notes')} placeholder="e.g. Use the 2019 LHC stay judgment. Keep it under 8 pages." rows={4} value={values.notes} /></Field>
        </form>

        <aside className="lw-side-cards bf-aside">
          {hearing ? <PreparingFor hearing={hearing} moments={moments} values={values} />
            : <section className="lw-card hr-tip-card"><Sym name="lightbulb" size={20} /><div><b>{isPrepTask ? 'Link the hearing' : 'Reminders'}</b><p>{isPrepTask ? 'Choose the hearing this work is for. The task then shows on that hearing’s page too.' : `They come at the due time${values.time ? ` (${clockTime(values.time)})` : ', or at 9:00 AM when there is none'}, in the app and by email unless you turned those off in Settings.`}</p></div></section>}
          {isEdit && <section className="lw-card"><h2>History</h2><TaskHistory task={own} /></section>}
        </aside>
      </div>

      <footer className="cl-savebar">
        <button className="lw-btn is-text" onClick={() => (isDirty ? setLeaving(true) : leave())} type="button">Cancel</button>
        <span role="status"><Sym name={status[0]} size={18} />{status[1]}</span>
        <button className="lw-btn is-primary" disabled={busy || (isEdit && !isDirty)} form="task-form" type="submit"><Sym className={busy ? 'lw-spin' : ''} name={busy ? 'progress_activity' : 'check'} size={20} />{busy ? 'Saving…' : 'Save Task'}</button>
      </footer>

      {asking && <Dialog cancelLabel="Change date" className="is-small" footer={<button className="lw-btn is-primary" type="submit">Save anyway</button>} onClose={() => setAsking(false)} onSubmit={() => save(true)} title="Save with a past date?"><p>{taskDueLabel(values.date, values.time)} has already passed{values.date < pakistanToday() ? ', so the task will be marked overdue' : ''}.{allPast && ' No reminder will be sent for it.'}</p></Dialog>}
      {leaving && <Dialog cancelLabel="Keep editing" className="is-small" footer={<><button className={`lw-btn ${isEdit ? 'is-primary' : 'is-outline'}`} onClick={() => { if (autosaves) taskDraft.clear(); leave() }} type="button">Discard</button>{autosaves && <button className="lw-btn is-primary" type="submit">Keep draft</button>}</>} onClose={() => setLeaving(false)} onSubmit={() => {
        if (!autosaves) return
        try { taskDraft.save(values); showSuccessToast('Draft saved. Open Add Task to continue.'); leave() } catch (error) { setLeaving(false); setSaveError(error.message) }
      }} title={isEdit ? 'Discard unsaved changes?' : 'Leave Add Task?'}><p>{isEdit ? `You changed ${plural(changed.length, 'field')}. If you leave now, these changes will be lost.` : 'Keep what you typed as a draft in this browser, or discard it.'}</p></Dialog>}
    </section>
  )
}

/** Links from the whole app come here: a new task, one to edit, or ("mode=view") one to look at in the list. */
function AddTask() {
  const [params] = useSearchParams()
  const id = params.get('task')
  if (id && params.get('mode') === 'view') return <Navigate replace to={`${LIST}?task=${encodeURIComponent(id)}`} />
  return <TaskForm id={id} key={id || 'new'} />
}

export default AddTask
