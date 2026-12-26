import { useState } from 'react'
import { Link } from 'react-router-dom'
import Sym from '../../components/Sym'
import { joinDots } from '../clients/clientData'
import { MoreMenu } from '../clients/ClientParts'
import { byDue, dropProblem, dueText, isDone, isLate, LIST, matterOf, nameOf, peopleOf, STATUS_LOOK, STATUSES, statusOf, typeOf } from './taskData'
import { PriorityChip } from './TaskParts'

const SHORT = { hearing_prep: 'Hearing prep', filing_deadline: 'Deadline', personal_reminder: 'Reminder', general: 'General' }

/** One column per status. Cards can be dragged; the menu on each card does the same without a mouse. */
export default function TaskBoard({ tasks, actions, onOpen, say, isFirm }) {
  const [open, setOpen] = useState([])
  const [dragged, setDragged] = useState(null)
  const [over, setOver] = useState('')
  const columns = STATUSES.map((status) => ({ status, rows: tasks.filter((task) => statusOf(task) === status).sort(byDue) }))
    .filter((column) => column.rows.length || column.status !== 'Scheduled')
  const drop = (status) => {
    const task = dragged
    setDragged(null)
    setOver('')
    if (!task || statusOf(task) === status || status === 'Scheduled') return
    const problem = dropProblem(task, status)
    if (problem) say({ text: problem, error: true, action: isLate(task) ? { label: 'Reschedule', run: () => actions.reschedule([task]) } : undefined })
    else actions.move(task, status)
  }
  return (
    <div className="tk-board" style={{ '--columns': columns.length }}>
      {columns.map(({ status, rows }) => {
        const limit = isDone({ status }) ? 3 : 8
        const list = isDone({ status }) ? [...rows].reverse() : rows
        const visible = open.includes(status) ? list : list.slice(0, limit)
        return (
          <section aria-label={`${status}, ${rows.length}`} className={over === status && dragged && statusOf(dragged) !== status ? 'is-over' : undefined} key={status} onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOver('') }} onDragOver={(event) => { if (dragged) { event.preventDefault(); if (over !== status) setOver(status) } }} onDrop={(event) => { event.preventDefault(); drop(status) }}>
            <h3><i className={`hr-dot tk-${STATUS_LOOK[status][2]}`} />{status}<small>{rows.length}</small></h3>
            <ul>{visible.map((task) => (
              <li aria-busy={actions.busy.includes(task.id)} className={isDone(task) ? 'is-done' : undefined} draggable={!actions.busy.includes(task.id)} key={task.id} onDragEnd={() => { setDragged(null); setOver('') }} onDragStart={(event) => { event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', nameOf(task)); setDragged(task) }}>
                <header><PriorityChip task={task} /><MoreMenu items={actions.menu(task)} label={`More actions for ${nameOf(task)}`} /></header>
                <button className="tk-title" onClick={() => onOpen(task)} type="button">{nameOf(task)}</button>
                {(task.case_number || matterOf(task)) && <small title={joinDots(task.case_number, matterOf(task))}>{joinDots(task.case_number, matterOf(task))}</small>}
                {isFirm && peopleOf(task) && <small>{peopleOf(task)}</small>}
                <footer><span className={isLate(task) ? 'is-alert' : undefined}><Sym name="schedule" size={16} />{dueText(task)}</span><small>{SHORT[task.task_type] || typeOf(task)}</small></footer>
              </li>
            ))}</ul>
            {!rows.length && <p className="tk-none">Nothing here</p>}
            {rows.length > limit && <button className="lw-btn is-text" onClick={() => setOpen(open.includes(status) ? open.filter((item) => item !== status) : [...open, status])} type="button">{open.includes(status) ? 'Show fewer' : `Show all ${rows.length}`}</button>}
            {['Pending', 'In Progress'].includes(status) && <Link className="lw-btn is-text" to={`${LIST}/new${status === 'Pending' ? '' : '?status=In+Progress'}`}><Sym name="add" size={18} />Add task</Link>}
          </section>
        )
      })}
    </div>
  )
}
