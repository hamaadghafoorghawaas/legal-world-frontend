import { plural } from '../clients/clientData'
import { MoreMenu } from '../clients/ClientParts'
import { isDone, PRIORITIES, PRIORITY_ICONS, priorityOf, STATUS_LOOK, STATUSES, statusOf } from './taskData'

/** Colours are the ones each priority and status has everywhere in the app. */
export default function TaskCharts({ tasks, onPriority, onStatus }) {
  const open = tasks.filter((task) => !isDone(task))
  const priorities = PRIORITIES.map((name) => ({ name, count: open.filter((task) => priorityOf(task) === name).length })).filter((row) => row.count)
  // The server no longer makes "Scheduled" tasks, so the row is only there when an old one is.
  const statuses = ['Pending', 'Scheduled', 'In Progress', 'Completed', 'Overdue'].map((name) => ({ name, count: tasks.filter((task) => statusOf(task) === name).length })).filter((row) => row.count || row.name !== 'Scheduled')
  const top = Math.max(1, ...statuses.map((row) => row.count))
  const around = 2 * Math.PI * 60
  const gap = priorities.length > 1 ? 2.5 : 0
  return (
    <div className="bl-charts">
      <section className="lw-card hr-chart">
        <header className="lw-card-head"><div><h2>Open tasks by priority</h2><p>{plural(open.length, 'open task')}</p></div>{open.length > 0 && <MoreMenu items={priorities.map((row) => ({ label: `Show ${row.name} only`, icon: PRIORITY_ICONS[row.name], onClick: () => onPriority(row.name) }))} label="More for this chart" />}</header>
        {open.length ? <div className="lw-donut hr-donut">
          <svg aria-label={priorities.map((row) => `${row.name} ${row.count}`).join(', ')} height="150" role="img" viewBox="0 0 136 136" width="150">
            {priorities.map((row, index) => {
              const before = priorities.slice(0, index).reduce((sum, item) => sum + item.count, 0)
              return <circle className={`tone-${row.name.toLowerCase()}`} cx="68" cy="68" key={row.name} r="60" strokeDasharray={`${Math.max((row.count / open.length) * around - gap, 1)} ${around}`} strokeDashoffset={-(before / open.length) * around} transform="rotate(-90 68 68)"><title>{`${row.name}: ${plural(row.count, 'task')}`}</title></circle>
            })}
            <text className="is-total" x="68" y="71">{open.length}</text><text x="68" y="90">Open</text>
          </svg>
          <ul>{priorities.map((row) => <li className={`tone-${row.name.toLowerCase()}`} key={row.name}><i /><span>{row.name}</span><strong>{row.count} · {Math.round((row.count / open.length) * 100)}%</strong></li>)}</ul>
        </div> : <p className="bl-none">Nothing open. Everything is done.</p>}
      </section>
      <section className="lw-card hr-chart">
        <header className="lw-card-head"><div><h2>Tasks by status</h2><p>All {plural(tasks.length, 'task')}</p></div><MoreMenu items={STATUSES.filter((name) => statuses.some((row) => row.name === name && row.count)).map((name) => ({ label: `Show ${name} only`, icon: STATUS_LOOK[name][1], onClick: () => onStatus(name) }))} label="More for this chart" /></header>
        <ul className="tk-bars">{statuses.map((row) => (
          <li key={row.name} title={`${row.name}: ${plural(row.count, 'task')} (${Math.round((row.count / tasks.length) * 100)}%)`}><span>{row.name}</span><div><i className={`tk-${STATUS_LOOK[row.name][2]}`} style={{ width: `${(row.count / top) * 100}%` }} /></div><b>{row.count}</b></li>
        ))}</ul>
      </section>
    </div>
  )
}
