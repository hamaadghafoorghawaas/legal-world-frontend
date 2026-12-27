import { useState } from 'react'
import { Link } from 'react-router-dom'
import Sym from '../../components/Sym'
import { pakistanToday } from '../../utils/pakistanTime'
import { clockTime } from '../../utils/taskSchedule'
import { joinDots, plural } from '../clients/clientData'
import { EmptyState } from '../clients/ClientParts'
import { dayWord, longDay, monthDays, monthLabel, monthOf, moveMonth, shortDate } from '../hearing/hearingData'
import { byDue, isDone, isLate, LIST, matterOf, nameOf, PRIORITIES, priorityOf } from './taskData'
import { DoneBox, PriorityChip } from './TaskParts'

const dot = (task) => <i className={`hr-dot tk-${priorityOf(task).toLowerCase()}`} />

export default function TaskCalendar({ tasks, actions, onOpen }) {
  const today = pakistanToday()
  const [day, setDay] = useState(today)
  const days = monthDays(day)
  const byDay = new Map()
  for (const task of [...tasks].sort((a, b) => isDone(a) - isDone(b) || byDue(a, b))) byDay.set(task.due_date, [...(byDay.get(task.due_date) || []), task])
  const list = byDay.get(day) || []
  const done = list.filter(isDone).length
  return (
    <div className="tk-calendar">
      <div>
        <div className="hr-cal-bar">
          <h2 aria-live="polite">{monthLabel(day)}</h2>
          <button aria-label="Previous month" className="lw-icon-btn" onClick={() => setDay(moveMonth(day, -1))} type="button"><Sym name="chevron_left" /></button>
          <button aria-label="Next month" className="lw-icon-btn" onClick={() => setDay(moveMonth(day, 1))} type="button"><Sym name="chevron_right" /></button>
          <button className="lw-btn is-outline" onClick={() => setDay(today)} type="button">Today</button>
        </div>
        <ul className="hr-legend">{PRIORITIES.map((name) => <li key={name}><i className={`tk-${name.toLowerCase()}`} />{name} priority</li>)}</ul>
        <div className="hr-month">
          <div aria-hidden="true" className="hr-weekdays">{days.slice(0, 7).map((key) => <span key={key}>{shortDate(key).split(',')[0]}</span>)}</div>
          <div className="hr-days tk-days">{days.map((key) => {
            const items = byDay.get(key) || []
            const shown = items.length > 3 ? 2 : 3
            return (
              <button aria-current={key === today ? 'date' : undefined} aria-label={joinDots(longDay(key), items.length ? plural(items.length, 'task') : 'no tasks')} aria-pressed={key === day} className={monthOf(key) === monthOf(day) ? undefined : 'is-outside'} key={key} onClick={() => setDay(key)} type="button">
                <b>{Number(key.slice(8))}</b>
                {items.slice(0, shown).map((task) => <span className={isDone(task) ? 'is-done' : undefined} key={task.id}>{dot(task)}<small>{nameOf(task)}</small></span>)}
                {items.length > shown && <small>+{items.length - shown} more</small>}
              </button>
            )
          })}</div>
        </div>
      </div>
      <section aria-label={longDay(day)} className="tk-day">
        <header className="lw-card-head"><div><h2>{shortDate(day)}</h2><p>{joinDots(dayWord(day), list.length ? plural(list.length, 'task') : 'No tasks', done > 0 && `${done} done`)}</p></div><Link aria-label={`Add task on ${longDay(day)}`} className="lw-icon-btn is-tonal" title="Add task" to={`${LIST}/new?dueDate=${day}`}><Sym name="add" size={20} /></Link></header>
        {list.length ? <ul>{list.map((task) => (
          <li className={isDone(task) ? 'is-done' : undefined} key={task.id}>
            <DoneBox actions={actions} task={task} />
            <div>
              <button className="tk-title" onClick={() => onOpen(task)} type="button">{nameOf(task)}</button>
              <p><PriorityChip task={task} /><small className={`hr-with-icon ${isLate(task) ? 'is-alert' : ''}`}><Sym name="schedule" size={16} />{joinDots(isDone(task) ? 'Done' : isLate(task) && 'Overdue', clockTime(task.due_time) || 'Any time')}</small></p>
              {(task.case_number || matterOf(task)) && <small>{[task.case_number, matterOf(task)].filter(Boolean).join(' ')}</small>}
            </div>
          </li>
        ))}</ul> : <EmptyState icon="event_available" title="Nothing due this day">Pick another day, or use + to add a task here.</EmptyState>}
      </section>
    </div>
  )
}
