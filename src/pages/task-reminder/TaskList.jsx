import { useState } from 'react'
import { Link } from 'react-router-dom'
import Sym from '../../components/Sym'
import { isFirmWorkspace } from '../../data/workspaceAccess'
import { pakistanToday } from '../../utils/pakistanTime'
import { Pager } from '../briefcase/BriefcaseParts'
import { joinDots, plural } from '../clients/clientData'
import { EmptyState, MoreMenu, PillSelect, Segmented } from '../clients/ClientParts'
import useNarrow from '../clients/useNarrow'
import { longDay } from '../hearing/hearingData'
import TaskBoard from './TaskBoard'
import TaskCalendar from './TaskCalendar'
import TaskCharts from './TaskCharts'
import { dueText, isDeadline, isDone, isLate, isPrep, lawyerOf, LIST, matterOf, nameOf, peopleOf, PRIORITIES, priorityOf, SORTS, STATUSES, statusOf, taskGroups, typeOf } from './taskData'
import { DoneBox, PickAll, PriorityChip, TaskStatus } from './TaskParts'

const VIEWS = [['list', 'List', 'list'], ['board', 'Board', 'view_kanban'], ['calendar', 'Calendar', 'calendar_month']]

function BulkBar({ tasks, actions, onClose }) {
  const [menu, setMenu] = useState(false)
  const open = tasks.filter((task) => !isDone(task))
  const then = (work) => async () => { await work(); onClose() }
  return (
    <div aria-label="Selected tasks" className="tk-bulk" onKeyDown={(event) => { if (event.key === 'Escape') setMenu(false) }} role="toolbar">
      <button aria-label="Stop selecting" className="lw-icon-btn" onClick={onClose} type="button"><Sym name="close" size={20} /></button>
      <b aria-live="polite">{tasks.length} selected</b>
      <span>
        <button disabled={!open.length} onClick={then(() => actions.complete(open))} type="button"><Sym name="check" size={20} />Mark complete</button>
        <span className="lw-menu" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setMenu(false) }}>
          <button aria-expanded={menu} disabled={!tasks.length} onClick={() => setMenu(!menu)} type="button"><Sym name="flag" size={20} />Change priority</button>
          {menu && <div className="lw-pop lw-pop-menu">{PRIORITIES.map((name) => <button key={name} onClick={then(() => { setMenu(false); return actions.setPriority(tasks, name) })} type="button">{name}</button>)}</div>}
        </span>
        <button disabled={!open.length} onClick={() => actions.reschedule(open, onClose)} type="button"><Sym name="event" size={20} />Reschedule</button>
        <button disabled={!tasks.length} onClick={() => { actions.remove(tasks); onClose() }} type="button"><Sym name="delete" size={20} />Delete</button>
      </span>
    </div>
  )
}

