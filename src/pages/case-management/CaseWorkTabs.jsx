import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Sym from '../../components/Sym'
import { isFirmWorkspace } from '../../data/workspaceAccess'
import { deleteHearing } from '../../services/hearingService'
import { formatDate } from '../../utils/datePreferences'
import { formatHearingTime, formatPakistanDateTime, hearingCourt } from '../../utils/pakistanTime'
import { clockTime } from '../../utils/taskSchedule'
import { joinDots, plural } from '../clients/clientData'
import { EmptyState, MoreMenu, Panel, Segmented } from '../clients/ClientParts'
import { deleteCaseTask, deleteNote, hearingState, hearingWhen, isFutureHearing, isUpcoming, saveNote, updateCase, updateCaseTask } from './caseData'
import { NoteDialog, PartyDialog } from './CaseDialogs'
import { Chip, Chips, Confirm, DateTile, TabHead } from './CaseParts'

const IconButton = ({ label, name, ...props }) => <button aria-label={label} className="lw-icon-btn" title={label} type="button" {...props}><Sym name={name} size={20} /></button>

/* ---------- Hearings ---------- */

export function CaseHearings({ item, hearings, onAdd, refresh, say }) {
  const [show, setShow] = useState('')
  const [removing, setRemoving] = useState(null)
  const list = hearings.data || []
  const upcoming = list.filter(isUpcoming)
  const past = list.filter((hearing) => !isUpcoming(hearing)).reverse()
  // Without a choice: what comes next, or the past when nothing is planned.
  const shown = show || (upcoming.length || !past.length ? 'upcoming' : 'past')
  const closed = item.status === 'Closed'
  const add = <button className="lw-btn is-primary" onClick={onAdd} type="button"><Sym name="add" size={20} />Add Hearing</button>
  const row = (hearing) => {
    const [label, tone, icon] = hearingState(hearing)
    return (
      <li className="lw-card cs-hearing" key={hearing.id}>
        <DateTile value={hearing.hearing_datetime} />
        <span className="cs-main"><b><Link to={`/court-deadlines/${hearing.id}/details`}>{hearing.purpose || 'Hearing'}</Link></b>
          <small><Sym name="schedule" size={16} />{joinDots(hearing.time_not_fixed ? 'Time not fixed' : `${formatHearingTime(hearing)} (PKT)`, joinDots(hearingCourt(hearing), hearing.bench))}</small>
          {(hearing.judge_bench_officer || item.judge_bench_officer) && <small><Sym name="gavel" size={16} />{hearing.judge_bench_officer || item.judge_bench_officer}</small>}
          {hearing.notes && <small>{hearing.notes}</small>}
        </span>
        <span className="cs-tags"><Chip icon={icon} tone={tone}>{label}</Chip>{closed && isFutureHearing(hearing) && <Chip icon="warning" tone="medium">Case closed</Chip>}</span>
        <span className="cs-row-actions"><Link aria-label={`Edit hearing on ${formatDate(hearing.hearing_datetime)}`} className="lw-icon-btn" title="Edit" to={`/court-deadlines/${hearing.id}`}><Sym name="edit" size={20} /></Link><IconButton label={`Delete hearing on ${formatDate(hearing.hearing_datetime)}`} name="delete" onClick={() => setRemoving(hearing)} /></span>
      </li>
    )
  }
  const groups = [['upcoming', 'Upcoming', upcoming, 'No upcoming hearings.'], ['past', 'Past', past, 'No past hearings.']].filter(([key]) => shown === key)
  return <>
    <TabHead detail={hearings.data ? joinDots(`${upcoming.length} upcoming`, upcoming[0] && `next on ${hearingWhen(upcoming[0])}`) : 'Past and upcoming court dates'} title="Hearing Tracker">
      {list.length > 0 && <Segmented label="Show" name="hearing-show" onChange={setShow} options={[['upcoming', `Upcoming · ${upcoming.length}`, 'event'], ['past', `Past · ${past.length}`, 'history']]} value={shown} />}
      {add}
    </TabHead>
    {!list.length ? <Panel empty={<EmptyState action={add} icon="gavel" title="No hearings yet">Add the next court date to keep this case on track.</EmptyState>} load={hearings} title="Hearings" />
      : groups.map(([key, title, items, none]) => <section className="cs-group" key={key}><h3>{title}</h3>{items.length ? <ul>{items.map(row)}</ul> : <p>{none}</p>}</section>)}
    {removing && <Confirm busyLabel="Deleting…" confirm="Delete" onClose={() => setRemoving(null)} run={async () => { await deleteHearing(removing.id); refresh(); say('Hearing deleted.') }} title="Delete this hearing?">{removing.purpose || 'The hearing'} on {hearingWhen(removing)} will be deleted. This cannot be undone.</Confirm>}
  </>
}

