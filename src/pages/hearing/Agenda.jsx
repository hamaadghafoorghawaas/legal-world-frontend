import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Sym from '../../components/Sym'
import { completeTask, fetchTasks } from '../../services/taskReminderService'
import { hearingCourt, pakistanTimeValue, pakistanToday } from '../../utils/pakistanTime'
import { joinDots, plural } from '../clients/clientData'
import { EmptyState, PillSelect, Segmented } from '../clients/ClientParts'
import { addDays, byTime, can, caseName, chipOf, clashIds, dayOf, dayWord, isOpenTask, longDay, minutesOf, monthDays, monthLabel, monthOf, moveMonth, rangeLabel, shortDate, timeText, weekOf } from './hearingData'
import { NextStep } from './HearingList'

const SPANS = [['month', 'Month', 'calendar_month'], ['week', 'Week', 'table_chart'], ['day', 'Day', 'event']]
const LEGEND = [['scheduled', 'Scheduled'], ['done', 'Completed or adjourned'], ['cancelled', 'Cancelled'], ['review', 'Past - needs result']]
const HOUR = 60
const colorOf = (hearing) => chipOf(hearing)[3]
const weekdayOf = (day) => shortDate(day).split(',')[0]

function Month({ days, month, byDay, tasksOf, selected, onSelect, onOpen }) {
  const today = pakistanToday()
  return (
    <div className="hr-month">
      <div aria-hidden="true" className="hr-weekdays">{days.slice(0, 7).map((day) => <span key={day}>{weekdayOf(day)}</span>)}</div>
      <div className="hr-days">{days.map((day) => {
        const list = byDay(day)
        const tasks = tasksOf(day).length
        return (
          <button aria-current={day === today ? 'date' : undefined} aria-label={joinDots(longDay(day), list.length ? plural(list.length, 'hearing') : 'no hearings', tasks > 0 && `${plural(tasks, 'task')} due`)} aria-pressed={day === selected} className={monthOf(day) === month ? undefined : 'is-outside'} key={day} onClick={() => onSelect(day)} onDoubleClick={() => onOpen(day)} type="button">
            <b>{Number(day.slice(8))}</b>
            {list.length > 0 && <span className="hr-marks">{list.slice(0, 4).map((hearing) => <i className={`is-${colorOf(hearing)}`} key={hearing.id} />)}</span>}
            {list.length > 0 && <small>{plural(list.length, 'hearing')}</small>}
            {tasks > 0 && <small>{plural(tasks, 'task')}</small>}
          </button>
        )
      })}</div>
    </div>
  )
}

/** Hearings at the same time share the width. The court gives no end time, so each one is drawn an hour long. */
function lanes(list) {
  const placed = []
  let cluster = []
  let end = -1
  const close = () => { cluster.forEach((item) => { item.of = Math.max(...cluster.map((other) => other.lane)) + 1 }); cluster = [] }
  for (const hearing of list) {
    const from = minutesOf(hearing)
    if (from >= end) close()
    const taken = cluster.filter((item) => item.from + HOUR > from).map((item) => item.lane)
    let lane = 0
    while (taken.includes(lane)) lane += 1
    const item = { hearing, from, lane, of: 1 }
    cluster.push(item)
    placed.push(item)
    end = Math.max(end, from + HOUR)
  }
  close()
  return placed
}

