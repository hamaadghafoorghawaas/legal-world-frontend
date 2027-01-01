import { useState } from 'react'
import Dialog from '../../components/Dialog'
import DateInput from '../../components/DateInput'
import Sym from '../../components/Sym'
import { formatPakistanDateTime, pakistanToday, taskDateError, taskDateRange } from '../../utils/pakistanTime'
import { Field } from '../billing/BillingParts'
import { Chip, Chips } from '../case-management/CaseParts'
import { plural } from '../clients/clientData'
import { Timeline } from '../clients/ClientParts'
import { addDays, fromToday } from '../hearing/hearingData'
import { isDone, isLate, nameOf, PRIORITY_ICONS, priorityOf, STATUS_LOOK, statusOf } from './taskData'

export function PriorityChip({ task }) {
  const priority = priorityOf(task)
  return <Chip icon={PRIORITY_ICONS[priority]} tone={priority.toLowerCase()}>{priority}</Chip>
}

export function TaskStatus({ task }) {
  const status = statusOf(task)
  return <Chip icon={STATUS_LOOK[status][1]} tone={STATUS_LOOK[status][0]}>{status}</Chip>
}

/** The tick that completes a task, or takes the completion back. */
export function DoneBox({ task, actions }) {
  const busy = actions.busy.includes(task.id)
  return <input aria-label={isDone(task) ? `Reopen “${nameOf(task)}”` : `Mark “${nameOf(task)}” complete`} checked={isDone(task) !== busy} className="tk-box" disabled={busy} onChange={() => actions.toggle(task)} title={isDone(task) ? 'Reopen' : 'Mark complete'} type="checkbox" />
}

/** What the server tells about the past of a task. It keeps no list of changes. */
export function TaskHistory({ task }) {
  const when = (value) => formatPakistanDateTime(value)
  const edited = task.updated_at && new Date(task.updated_at) - new Date(task.created_at) > 60_000
  return <Timeline items={[
    task.reminder_error && !isDone(task) && { key: 'error', icon: 'error', title: 'Reminder could not be sent', body: task.reminder_error, meta: 'Check your notification settings', alert: true },
    task.next_reminder_at && !isDone(task) && { key: 'next', icon: 'schedule', title: 'Next reminder', meta: when(task.next_reminder_at) },
    task.reminder_sent_at && { key: 'sent', icon: 'notifications', title: 'Reminder sent', meta: when(task.reminder_sent_at) },
    edited && { key: 'edited', icon: isDone(task) ? 'check_circle' : 'edit', title: isDone(task) ? 'Completed or last changed' : 'Last changed', meta: when(task.updated_at) },
    task.created_at && { key: 'created', icon: 'add_task', title: 'Task created', meta: when(task.created_at) },
  ].filter(Boolean)} />
}

/** Moves one or more tasks to another day. "run" does the work and gives false when nothing was saved. */
export function Reschedule({ tasks, run, onClose }) {
  const today = pakistanToday()
  const [date, setDate] = useState(tasks.length === 1 && !isLate(tasks[0]) ? tasks[0].due_date : addDays(today, 1))
  const [busy, setBusy] = useState(false)
  const problem = taskDateError(date) || (date && date < today ? 'Choose today or a later day' : '')
  const submit = async () => {
    if (!date || problem) return
    setBusy(true)
    await run(date)
    onClose()
  }
  return (
    <Dialog busy={busy} className="is-small" footer={<button className="lw-btn is-primary" disabled={busy || !date || Boolean(problem)} type="submit">{busy ? 'Saving…' : 'Reschedule'}</button>} onClose={onClose} onSubmit={submit} title={tasks.length === 1 ? 'Reschedule task' : `Reschedule ${plural(tasks.length, 'task')}`}>
      {tasks.length === 1 && <p>{nameOf(tasks[0])}</p>}
      <Chips label="New due date" onPick={setDate} options={[[today, 'Today'], [addDays(today, 1), 'Tomorrow'], [addDays(today, 7), 'In a week']]} value={date} />
      <Field error={problem} hint={date ? fromToday(date) : ''} label="Due date" required><DateInput max={taskDateRange().max} min={today} name="date" onChange={(event) => setDate(event.target.value)} value={date} /></Field>
      <p className="cs-hint"><Sym name="info" size={18} />The time stays the same. If a reminder would already be over, we remind you on the due date instead.</p>
    </Dialog>
  )
}

/** A checkbox that can also be half chosen. */
export function PickAll({ all, some, onChange }) {
  return <input aria-label="Select all tasks on this page" checked={all} className="tk-box" onChange={onChange} ref={(box) => { if (box) box.indeterminate = some && !all }} title="Select tasks" type="checkbox" />
}