/* ---------- Tasks ---------- */

const priorities = { High: ['high', 'keyboard_double_arrow_up'], Medium: ['medium', 'equal'], Low: ['low', 'keyboard_arrow_down'] }

export function CaseTasks({ item, records, onAdd, refresh, say }) {
  const navigate = useNavigate()
  const [show, setShow] = useState('All')
  const [removing, setRemoving] = useState(null)
  const [busy, setBusy] = useState(0)
  const details = new Map((records.data || []).map((task) => [String(task.id), task]))
  const tasks = (item.tasks || []).map((task) => ({ ...task, late: Boolean(task.is_overdue && !task.is_completed), record: details.get(String(task.calendar_task_id)) }))
    .sort((a, b) => Number(a.is_completed) - Number(b.is_completed) || String(a.due_date || '9').localeCompare(String(b.due_date || '9')))
  const late = tasks.filter((task) => task.late)
  const done = tasks.filter((task) => task.is_completed)
  const tests = { All: () => true, Pending: (task) => !task.is_completed, Overdue: (task) => task.late, Done: (task) => task.is_completed }
  const shown = tasks.filter(tests[show])
  const add = <button className="lw-btn is-primary" onClick={onAdd} type="button"><Sym name="add_task" size={20} />Add Task</button>
  const back = `/cases/view/${item.id}?tab=Tasks`

  const toggle = async (task, undo = true) => {
    const value = undo ? !task.is_completed : task.is_completed
    setBusy(task.id)
    try {
      await updateCaseTask(task.id, { is_completed: value })
      refresh()
      say(value ? 'Task marked as done.' : 'Task is open again.', undo && { label: 'Undo', run: () => toggle(task, false) })
    } catch (error) {
      say(error.message)
    } finally {
      setBusy(0)
    }
  }
  // Older tasks have no entry in Tasks yet; an empty update creates it.
  const edit = async (task) => {
    try {
      const entry = task.calendar_task_id || (await updateCaseTask(task.id, {})).calendar_task_id
      if (!entry) throw new Error('This task could not be opened. Try again.')
      navigate(`/calendar/new?task=${encodeURIComponent(entry)}&mode=edit&returnTo=${encodeURIComponent(back)}`)
    } catch (error) {
      say(error.message)
    }
  }
  const when = ({ record, ...task }) => {
    if (task.is_completed) return 'Done'
    const repeats = record?.repeat && record.repeat !== 'none'
    const reminder = String(record?.reminder || '').toLowerCase()
    return joinDots(task.due_date ? `Due ${formatDate(task.due_date)}${record?.due_time ? `, ${clockTime(record.due_time)}` : ''}` : 'No due date', repeats ? `Repeats ${record.repeat}` : reminder && reminder !== 'none' && `Reminder ${reminder === 'multiple' ? '3 days, 1 day and on the day' : reminder === 'custom' ? `${record.custom_reminder_days} days before` : reminder}`)
  }
  const state = (task) => {
    if (task.is_completed) return ['Completed', 'low', 'check_circle']
    if (task.late) return ['Overdue', 'high', 'error']
    return task.record?.work_status === 'In Progress' ? ['In Progress', 'new', 'data_usage'] : ['Pending', '', 'schedule']
  }

  return <>
    <TabHead detail={joinDots(`${tasks.length - done.length} pending`, late.length > 0 && `${late.length} overdue`, `${done.length} done`)} title="Tasks">{tasks.length > 0 && <Chips label="Show tasks" onPick={setShow} options={Object.keys(tests)} value={show} />}{add}</TabHead>
    {late.length > 0 && <div className="cl-banner is-error" role="status"><Sym name="warning" size={20} /><p>{late.length === 1 ? `1 task is overdue. ${late[0].description} was due on ${formatDate(late[0].due_date)}.` : `${late.length} tasks are overdue.`}</p><button className="lw-link" onClick={() => setShow('Overdue')} type="button">Review now</button></div>}
    <section className="lw-card">
      {!tasks.length ? <EmptyState action={add} icon="task_alt" title="No tasks yet">Add a task to keep this case moving.</EmptyState>
        : !shown.length ? <EmptyState icon="task_alt" title={show === 'Overdue' ? 'Nothing overdue' : 'No tasks here'} />
          : <ul className="cs-list">{shown.map((task) => {
            const [label, tone, icon] = state(task)
            const [level, levelIcon] = priorities[task.record?.priority] || []
            const name = task.description || 'Untitled task'
            return (
              <li className={task.is_completed ? 'is-done' : ''} key={task.id}>
                <input aria-label={`${name} is done`} checked={Boolean(task.is_completed)} disabled={busy === task.id} onChange={() => toggle(task)} type="checkbox" />
                <span className="cs-main"><b>{name}</b><small className={task.late ? 'is-alert' : undefined}><Sym name="calendar_month" size={16} />{when(task)}</small></span>
                <span className="cs-tags">{level && <Chip icon={levelIcon} tone={level}>{task.record.priority}</Chip>}<Chip icon={icon} tone={tone}>{label}</Chip>{item.status === 'Closed' && !task.is_completed && <Chip icon="warning" tone="medium">Case closed</Chip>}</span>
                <span className="cs-row-actions"><IconButton label={`Edit ${name}`} name="edit" onClick={() => edit(task)} /><IconButton label={`Delete ${name}`} name="delete" onClick={() => setRemoving(task)} /></span>
              </li>
            )
          })}</ul>}
    </section>
    {removing && <Confirm busyLabel="Deleting…" confirm="Delete" onClose={() => setRemoving(null)} run={async () => { await deleteCaseTask(removing.id); refresh(); say('Task deleted.') }} title="Delete this task?">“{removing.description || 'Untitled task'}” will be deleted here and from Tasks. This cannot be undone.</Confirm>}
  </>
}

