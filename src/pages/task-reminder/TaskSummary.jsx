import { Bell, Briefcase, CalendarDays, FileText, Users } from 'lucide-react'
import { dayMonthYearTime, isPastDue, reminderMoments, taskDueLabel } from '../../utils/taskSchedule'
import { formatPakistanDateTime } from '../../utils/pakistanTime'
import { REPEAT_OPTIONS, TASK_TYPE_LABELS } from './taskOptions'

// View Details: the task as a read-only record, so nothing looks editable.

const REMINDER_LABELS = {
  none: 'No reminder',
  'same day': 'On the due date',
  '1 day before': '1 day before',
  '3 days before': '3 days before',
  '7 days before': '7 days before',
  multiple: '3 days, 1 day and on the due date',
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
}

function Field({ label, children, wide }) {
  return <div className={`task-summary-field${wide ? ' is-wide' : ''}`}><dt>{label}</dt><dd>{children || <span className="task-summary-empty">Not set</span>}</dd></div>
}

export default function TaskSummary({ task, delivery = {}, cases = [], clientOptions = [], hearings = [], users = [], isLawFirmWorkspace }) {
  const caseRecord = cases.find((item) => String(item.id) === String(task.case))
  const clientName = clientOptions.find(([id]) => String(id) === String(task.client))?.[1]
  const hearing = hearings.find((item) => String(item.id) === String(task.hearing))
  const person = (id) => {
    const user = users.find((item) => String(item.id) === String(id))
    return user ? user.name || user.full_name || user.email : ''
  }
  const reminderLabel = task.reminder === 'custom'
    ? `${task.customReminderDays} day${Number(task.customReminderDays) === 1 ? '' : 's'} before`
    : REMINDER_LABELS[String(task.reminder || '').toLowerCase()] || task.reminder
  const moments = reminderMoments(task)
  const overdue = task.status !== 'Completed' && isPastDue(task.dueDate, task.dueTime)
  const repeat = REPEAT_OPTIONS.find((option) => option.value === task.repeat)?.label

  return (
    <article aria-label="Task details" className="task-summary">
      <header className="task-summary-head">
        <div>
          <h2>{task.title || 'Untitled task'}</h2>
          <p>{TASK_TYPE_LABELS[task.taskType] || 'General Task'}</p>
        </div>
        <div className="task-summary-badges">
          <span className={`task-summary-badge is-${String(task.status || 'pending').toLowerCase().replace(/\s+/g, '-')}`}>{task.status || 'Pending'}</span>
          {overdue && <span className="task-summary-badge is-overdue">Overdue</span>}
          <span className={`task-summary-badge is-priority-${String(task.priority || 'medium').toLowerCase()}`}>{task.priority || 'Medium'} priority</span>
        </div>
      </header>

      <section className="task-summary-section">
        <h3><CalendarDays size={16} />Schedule</h3>
        <dl>
          <Field label="Due">{taskDueLabel(task.dueDate, task.dueTime)}</Field>
          <Field label="Repeat">{repeat && repeat !== 'None' ? repeat : 'Does not repeat'}</Field>
          <Field label="Reminder" wide>
            {reminderLabel}
            {moments.length > 0 && <ul className="task-summary-list">{moments.map((moment) => <li key={moment.daysBefore}>{dayMonthYearTime(moment.at)}{moment.past ? ' (passed)' : ''}</li>)}</ul>}
          </Field>
          <Field label="Reminder sent">{delivery.sentAt ? `Reminder sent at ${formatPakistanDateTime(delivery.sentAt)}` : 'Not sent yet'}</Field>
          <Field label="Next reminder">{delivery.nextAt ? formatPakistanDateTime(delivery.nextAt) : 'None scheduled'}</Field>
          {delivery.error && <Field label="Reminder problem" wide><span className="task-summary-text">{delivery.error}</span></Field>}
        </dl>
      </section>

      <section className="task-summary-section">
        <h3><Briefcase size={16} />Matter</h3>
        <dl>
          <Field label="Case">{caseRecord ? caseRecord.name || caseRecord.case_title || caseRecord.case_number : ''}</Field>
          <Field label="Client">{clientName}</Field>
          <Field label="Court / forum">{task.courtForum}</Field>
          <Field label="Case number">{task.caseNo}</Field>
          {task.taskType === 'hearing_prep' && <Field label="Hearing" wide>{hearing ? hearing.case_title || hearing.case_name || `Hearing ${hearing.id}` : ''}</Field>}
        </dl>
      </section>

      {isLawFirmWorkspace && <section className="task-summary-section">
        <h3><Users size={16} />People</h3>
        <dl>
          <Field label="Assigned lawyer">{person(task.assignedLawyer)}</Field>
          <Field label="Support staff">{person(task.supportStaff)}</Field>
          <Field label="Notify">{task.notify}</Field>
        </dl>
      </section>}

      <section className="task-summary-section">
        <h3><FileText size={16} />Notes</h3>
        <dl>
          <Field label="Notes" wide>{task.notes && <span className="task-summary-text">{task.notes}</span>}</Field>
          {task.internalNote && <Field label="Internal note" wide><span className="task-summary-text">{task.internalNote}</span></Field>}
        </dl>
      </section>
      <p className="task-summary-footnote"><Bell size={14} />Times are Pakistan Standard Time. Use Edit Task to change anything.</p>
    </article>
  )
}
