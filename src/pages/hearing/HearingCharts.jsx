import { hearingCourt, pakistanToday } from '../../utils/pakistanTime'
import { plural } from '../clients/clientData'
import { MoreMenu } from '../clients/ClientParts'
import { dayOf, monthLabel, monthOf, rangeLabel, shortDate, weekOf } from './hearingData'

/** [court, hearings] with the coloured courts first and the rest added up as "Other courts". */
function courtRows(hearings, toneOf) {
  const counts = new Map()
  for (const hearing of hearings) {
    const court = hearingCourt(hearing)
    const tone = toneOf(court)
    const name = tone === 'other' ? 'Other courts' : court
    counts.set(name, { name, tone, count: (counts.get(name)?.count || 0) + 1 })
  }
  return [...counts.values()].sort((a, b) => a.tone.localeCompare(b.tone))
}

const Legend = ({ rows }) => <ul className="hr-legend">{rows.map((row) => <li key={row.name}><i className={`hr-${row.tone}`} />{row.name}</li>)}</ul>

function WeekChart({ hearings, toneOf, onOpen }) {
  const today = pakistanToday()
  const week = weekOf(today)
  const inWeek = hearings.filter((hearing) => week.includes(dayOf(hearing)))
  // Courts do not sit on Sunday, so it shows only when something is set for it.
  const days = week.filter((day, index) => index < 6 || inWeek.some((hearing) => dayOf(hearing) === day))
  const perDay = days.map((day) => ({ day, rows: courtRows(inWeek.filter((hearing) => dayOf(hearing) === day), toneOf) }))
    .map((item) => ({ ...item, total: item.rows.reduce((sum, row) => sum + row.count, 0) }))
  const top = Math.ceil(Math.max(5, ...perDay.map((item) => item.total)) / 5) * 5
  return (
    <section className="lw-card hr-chart">
      <header className="lw-card-head"><div><h2>Hearings this week</h2><p>{rangeLabel(days[0], days.at(-1))} · {plural(inWeek.length, 'hearing')}{inWeek.length > 0 && ', coloured by court'}</p></div><MoreMenu items={[{ label: 'Open week in Agenda', icon: 'calendar_month', onClick: () => onOpen('week') }]} label="More for this chart" /></header>
      <div className="hr-bars" style={{ '--days': days.length }}>
        <div aria-hidden="true" className="hr-axis">{[5, 4, 3, 2, 1, 0].map((step) => <span key={step}>{(top / 5) * step}</span>)}</div>
        <ul>{perDay.map(({ day, rows, total }) => (
          <li aria-current={day === today ? 'date' : undefined} aria-label={`${shortDate(day)}: ${plural(total, 'hearing')}${total ? `. ${rows.map((row) => `${row.name} ${row.count}`).join(', ')}` : ''}`} key={day} tabIndex={0}>
            <div aria-hidden="true">{rows.map((row) => <i className={`hr-${row.tone}`} key={row.name} style={{ height: `${(row.count / top) * 100}%` }} />)}</div>
            <span aria-hidden="true">{shortDate(day).split(',')[0]}</span>
            <div aria-hidden="true" className="hr-tip"><b>{shortDate(day)}</b>{total ? rows.map((row) => <span key={row.name}><i className={`hr-${row.tone}`} />{row.name}<b>{row.count}</b></span>) : <span>No hearings</span>}</div>
          </li>
        ))}</ul>
      </div>
      {inWeek.length > 0 && <Legend rows={courtRows(inWeek, toneOf)} />}
    </section>
  )
}

function CourtChart({ hearings, toneOf, onOpen }) {
  const month = pakistanToday()
  const inMonth = hearings.filter((hearing) => monthOf(dayOf(hearing)) === monthOf(month))
  const rows = courtRows(inMonth, toneOf)
  const around = 2 * Math.PI * 60
  const gap = rows.length > 1 ? 2.5 : 0
  return (
    <section className="lw-card hr-chart">
      <header className="lw-card-head"><div><h2>Hearings by court</h2><p>{monthLabel(month)} · {plural(inMonth.length, 'hearing')}</p></div><MoreMenu items={[{ label: 'Open month in Agenda', icon: 'calendar_month', onClick: () => onOpen('month') }]} label="More for this chart" /></header>
      {rows.length ? <div className="lw-donut hr-donut">
        <svg aria-label={rows.map((row) => `${row.name} ${row.count}`).join(', ')} height="150" role="img" viewBox="0 0 136 136" width="150">
          {rows.map((row, index) => {
            const before = rows.slice(0, index).reduce((sum, item) => sum + item.count, 0)
            const length = (row.count / inMonth.length) * around
            return <circle className={`hr-${row.tone}`} cx="68" cy="68" key={row.name} r="60" strokeDasharray={`${Math.max(length - gap, 1)} ${around}`} strokeDashoffset={-(before / inMonth.length) * around} transform="rotate(-90 68 68)"><title>{`${row.name}: ${plural(row.count, 'hearing')}`}</title></circle>
          })}
          <text className="is-total" x="68" y="71">{inMonth.length}</text><text x="68" y="90">{inMonth.length === 1 ? 'hearing' : 'hearings'}</text>
        </svg>
        <ul>{rows.map((row) => <li className={`hr-${row.tone}`} key={row.name}><i /><span>{row.name}</span><strong>{row.count} · {Math.round((row.count / inMonth.length) * 100)}%</strong></li>)}</ul>
      </div> : <p className="bl-none">No hearings this month.</p>}
    </section>
  )
}

export default function HearingCharts(props) {
  return <div className="bl-charts"><WeekChart {...props} /><CourtChart {...props} /></div>
}