function TimeGrid({ days, byDay, onSelect }) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(timer)
  }, [])
  const today = pakistanToday()
  const timed = days.flatMap(byDay).filter((hearing) => !hearing.time_not_fixed).map(minutesOf)
  const open = days.map((day) => byDay(day).filter((hearing) => hearing.time_not_fixed))
  const from = Math.min(9, ...timed.map((minute) => Math.floor(minute / HOUR)))
  const to = Math.min(24, Math.max(18, ...timed.map((minute) => Math.ceil(minute / HOUR) + 1)))
  const hours = Array.from({ length: to - from }, (_, index) => from + index)
  const [hour, minute] = pakistanTimeValue(now).split(':').map(Number)
  const line = (hour + minute / 60 - from) / hours.length
  const block = (hearing, style) => (
    <Link className={`hr-block is-${colorOf(hearing)}`} key={hearing.id} style={style} title={joinDots(timeText(hearing), caseName(hearing), hearingCourt(hearing), chipOf(hearing)[0])} to={`/court-deadlines/${hearing.id}/details`}>
      <b>{caseName(hearing)}</b><small>{joinDots(timeText(hearing), hearingCourt(hearing), days.length === 1 && hearing.purpose)}</small>
    </Link>
  )
  return (
    <div className="hr-time-scroll">
      <div className={`hr-time ${days.length === 1 ? 'is-day' : ''}`} style={{ '--days': days.length, '--hours': hours.length }}>
        {days.length > 1 && <div className="hr-time-head"><span />{days.map((day) => <button aria-current={day === today ? 'date' : undefined} key={day} onClick={() => onSelect(day)} title="Open this day" type="button"><small>{weekdayOf(day)}</small><b>{Number(day.slice(8))}</b></button>)}</div>}
        {open.some((list) => list.length) && <div className="hr-time-open"><small>Time not fixed</small>{open.map((list, index) => <div key={days[index]}>{list.map((hearing) => block(hearing))}</div>)}</div>}
        <div className="hr-time-body">
          <div className="hr-hours">{hours.map((value) => <small key={value}>{value % 12 || 12} {value < 12 ? 'AM' : 'PM'}</small>)}</div>
          {days.map((day) => (
            <div className="hr-column" key={day}>
              {lanes(byDay(day).filter((hearing) => !hearing.time_not_fixed)).map(({ hearing, from: start, lane, of }) => block(hearing, { top: `${((start / HOUR - from) / hours.length) * 100}%`, height: `${100 / hours.length}%`, left: `${(lane / of) * 100}%`, width: `${100 / of}%` }))}
              {day === today && line >= 0 && line <= 1 && <i aria-hidden="true" className="hr-now" style={{ top: `${line * 100}%` }} />}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function DayCard({ day, hearings, tasks, onRecord, onComplete, busy, onFullDay }) {
  const clashes = clashIds(hearings)
  const word = dayWord(day)
  const short = shortDate(day).split(', ')[1]
  const groups = [['Preparation due', tasks.filter((task) => task.task_type === 'hearing_prep')], ['Other tasks due', tasks.filter((task) => task.task_type !== 'hearing_prep')]].filter(([, list]) => list.length)
  return (
    <section aria-label={longDay(day)} className="lw-card hr-day-card">
      <header className="lw-card-head"><div><h2>{shortDate(day)}</h2><p>{joinDots(word, hearings.length ? plural(hearings.length, 'hearing') : 'No hearings')}</p></div><Link aria-label={`Add hearing on ${longDay(day)}`} className="lw-icon-btn is-tonal" title="Add hearing" to={`/court-deadlines/new?date=${day}`}><Sym name="add" size={20} /></Link></header>
      {hearings.length ? <ol className="hr-agenda">{hearings.map((hearing) => (
        <li key={hearing.id}>
          <time dateTime={hearing.hearing_datetime}>{hearing.time_not_fixed ? 'Not fixed' : <>{timeText(hearing).split(' ')[0]} <small>{timeText(hearing).split(' ')[1]}</small></>}</time>
          <i />
          <div>
            <Link to={`/court-deadlines/${hearing.id}/details`}>{caseName(hearing)}</Link>
            <small>{joinDots(hearingCourt(hearing), hearing.bench)}</small>
            {hearing.purpose && <small className="hr-with-icon"><Sym name="flag" size={16} />Purpose: {hearing.purpose}</small>}
            {clashes.has(hearing.id) && <small className="is-alert">Same time as another hearing</small>}
            <NextStep card className="hr-small" hearing={hearing} onRecord={onRecord} />
          </div>
        </li>
      ))}</ol>
        : <EmptyState action={<Link className="lw-btn is-tonal" to={`/court-deadlines/new?date=${day}`}><Sym name="add" size={20} />Add hearing on {short}</Link>} icon="event" title="No hearings scheduled for this date">Pick another date, or add a hearing for {short}.</EmptyState>}
      {groups.map(([label, list]) => (
        <div className="hr-due" key={label}>
          <h3>{joinDots(`${label}${word ? ` ${word.toLowerCase()}` : ''}`, list.length)}</h3>
          <ul>{list.map((task) => <li key={task.id}><input aria-label={`Mark “${task.title}” done`} checked={busy === task.id} disabled={Boolean(busy)} onChange={() => onComplete(task)} type="checkbox" /><Link to={`/calendar/new?task=${task.id}&mode=view`}>{task.title}{task.case_name && <small>{task.case_name}</small>}</Link></li>)}</ul>
        </div>
      ))}
      {onFullDay && <button className="lw-link" onClick={onFullDay} type="button">Open full day<Sym name="arrow_forward" size={18} /></button>}
    </section>
  )
}

function Agenda({ hearings, actions, initial, onChanged, say }) {
  const [span, setSpan] = useState(['week', 'day'].includes(initial) ? initial : 'month')
  const [day, setDay] = useState(pakistanToday)
  const [court, setCourt] = useState('')
  const [busy, setBusy] = useState(null)

  const days = { month: () => monthDays(day), week: () => weekOf(day), day: () => [day] }[span]()
  const shown = hearings.filter((hearing) => !court || hearingCourt(hearing) === court).sort(byTime)
  const map = new Map()
  for (const hearing of shown) map.set(dayOf(hearing), [...(map.get(dayOf(hearing)) || []), hearing])
  const byDay = (key) => map.get(key) || []

  // Tasks of the month on screen; asked again when the hearings were reloaded.
  const range = monthDays(day)
  const [tasks, setTasks] = useState([])
  const reloadKey = `${range[0]} ${range.at(-1)}`
  useEffect(() => {
    if (!can.tasks()) return undefined
    let active = true
    const [from, to] = reloadKey.split(' ')
    fetchTasks({ date_from: from, date_to: to, open: 1 }).then((list) => { if (active) setTasks(list) }).catch(() => {})
    return () => { active = false }
  }, [reloadKey, hearings])
  const tasksOf = (key) => tasks.filter((task) => task.due_date === key && isOpenTask(task))

  const complete = async (task) => {
    setBusy(task.id)
    try {
      await completeTask(task.id)
      setTasks((current) => current.filter((item) => item.id !== task.id))
      onChanged()
      say(`“${task.title}” is done.`)
    } catch (error) {
      say(error.message, true)
    }
    setBusy(null)
  }

  const move = (step) => setDay(span === 'month' ? moveMonth(day, step) : addDays(day, step * (span === 'week' ? 7 : 1)))
  const courts = [...new Set(hearings.map((hearing) => hearingCourt(hearing)))].sort()
  const title = { month: monthLabel(day), week: rangeLabel(days[0], days.at(-1)), day: longDay(day) }[span]
  const openDay = (key) => { setDay(key); setSpan('day') }

  return (
    <div className={`hr-agenda-grid ${span === 'week' ? 'is-wide' : ''}`}>
      <section aria-label="Calendar" className="lw-card">
        <div className="hr-cal-bar">
          <h2 aria-live="polite">{title}</h2>
          <span><button aria-label={`Previous ${span}`} className="lw-icon-btn" onClick={() => move(-1)} type="button"><Sym name="chevron_left" /></button><button aria-label={`Next ${span}`} className="lw-icon-btn" onClick={() => move(1)} type="button"><Sym name="chevron_right" /></button></span>
          <button className="lw-btn is-outline" onClick={() => setDay(pakistanToday())} type="button">Today</button>
          <PillSelect label="Court" onChange={setCourt} options={[['', 'All courts'], ...courts.map((name) => [name, name])]} value={court} />
          <Segmented label="Show" name="agenda-span" onChange={setSpan} options={SPANS} value={span} />
        </div>
        <ul className="hr-legend">{LEGEND.map(([key, label]) => <li key={key}><i className={`is-${key}`} />{label}</li>)}</ul>
        {span === 'month' ? <Month byDay={byDay} days={days} month={monthOf(day)} onOpen={openDay} onSelect={setDay} selected={day} tasksOf={tasksOf} /> : <TimeGrid byDay={byDay} days={days} onSelect={openDay} />}
      </section>
      {span !== 'week' && <DayCard busy={busy} day={day} hearings={byDay(day)} onComplete={complete} onFullDay={span === 'month' && byDay(day).length > 0 ? () => setSpan('day') : null} onRecord={actions.record} tasks={tasksOf(day)} />}
    </div>
  )
}

export default Agenda
