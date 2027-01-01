import { useState } from 'react'
import Dialog from '../../components/Dialog'
import DateInput from '../../components/DateInput'
import Sym from '../../components/Sym'
import { updateHearing } from '../../services/hearingService'
import { createTask, fetchDefaultPriority } from '../../services/taskReminderService'
import { hearingCourt, hearingDateError, hearingDateRange, pakistanDateKey, pakistanDateTimeValue, pakistanTimeValue, pakistanToday } from '../../utils/pakistanTime'
import { Field } from '../billing/BillingParts'
import { Chips } from '../case-management/CaseParts'
import { joinDots } from '../clients/clientData'
import { allPurposes, can, caseName, dayOf, longDay, parseResult, prepDay, RESULTS, resultStatus, resultText, shortDate, timeText } from './hearingData'

const MAX_ORDER = 1024 * 1024



/** Records what happened, or (nextOnly) just sets the next date. onDone gets a message and the next hearing. */
function RecordResult({ hearing, nextOnly = false, onClose, onDone }) {
  const before = parseResult(hearing.outcome)
  const next = hearing.next_hearing && !['Completed', 'Cancelled'].includes(hearing.next_hearing.status) ? hearing.next_hearing : null
  const wasDate = next ? pakistanDateKey(next.hearing_datetime) : ''
  const wasTime = next && !next.time_not_fixed ? pakistanTimeValue(next.hearing_datetime) : ''
  const [form, setForm] = useState({ type: before.type, note: before.note, date: wasDate, time: wasTime, purpose: '', task: false, file: null })
  const [errors, setErrors] = useState({})
  const [failure, setFailure] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (values) => { setForm({ ...form, ...values }); setErrors({}); setFailure('') }
  const mustSetDate = nextOnly || form.type === 'Adjourned'
  const purposes = allPurposes(hearing.purpose)

  const submit = async () => {
    const found = {
      type: !nextOnly && !form.type && 'Choose what happened',
      date: mustSetDate && !form.date ? 'Enter the next hearing date'
        : form.time && !form.date ? 'Enter the date for this time'
          : form.date !== wasDate && hearingDateError(form.date) ? hearingDateError(form.date)
          : form.date && form.date !== wasDate && form.date <= dayOf(hearing) ? 'The next hearing must be after this one'
            : form.date && form.date !== wasDate && form.date < pakistanToday() && 'This date has passed',
      file: form.file && (!/\.pdf$/i.test(form.file.name) ? 'Choose a PDF file' : form.file.size > MAX_ORDER && 'The file is larger than 1 MB'),
    }
    if (Object.values(found).some(Boolean)) { setErrors(found); return }
    const moved = form.date && (form.date !== wasDate || form.time !== wasTime)
    const body = nextOnly ? {} : { outcome: resultText(form.type, form.note), status: resultStatus(form.type) }
    // A date without a time is kept at 09:00 and marked "Time not fixed".
    if (moved) body.next_hearing_datetime = pakistanDateTimeValue(form.date, form.time || '09:00')
    let payload = body
    if (form.file) {
      payload = new FormData()
      Object.entries(body).forEach(([key, value]) => payload.append(key, value))
      payload.append('court_order', form.file)
    }
    setBusy(true)
    try {
      const saved = Object.keys(body).length || form.file ? await updateHearing(hearing.id, payload) : hearing
      const created = form.date ? saved.next_hearing || next : null
      let missed = ''
      if (created) {
        const change = { ...(form.purpose && { purpose: form.purpose }), ...(moved && (!form.time || next) && { time_not_fixed: !form.time }) }
        if (Object.keys(change).length) await updateHearing(created.id, change).catch(() => { missed = 'its purpose or time could not be saved. Open it to check' })
        if (form.task) {
          await createTask({
            title: `Prepare for ${caseName(hearing)}`, task_type: 'hearing_prep', hearing_id: created.id, case_id: hearing.case_id || null, client_id: hearing.client_id || null,
            due_date: prepDay(form.date), reminder: 'none', repeat: 'none', priority: await fetchDefaultPriority(),
          }).catch(() => { missed = joinDots(missed, 'the preparation task could not be created') })
        }
      }
      const text = `${nextOnly ? 'Next hearing' : 'Result saved. Next hearing'} ${next ? 'moved to' : 'set for'} ${longDay(form.date)}`
      onDone(missed ? `Saved, but ${missed}.` : `${moved ? text : nextOnly ? 'Next hearing updated' : 'Result saved'}.`, created)
    } catch (error) {
      setFailure(error.message || 'The result could not be saved. Check your connection and try again.')
      setBusy(false)
    }
  }

  return (
    <Dialog busy={busy} className="hr-result" footer={<button className="lw-btn is-primary" disabled={busy} type="submit"><Sym className={busy ? 'lw-spin' : ''} name={busy ? 'progress_activity' : 'check'} size={20} />{busy ? 'Saving…' : nextOnly ? 'Save next hearing' : 'Save result'}</button>} onClose={onClose} onSubmit={submit} title={nextOnly ? (next ? 'Change next hearing' : 'Schedule next hearing') : 'Record hearing result'}>
      <p className="bl-lead">{nextOnly ? 'The case, court, judge and reminders are copied to the next hearing.' : 'Takes 30 seconds. The case timeline and next date update automatically.'}</p>
      <div className="hr-about"><Sym name="gavel" size={20} /><span><b>{caseName(hearing)}</b><small>{joinDots(longDay(hearing.hearing_datetime), timeText(hearing), hearingCourt(hearing), hearing.purpose)}</small></span></div>
      {!nextOnly && <div className="lx-field"><span>What happened? *</span><Chips label="What happened?" onPick={(type) => set({ type })} options={RESULTS} value={form.type} />{errors.type && <small className="is-alert" role="alert">{errors.type}</small>}</div>}
      <div className="hr-next">
        <Field error={errors.date} hint={form.type === 'Adjourned' ? 'Adjourned to' : ''} label="Next hearing date" required={mustSetDate}><DateInput max={hearingDateRange().max} min={pakistanToday()} onChange={(event) => set({ date: event.target.value })} value={form.date} /></Field>
        <Field hint={form.date && !form.time ? 'Time not fixed' : ''} label="Time (Pakistan)"><input onChange={(event) => set({ time: event.target.value })} type="time" value={form.time} /></Field>
        <Field label="Next purpose"><select disabled={!form.date} onChange={(event) => set({ purpose: event.target.value })} value={form.purpose}><option value="">{next ? 'Keep as it is' : hearing.purpose ? `Same: ${hearing.purpose}` : 'Not set'}</option>{purposes.map((purpose) => <option key={purpose}>{purpose}</option>)}</select></Field>
      </div>
      {!nextOnly && <>
        <Field hint="Shown on the case timeline" label="Order / short note"><textarea onChange={(event) => set({ note: event.target.value })} placeholder="e.g. Respondent sought time to file reply" rows={3} value={form.note} /></Field>
        <Field error={errors.file} hint={hearing.has_court_order ? 'Replaces the order that is attached now. PDF, up to 1 MB' : 'Optional. PDF, up to 1 MB'} label="Court order"><input accept=".pdf,application/pdf" onChange={(event) => set({ file: event.target.files[0] || null })} type="file" /></Field>
      </>}
      {can.tasks() && <label className="cl-check"><input checked={form.task && Boolean(form.date)} disabled={!form.date} onChange={(event) => set({ task: event.target.checked })} type="checkbox" />{form.date ? `Create a preparation task, due ${shortDate(prepDay(form.date))}` : 'Create a preparation task for the next hearing'}</label>}
      {failure && <p className="is-alert" role="alert">{failure}</p>}
    </Dialog>
  )
}

export default RecordResult
