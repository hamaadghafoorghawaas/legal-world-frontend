import { useCallback, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Sym from '../../components/Sym'
import { fetchTasks } from '../../services/taskReminderService'
import { pakistanToday } from '../../utils/pakistanTime'
import { clockTime } from '../../utils/taskSchedule'
import { Stat, StatSkeleton } from '../billing/BillingParts'
import { Snack } from '../case-management/CaseParts'
import { plural, useLoad } from '../clients/clientData'
import { Breadcrumb, EmptyState } from '../clients/ClientParts'
import useRetry from '../clients/useRetry'
import { byDue, daysBetween, dayText, isDeadline, isDone, isLate, isPrep, LIST } from './taskData'
import TaskDrawer from './TaskDrawer'
import TaskList from './TaskList'
import useTaskActions from './useTaskActions'

function Stats({ loading, tasks }) {
  if (loading) return <div aria-label="Loading figures" className="lw-stats" role="status">{[1, 2, 3, 4].map((item) => <StatSkeleton key={item} />)}</div>
  const lost = { value: '—', detail: 'Not available right now' }
  const list = [...(tasks || [])].sort(byDue)
  const open = list.filter((task) => !isDone(task))
  const today = list.filter((task) => task.due_date === pakistanToday())
  const done = today.filter(isDone).length
  const late = open.filter(isLate)
  const prep = open.filter(isPrep)
  const hearings = new Set(prep.map((task) => task.hearing_id).filter(Boolean)).size
  const deadlines = open.filter(isDeadline)
  const next = deadlines.find((task) => !isLate(task))
  const nothing = 'Nothing here yet'
  return (
    <div className="lw-stats">
      <Stat icon="event_available" label="Today" {...(!tasks ? lost : { value: today.length, detail: today.length ? `${done} done · ${today.length - done} left` : list.length ? 'Nothing due today' : nothing })} />
      <Stat icon="error" label="Overdue" {...(!tasks ? lost : { value: late.length, detail: late.length ? `Oldest is ${plural(daysBetween(late[0].due_date, pakistanToday()), 'day')} late` : list.length ? 'You are up to date' : nothing })} />
      <Stat icon="gavel" label="Hearings (prep)" {...(!tasks ? lost : { value: prep.length, detail: hearings ? `Open, for ${plural(hearings, 'hearing')}` : prep.length ? 'Open preparation tasks' : list.length ? 'Nothing to prepare' : nothing })} />
      <Stat icon="event" label="Deadlines" {...(!tasks ? lost : { value: deadlines.length, detail: next ? `Next: ${[dayText(next.due_date), clockTime(next.due_time)].filter(Boolean).join(', ')}` : deadlines.length ? 'All of them are overdue' : list.length ? 'No open deadlines' : nothing })} />
    </div>
  )
}

function Tasks() {
  const [params, setParams] = useSearchParams()
  const [snack, setSnack] = useState(null)
  const [picked, setPicked] = useState(null)
  const [fresh, setFresh] = useState(null)
  const load = useLoad(fetchTasks)
  const retryIn = useRetry(load)
  const { reload } = load

  // Only the newest answer counts when two changes were made quickly after each other.
  const turn = useRef(0)
  const refresh = useCallback(async () => {
    const mine = ++turn.current
    try {
      const list = await fetchTasks()
      if (mine === turn.current) setFresh(list)
    } catch { reload() }
  }, [reload])
  const retry = () => { setFresh(null); reload() }

  const openId = Number(params.get('task')) || null
  const go = (values, options) => setParams((current) => {
    const next = new URLSearchParams(current)
    Object.entries(values).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)))
    return next
  }, options)
  const open = (task) => go({ task: task.id })
  const actions = useTaskActions({ reload: refresh, say: setSnack, onOpen: open, onPick: (task) => setPicked((ids) => [...(ids || []), task.id]) })
  const hideSnack = useCallback(() => setSnack(null), [])

  const all = fresh || load.data
  const tasks = all && all.filter((task) => !actions.gone.includes(task.id))
  // "?status=overdue" is how the dashboard asks for the Overdue tab.
  const tab = params.get('tab') || (params.get('status') === 'overdue' ? 'overdue' : 'all')

  return (
    <section aria-label="Tasks and reminders" className="lw-dash cl-page bf-page bl-page hr-page tk-page">
      <header className="cl-head">
        <div><Breadcrumb parent="Dashboard" to="/dashboard">Tasks &amp; Reminders</Breadcrumb><h1>Tasks &amp; Reminders</h1><p>Everything you need to do, linked to the case it belongs to.</p></div>
        <div className="cl-actions">
          <a aria-label="How Tasks & Reminders works" className="lw-icon-btn" href="/watch-guides/task-calendar-management" rel="noreferrer" target="_blank" title="Guide"><Sym name="help" /></a>
          <Link className="lw-btn is-primary" to={`${LIST}/new`}><Sym name="add" size={20} />Add Task</Link>
        </div>
      </header>

      <Stats loading={load.loading} tasks={tasks} />
      {load.loading ? <section aria-label="Loading tasks" className="lw-card lw-skeleton-rows" role="status">{[1, 2, 3, 4, 5, 6].map((row) => <div key={row}><i /><span><b /><b /></span></div>)}</section>
        : !tasks ? <section className="lw-card"><EmptyState action={<button className="lw-btn is-primary" onClick={retry} type="button"><Sym name="refresh" size={20} />Try again</button>} icon="cloud_off" title="We couldn’t load your tasks">Check your internet connection and try again. Nothing was lost.</EmptyState></section>
          : <TaskList actions={actions} onOpen={open} onPick={setPicked} onTab={(key) => go({ tab: key === 'all' ? '' : key, status: '' }, { replace: true })} openId={openId} picked={picked} say={setSnack} tab={tab} tasks={tasks} />}

      {openId && !(load.error && !tasks) && <TaskDrawer actions={actions} key={openId} onClose={() => go({ task: '' }, { replace: true })} task={load.loading ? null : tasks?.find((task) => task.id === openId)} />}
      {actions.dialogs}
      {load.error ? <div className="lw-snack" role="alert"><span>Couldn’t reach the server.{retryIn > 0 && ` Retrying in ${retryIn} s.`}</span><button onClick={retry} type="button">Retry</button></div> : <Snack onClose={hideSnack} snack={snack} />}
    </section>
  )
}

export default Tasks