/* ---------- Parties ---------- */

export function CaseParties({ item, refresh, say }) {
  const [dialog, setDialog] = useState(null)
  const linked = [
    ['Client', item.client_display_name || item.client_detail?.full_name || item.client_name, 'person', joinDots(item.client_detail?.phone, item.client_detail?.email)],
    ['Opposing party', item.opposing_party, 'account_balance'],
    ['Opposing counsel', item.opposing_counsel, 'gavel'],
  ].filter(([, name]) => name).map(([role, name, icon, contact]) => ({ key: role, role, name, icon, contact, to: role === 'Client' && item.client ? `/clients/${item.client}` : '' }))
  const added = (item.opposing_parties || []).map((party) => ({ key: party.id, id: party.id, role: joinDots(party.role || 'Party', party.side === 'client' ? 'Client’s side' : 'Opposing side'), name: party.name, icon: 'groups', contact: party.contact_details }))
  const parties = [...linked, ...added]
  const add = <button className="lw-btn is-primary" onClick={() => setDialog({ type: 'add' })} type="button"><Sym name="person_add" size={20} />Add Another Party</button>
  const remove = async (id) => {
    await updateCase(item.id, { opposing_parties: item.opposing_parties.filter((party) => party.id !== id) })
    refresh()
    say('Party removed.')
  }
  return <>
    <TabHead detail="Client, opposing party and counsel come from case details" title="Parties">{add}</TabHead>
    {!parties.length ? <section className="lw-card"><EmptyState action={add} icon="groups" title="No parties yet">Add the people and organisations in this case.</EmptyState></section> : <ul className="cs-grid">{parties.map((party) => (
      <li className="lw-card" key={party.key}>
        <header><span className="lw-file-icon"><Sym name={party.icon} size={20} /></span><div><small>{party.role}</small><b>{party.to ? <Link to={party.to}>{party.name}</Link> : party.name}</b></div>
          <MoreMenu label={`Actions for ${party.name}`} items={party.id ? [{ label: 'Remove', icon: 'delete', onClick: () => setDialog({ type: 'remove', party }) }] : [{ label: 'Edit in case details', icon: 'edit', to: `/cases/edit/${item.id}` }]} /></header>
        <p><Sym name="call" size={18} />{party.contact || 'No contact details'}</p>
        <p><Sym name={party.id ? 'person_add' : 'link'} size={18} />{party.id ? 'Added manually' : 'Linked from case details'}</p>
      </li>
    ))}</ul>}
    {dialog?.type === 'add' && <PartyDialog item={item} onClose={() => setDialog(null)} onDone={(text) => { setDialog(null); refresh(); say(text) }} />}
    {dialog?.type === 'remove' && <Confirm busyLabel="Removing…" confirm="Remove" onClose={() => setDialog(null)} run={() => remove(dialog.party.id)} title="Remove this party?">{dialog.party.name} will be removed from this case. This cannot be undone.</Confirm>}
  </>
}

