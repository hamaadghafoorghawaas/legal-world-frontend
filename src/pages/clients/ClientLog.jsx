import { useState } from 'react'
import Dialog from '../../components/Dialog'
import DateInput from '../../components/DateInput'
import Sym from '../../components/Sym'
import { createCaseNote } from '../../services/caseCollaborationService'
import { showSuccessToast } from '../../utils/appToast'
import { formatDateTime } from '../../utils/datePreferences'
import { pakistanTimeValue, pakistanToday } from '../../utils/pakistanTime'
import { joinDots, LOG_TYPES, logIcon, shortDate } from './clientData'
import { EmptyState, Panel, Timeline } from './ClientParts'

const WEEK = 7 * 86_400_000

/** Saves a call, meeting or message as a note on one of the client's cases. */
export function LogDialog({ cases, onClose, onSaved }) {
  const choices = [...cases].sort((a, b) => Boolean(a.is_archived) - Boolean(b.is_archived))
  const [form, setForm] = useState({ type: 'Call', caseId: String(choices[0].id), date: pakistanToday(), time: pakistanTimeValue(new Date()), subject: '', body: '', followUp: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (field) => (event) => setForm({ ...form, [field]: event.target.value })
  const save = async () => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await createCaseNote({
        case: Number(form.caseId), note_type: form.type, visibility: 'internal', subject: form.subject.trim(), body: form.body.trim(),
        communication_at: `${form.date}T${form.time || '00:00'}:00`, follow_up_required: Boolean(form.followUp), follow_up_at: form.followUp || null,
      })
      showSuccessToast('Communication logged.')
      onSaved()
    } catch (reason) {
      setError(reason.message || 'Could not save this. Try again.')
      setBusy(false)
    }
  }
  return (
    <Dialog busy={busy} footer={<button className="lw-btn is-primary" disabled={busy || !form.subject.trim() || !form.body.trim() || !form.date} type="submit">{busy ? 'Saving…' : 'Save'}</button>} onClose={onClose} onSubmit={save} title="Log communication">
      <fieldset className="lx-field"><legend>Type</legend><div className="lx-choices">{LOG_TYPES.map(({ type, icon }) => <label key={type}><input checked={form.type === type} name="log-type" onChange={() => setForm({ ...form, type })} type="radio" /><Sym name={icon} size={18} />{type}</label>)}</div></fieldset>
      <label className="lx-field"><span>Case</span><select onChange={set('caseId')} value={form.caseId}>{choices.map((item) => <option key={item.id} value={item.id}>{item.name || 'Untitled case'}{item.is_archived ? ' (archived)' : ''}</option>)}</select></label>
      <div className="cl-pair"><label className="lx-field"><span>Date</span><DateInput onChange={set('date')} required value={form.date} /></label><label className="lx-field"><span>Time</span><input onChange={set('time')} type="time" value={form.time} /></label></div>
      <label className="lx-field"><span>Subject</span><input maxLength={240} onChange={set('subject')} placeholder="Discussed the next hearing" value={form.subject} /></label>
      <label className="lx-field"><span>What was said</span><textarea onChange={set('body')} rows={3} value={form.body} /></label>
      <label className="lx-field"><span>Follow up on (optional)</span><DateInput onChange={set('followUp')} value={form.followUp} /></label>
      {error && <p className="is-alert" role="alert">{error}</p>}
    </Dialog>
  )
}

function ClientLog({ log, cases, client, onLog }) {
  const [filter, setFilter] = useState('')
  const [now] = useState(() => Date.now())
  const notes = log.data || []
  const shown = notes.filter((note) => !filter || note.note_type === filter)
  const recent = shown.filter((note) => now - new Date(note.communication_at) < WEEK)
  const groups = [['Last 7 days', recent], ['Earlier', shown.filter((note) => !recent.includes(note))]].filter(([, items]) => items.length)
  const add = <button className="lw-btn is-primary" onClick={onLog} type="button"><Sym name="add" size={20} />Log communication</button>
  const hasCases = Boolean(cases.data?.length)
  const load = cases.error ? cases : log

  return (
    <Panel
      action={hasCases && notes.length > 0 && add} detail={`Calls, messages, emails and meetings with ${client.name}`}
      empty={!notes.length && <EmptyState action={hasCases && add} icon="forum" title="Nothing logged yet">{hasCases ? 'Log a call, message or meeting to keep a record of it.' : 'Communications are kept with a case. Add a case for this client first.'}</EmptyState>}
      load={load} title="Communication log"
    >
      <div className="cl-filters">{[{ type: '', plural: 'All' }, ...LOG_TYPES].map((item) => {
        const count = item.type ? notes.filter((note) => note.note_type === item.type).length : notes.length
        return (count > 0 || !item.type) && <button aria-pressed={filter === item.type} key={item.type} onClick={() => setFilter(item.type)} type="button">{item.plural} {count}</button>
      })}</div>
      {groups.map(([label, items]) => <section key={label}><h3 className="cl-group">{label}</h3><Timeline items={items.map((note) => ({
        key: note.id, icon: logIcon(note.note_type), title: note.subject, body: note.body,
        meta: joinDots(note.note_type, formatDateTime(note.communication_at), note.author_name, note.case_name, note.follow_up_required && note.follow_up_at && `Follow up ${shortDate(note.follow_up_at)}`),
      }))} /></section>)}
    </Panel>
  )
}

export default ClientLog
