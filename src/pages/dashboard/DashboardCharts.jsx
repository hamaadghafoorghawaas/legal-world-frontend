import { compactNumber, CASE_STAGES, PRIORITIES, stageTone } from './dashboardData'

export function Sparkline({ values, label }) {
  const max = Math.max(...values)
  const min = Math.min(...values)
  const points = values.map((value, index) => [
    2 + (index * 92) / (values.length - 1),
    max === min ? 15 : 26 - ((value - min) / (max - min)) * 22,
  ])
  const line = points.map(([x, y]) => `${x},${y}`).join(' ')
  const [lastX, lastY] = points.at(-1)
  return (
    <svg aria-label={label} className="lw-spark" height="30" role="img" viewBox="0 0 98 30" width="98">
      <polygon points={`2,30 ${line} ${lastX},30`} />
      <polyline points={line} />
      <circle cx={lastX} cy={lastY} r="2.5" />
    </svg>
  )
}

export function StageBars({ counts }) {
  const max = Math.max(...Object.values(counts), 1)
  return (
    <ul className="lw-stages">
      {CASE_STAGES.map((stage) => (
        <li className={`tone-${stageTone(stage)}`} key={stage}>
          <i /><span>{stage}</span>
          <div><b style={{ width: `${(counts[stage] / max) * 72}%` }} /><strong>{counts[stage]}</strong></div>
        </li>
      ))}
    </ul>
  )
}

// A round axis top that divides into four: 2M, 400k, 80...
function axisTop(max) {
  if (max <= 0) return 4
  const unit = 10 ** Math.floor(Math.log10(max))
  return [1, 2, 4, 6, 8, 10].map((step) => step * unit).find((top) => top >= max)
}

const axisLabel = (value) => {
  if (value >= 1e6) return `${Number((value / 1e6).toFixed(2))}M`
  if (value >= 1000) return `${Number((value / 1000).toFixed(1))}k`
  return String(value)
}

export function BillingChart({ rows }) {
  const top = axisTop(Math.max(...rows.flatMap((row) => [row.billed, row.collected])))
  return (
    <div className="lw-bars">
      <div aria-hidden="true" className="lw-bars-axis">
        {[4, 3, 2, 1, 0].map((step) => <span key={step}>{axisLabel((top * step) / 4)}</span>)}
      </div>
      <ul>
        {rows.map((row) => {
          const name = new Date(`${row.month}-15T00:00:00Z`).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })
          const text = `${name}: PKR ${compactNumber(row.billed)} billed, PKR ${compactNumber(row.collected)} collected`
          return (
            <li key={row.month} title={text}>
              <div aria-label={text} role="img">
                <i className="is-billed" style={{ height: `${(row.billed / top) * 100}%` }} />
                <i className="is-collected" style={{ height: `${(row.collected / top) * 100}%` }} />
              </div>
              <span aria-hidden="true">{name}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function PriorityDonut({ counts, total }) {
  const radius = 60
  const around = 2 * Math.PI * radius
  const shown = PRIORITIES.filter((name) => counts[name])
  const gap = shown.length > 1 ? 2.5 : 0
  const percent = (name) => Math.round((counts[name] / total) * 100)
  return (
    <div className="lw-donut">
      <svg aria-label={PRIORITIES.map((name) => `${name} ${counts[name]}`).join(', ')} height="136" role="img" viewBox="0 0 136 136" width="136">
        {shown.map((name, index) => {
          const before = shown.slice(0, index).reduce((sum, item) => sum + counts[item], 0)
          const length = (counts[name] / total) * around
          return (
            <circle
              className={`tone-${name.toLowerCase()}`}
              cx="68" cy="68" key={name} r={radius}
              strokeDasharray={`${Math.max(length - gap, 1)} ${around}`}
              strokeDashoffset={-(before / total) * around}
              transform="rotate(-90 68 68)"
            />
          )
        })}
        <text className="is-total" x="68" y="71">{total}</text>
        <text x="68" y="90">Open</text>
      </svg>
      <ul>
        {PRIORITIES.map((name) => (
          <li className={`tone-${name.toLowerCase()}`} key={name}><i /><span>{name}</span><strong>{counts[name]} · {percent(name)}%</strong></li>
        ))}
      </ul>
    </div>
  )
}