/* ---------- Notes ---------- */

export function CaseNotes({ item, notes, refresh, say }) {
  const [dialog, setDialog] = useState(null)
  const list = notes.data || []
  // In a firm the note may be a colleague's; putting it back would sign it
  // with the wrong name, so Undo is only for a lawyer working alone.
  const canUndo = !isFirmWorkspace()
  const add = <button className="lw-btn is-primary" onClick={() => setDialog({ type: 'edit' })} type="button"><Sym name="add" size={20} />Add New Note</button>
  const saved = (text) => { setDialog(null); notes.reload(); refresh(); say(text) }
  const remove = async (note) => {
    await deleteNote(note.id)
    notes.reload()
    refresh()
    const { subject, body, note_type, visibility, communication_at, follow_up_at, follow_up_required } = note
    say('Note deleted.', canUndo && { label: 'Undo', run: () => saveNote(null, { case: item.id, subject, body, note_type, visibility, communication_at, follow_up_at, follow_up_required }).then(() => saved('Note restored.')).catch((error) => say(error.message)) })
  }
  return <>
    <TabHead detail={notes.data ? `${plural(list.length, 'note')} · private to your workspace` : 'Private to your workspace'} title="Notes">{add}</TabHead>
    {!list.length ? <Panel empty={<EmptyState action={add} icon="sticky_note_2" title="No notes yet">Keep observations and client instructions for this case here.</EmptyState>} load={notes} title="Notes" /> : <ul className="cs-grid">{list.map((note) => (
      <li className="lw-card" key={note.id}>
        <header><b>{note.subject || 'Untitled note'}</b><span className="cs-row-actions"><IconButton label={`Edit ${note.subject}`} name="edit" onClick={() => setDialog({ type: 'edit', note })} /><IconButton label={`Delete ${note.subject}`} name="delete" onClick={() => setDialog({ type: 'delete', note })} /></span></header>
        <p className="cs-note">{note.body}</p>
        <small>{joinDots(note.author_name, formatPakistanDateTime(note.communication_at || note.created_at), note.note_type !== 'Internal' && note.note_type)}</small>
      </li>
    ))}</ul>}
    {dialog?.type === 'edit' && <NoteDialog item={item} note={dialog.note} onClose={() => setDialog(null)} onDone={saved} />}
    {dialog?.type === 'delete' && <Confirm busyLabel="Deleting…" confirm="Delete" onClose={() => setDialog(null)} run={() => remove(dialog.note)} title="Delete this note?">“{dialog.note.subject || 'Untitled note'}” will be deleted. {canUndo ? 'You can undo this for a few seconds.' : 'This cannot be undone.'}</Confirm>}
  </>
}
