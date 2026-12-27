import { Link, useNavigate } from 'react-router-dom'
import Dialog from '../../components/Dialog'
import Sym from '../../components/Sym'
import { getCurrentWorkspace, isFirmWorkspace } from '../../data/workspaceAccess'
import { fetchHearing } from '../../services/hearingService'
import { hearingCourt, pakistanDateKey } from '../../utils/pakistanTime'
import { joinDots, useLoad } from '../clients/clientData'
import { EmptyState, MoreMenu } from '../clients/ClientParts'
import { dayOf, dayWord, shortDate, timeText } from '../hearing/hearingData'
import { can, dueText, editPath, isDone, isLate, nameOf, remindersText, repeatOf, timeLeft, typeOf } from './taskData'
import { DoneBox, PriorityChip, TaskHistory, TaskStatus } from './TaskParts'

function HearingLine({ id }) {
  const load = useLoad(() => fetchHearing(id))
  const hearing = load.data
  if (!hearing) return load.loading ? 'Loading…' : 'Linked, but it could not be loaded'
  const day = dayOf(hearing)
  return <Link to={`/court-deadlines/${id}/details`}>{joinDots(`${dayWord(day) || shortDate(day)}, ${timeText(hearing)}`, hearingCourt(hearing), hearing.purpose)}</Link>
}

/** One task in full, over the list. "task" is null while the list loads and undefined when there is no such task. */
export default function TaskDrawer({ task, actions, onClose }) {
  const navigate = useNavigate()
  if (!task) {
    return (
      <Dialog cancelLabel="Close" className="cs-sheet tk-sheet" onClose={onClose} onSubmit={onClose} title="Task">
        <div className="cs-sheet-body">{task === null
          ? <div aria-label="Loading task" className="lw-skeleton-rows" role="status">{[1, 2, 3, 4].map((row) => <div key={row}><span><b /><b /></span></div>)}</div>
          : <EmptyState icon="task_alt" title="This task is not in your list">It may have been deleted, or given to someone else.</EmptyState>}</div>
      </Dialog>
    )
  }
  const isFirm = isFirmWorkspace()
  const done = isDone(task)
  const busy = actions.busy.includes(task.id)
  const caseLine = joinDots(task.case_name, task.case_number)
  const facts = [
    ['Due', <span className={isLate(task) ? 'is-alert' : undefined} key="due">{joinDots(dueText(task), timeLeft(task))}</span>],
    ['Type', typeOf(task)],
    ['Related case', caseLine && (task.case_id && can.cases() ? <Link to={`/cases/${task.case_id}`}>{caseLine}</Link> : caseLine)],
    ['Client', task.client_name], ['Court', task.court_forum],
    ['For hearing', task.hearing_id && can.hearings() && <HearingLine id={task.hearing_id} key={task.hearing_id} />],
    isFirm && ['Assigned lawyer', task.lawyer_name], isFirm && ['Support staff', task.support_name], isFirm && ['Reminders go to', task.notify],
    ['Reminders', remindersText(task)],
    ['Repeat', repeatOf(task) === 'none' ? 'Does not repeat' : `The reminder repeats ${repeatOf(task)}`],
    // The server does not say who made a task; one lawyer's own workspace has only one person in it.
    ['Created by', !isFirm && task.created_at && joinDots(getCurrentWorkspace().userName, shortDate(pakistanDateKey(task.created_at)))],
  ].filter((fact) => fact && fact[1])
  return (
    <Dialog
      cancelLabel={<><Sym name="delete" size={20} />Delete</>} className="cs-sheet tk-sheet"
      footer={<span><button className="lw-btn is-outline" onClick={() => navigate(editPath(task))} type="button"><Sym name="edit" size={20} />Edit</button><button className="lw-btn is-primary" disabled={busy} type="submit"><Sym name={done ? 'undo' : 'check'} size={20} />{done ? 'Reopen' : 'Mark done'}</button></span>}
      onCancel={() => { onClose(); actions.remove([task]) }} onClose={onClose} onSubmit={() => actions.toggle(task)} title="Task"
      tools={<><button aria-label="Edit task" className="lw-icon-btn" onClick={() => navigate(editPath(task))} title="Edit task" type="button"><Sym name="edit" size={20} /></button><MoreMenu items={actions.menu(task).filter((item) => ['Start work', 'Move back to Pending', 'Reschedule', 'Open case'].includes(item.label))} label="More actions for this task" /></>}
    >
      <div className="cs-sheet-body">
        <div className={`tk-name ${done ? 'is-done' : ''}`}><DoneBox actions={actions} task={task} /><h3>{nameOf(task)}</h3></div>
        <p className="tk-chips"><PriorityChip task={task} /><TaskStatus task={task} />{isLate(task) && task.work_status === 'In Progress' && <TaskStatus task={{ status: 'In Progress' }} />}</p>
        <dl className="tk-facts">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        {task.description && <div className="hr-notes tk-notes"><small>Notes</small><p>{task.description}</p></div>}
        {task.internal_note && <div className="hr-notes tk-notes"><small>Internal note</small><p>{task.internal_note}</p></div>}
        <div><h4>Activity</h4><TaskHistory task={task} /></div>
      </div>
    </Dialog>
  )
}