/** "picked" is null, or the ids of the chosen tasks: then the boxes choose tasks instead of completing them. */
export default function TaskList({ tasks, actions, tab, onTab, onOpen, picked, onPick, openId, say }) {
  const narrow = useNarrow()
  const [search, setSearch] = useState('')
  const [priority, setPriority] = useState('')
  const [status, setStatus] = useState('')
  const [lawyer, setLawyer] = useState('')
  const [view, setView] = useState('list')
  const [sort, setSort] = useState({ key: '', down: false })
  const [size, setSize] = useState(25)
  const [page, setPage] = useState(1)
  const isFirm = isFirmWorkspace()
  const today = pakistanToday()

  const inTab = { all: () => true, today: (task) => task.due_date === today, overdue: isLate, hearings: isPrep, deadlines: isDeadline }
  const tabs = [['all', 'All'], ['today', 'Today'], ['overdue', 'Overdue'], ['hearings', 'Hearings'], ['deadlines', 'Deadlines']]
  const active = inTab[tab] ? tab : 'all'
  const words = search.trim().toLowerCase()
  const shown = tasks.filter((task) => inTab[active](task) && (!priority || priorityOf(task) === priority) && (!status || statusOf(task) === status) && (!lawyer || lawyerOf(task) === lawyer)
    && (!words || [task.title, task.case_name, task.case_number, task.client_name, task.lawyer_name, task.support_name, task.court_forum, task.description].join(' ').toLowerCase().includes(words)))
  const openCount = shown.filter((task) => !isDone(task)).length

  const order = SORTS[sort.key]
  const sorted = order && [...shown].sort((a, b) => order[1](a, b) * (sort.down ? -1 : 1))
  const groups = sorted ? (sorted.length ? [{ key: 'sorted', rows: sorted }] : []) : taskGroups(shown)
  // Pages count tasks, not groups; a group can go on over the next page.
  const pages = Math.max(1, Math.ceil(shown.length / size))
  const at = Math.min(page, pages)
  const visible = []
  let passed = 0
  for (const group of groups) {
    const rows = group.rows.slice(Math.max(0, (at - 1) * size - passed), Math.max(0, at * size - passed))
    passed += group.rows.length
    if (rows.length) visible.push({ ...group, count: group.rows.length, rows })
  }
  const onPage = visible.flatMap((group) => group.rows)

  const isPicking = picked !== null && view === 'list'
  const chosen = isPicking ? shown.filter((task) => picked.includes(task.id)) : []
  const pick = (ids) => onPick(ids.length ? ids : null)
  const togglePick = (task) => pick(picked.includes(task.id) ? picked.filter((id) => id !== task.id) : [...picked, task.id])
  const allPicked = isPicking && onPage.length > 0 && onPage.every((task) => picked.includes(task.id))
  const pickAll = () => pick(allPicked ? [] : onPage.map((task) => task.id))

  const change = (setter) => (value) => { setter(value); setPage(1); onPick(null) }
  const filtered = Boolean(words || priority || status || lawyer)
  const clear = () => { setSearch(''); setPriority(''); setStatus(''); setLawyer(''); setPage(1) }
  const by = (key) => { setSort(sort.key !== key ? { key, down: false } : sort.down ? { key: '', down: false } : { key, down: true }); setPage(1) }
  const statuses = STATUSES.filter((name) => name !== 'Scheduled' || tasks.some((task) => statusOf(task) === name))
  const lawyers = [...new Set(tasks.map(lawyerOf))].sort()
  const heading = { all: 'All tasks', today: `Today · ${longDay(today)}`, overdue: 'Overdue tasks', hearings: 'Hearing preparation', deadlines: 'Filing deadlines' }[active]
  const detail = view === 'board' ? `${plural(shown.length, 'task')} by status · drag a card to change its status`
    : isPicking ? 'Tick the tasks you want to change'
      : !tasks.length ? 'No tasks yet' : `${openCount} open${sort.key ? '' : ' · overdue first, then by due date'} · tick a box to complete`

  const box = (task) => (isPicking
    ? <input aria-label={`Select “${nameOf(task)}”`} checked={picked.includes(task.id)} className="tk-box" onChange={() => togglePick(task)} type="checkbox" />
    : <DoneBox actions={actions} task={task} />)
  const sub = (task) => joinDots(isFirm && peopleOf(task), String(task.description || '').split('\n')[0])
  const mark = (group) => <><i className={`hr-dot tk-${group.tone}`} />{group.label}<small>{group.count}</small></>
  const look = (task) => [isDone(task) && 'is-done', (isPicking ? picked.includes(task.id) : task.id === openId) && 'is-chosen'].filter(Boolean).join(' ') || undefined
  const last = onPage.slice(-4)
  const pillSort = [['', 'Sort: due date'], ['priority', 'Sort: priority'], ['status', 'Sort: status'], ['title', 'Sort: task name'], ['case', 'Sort: case'], ['type', 'Sort: type']]

  const none = !tasks.length ? <EmptyState action={<Link className="lw-btn is-primary" to={`${LIST}/new`}><Sym name="add" size={20} />Add Task</Link>} icon="task_alt" title="No tasks yet">Add one, or create preparation tasks from any hearing in one tap.</EmptyState>
    : filtered ? <EmptyState action={<button className="lw-btn is-tonal" onClick={clear} type="button">Clear filters</button>} icon="search" title="No tasks match">Try another word, priority or status.</EmptyState>
      : <EmptyState action={<Link className="lw-btn is-tonal" to={`${LIST}/new${{ today: `?dueDate=${today}`, hearings: '?taskType=hearing_prep', deadlines: '?taskType=filing_deadline' }[active] || ''}`}><Sym name="add" size={20} />Add Task</Link>} icon="task_alt" title={{ today: 'Nothing due today', overdue: 'Nothing is overdue' }[active] || 'No tasks here'} />

  return <>
    {active === 'all' && view === 'list' && !filtered && !isPicking && tasks.length > 0 && <TaskCharts onPriority={change(setPriority)} onStatus={change(setStatus)} tasks={tasks} />}
    <section className="lw-card cl-list">
      <div aria-label="Task lists" className="lw-tabs cl-tabs" role="group">{tabs.map(([key, label]) => <button aria-pressed={active === key} key={key} onClick={() => { onTab(key); setPage(1); onPick(null) }} type="button">{label}<small>{tasks.filter(inTab[key]).length}</small></button>)}</div>
      <div className="cl-toolbar">
        <label className="cl-search"><Sym name="search" size={20} /><input aria-label="Search tasks" onChange={(event) => change(setSearch)(event.target.value)} placeholder="Search tasks or case no." type="search" value={search} /></label>
        <PillSelect label="Priority" onChange={change(setPriority)} options={[['', 'Priority'], ...PRIORITIES.map((name) => [name, name])]} value={priority} />
        <PillSelect label="Status" onChange={change(setStatus)} options={[['', 'Status'], ...statuses.map((name) => [name, name])]} value={status} />
        {isFirm && <PillSelect label="Lawyer" onChange={change(setLawyer)} options={[['', 'Lawyer'], ...lawyers.map((name) => [name, name])]} value={lawyer} />}
        {narrow && view === 'list' && <PillSelect label="Sort" onChange={(key) => { setSort({ key, down: false }); setPage(1) }} options={pillSort} value={sort.key === 'due' ? '' : sort.key} />}
        <Segmented label="View" name="task-view" onChange={(next) => { setView(next); onPick(null) }} options={VIEWS} value={view} />
      </div>
      {view !== 'calendar' && <div className="hr-heading"><h2>{heading}</h2><p>{detail}</p></div>}
      {isPicking && <BulkBar actions={actions} onClose={() => onPick(null)} tasks={chosen} />}

      {view === 'calendar' ? <TaskCalendar actions={actions} onOpen={onOpen} tasks={shown} />
        : !shown.length ? none
          : view === 'board' ? <TaskBoard actions={actions} isFirm={isFirm} onOpen={onOpen} say={say} tasks={shown} />
            : narrow ? visible.map((group) => (
              <section className="hr-group" key={group.key}>
                {group.label && <h3>{mark(group)}</h3>}
                <ul className="cl-cards tk-cards">{group.rows.map((task) => (
                  <li className={look(task)} key={task.id}>
                    <div className="cl-card-top">{box(task)}<button className="tk-title" onClick={() => onOpen(task)} type="button">{nameOf(task)}</button><MoreMenu items={actions.menu(task)} label={`More actions for ${nameOf(task)}`} up={visible.at(-1) === group && group.rows.at(-1) === task && onPage.length > 2} /></div>
                    {(task.case_number || matterOf(task)) && <small>{joinDots(task.case_number, matterOf(task))}</small>}
                    {sub(task) && <small>{sub(task)}</small>}
                    <p className={isLate(task) ? 'is-alert' : undefined}><Sym name="schedule" size={18} />{dueText(task)}</p>
                    <p className="tk-chips"><PriorityChip task={task} /><TaskStatus task={task} /><small>{typeOf(task)}</small></p>
                  </li>
                ))}</ul>
              </section>
            )) : (
              <table className="cl-table hr-table tk-table">
                <thead><tr>
                  <th><PickAll all={allPicked} onChange={pickAll} some={isPicking && chosen.length > 0} /></th>
                  {Object.entries(SORTS).map(([key, [label]]) => <th aria-sort={sort.key === key ? (sort.down ? 'descending' : 'ascending') : undefined} key={key}><button onClick={() => by(key)} title={`Sort by ${label.toLowerCase()}`} type="button">{label}{sort.key === key && <Sym name={sort.down ? 'arrow_downward' : 'arrow_upward'} size={16} />}</button></th>)}
                  <th><span className="cl-hidden">More</span></th>
                </tr></thead>
                {visible.map((group) => (
                  <tbody key={group.key}>
                    {group.label && <tr className="hr-group-row"><th colSpan={8} scope="rowgroup"><span>{mark(group)}</span></th></tr>}
                    {group.rows.map((task) => (
                      <tr className={look(task)} key={task.id}>
                        <td>{box(task)}</td>
                        <td><button className="tk-title" onClick={() => onOpen(task)} title={nameOf(task)} type="button">{nameOf(task)}</button><small title={sub(task)}>{sub(task)}</small></td>
                        <td title={matterOf(task)}>{task.case_number || (task.case_name ? task.case_name : '—')}<small>{task.case_number || !task.case_name ? matterOf(task) || (task.case_number ? '' : 'General') : task.client_name}</small></td>
                        <td className={isLate(task) ? 'is-alert' : undefined} title={dueText(task)}>{dueText(task)}</td>
                        <td title={typeOf(task)}>{typeOf(task)}</td>
                        <td><PriorityChip task={task} /></td>
                        <td><TaskStatus task={task} /></td>
                        <td><MoreMenu items={actions.menu(task)} label={`More actions for ${nameOf(task)}`} up={onPage.length > 8 && last.includes(task)} /></td>
                      </tr>
                    ))}
                  </tbody>
                ))}
              </table>
            )}
      {view === 'list' && visible.length > 0 && <Pager at={at} count={shown.length} onPage={(next) => { setPage(next); onPick(null) }} onSize={change(setSize)} pages={pages} size={size} />}
    </section>
  </>
}
