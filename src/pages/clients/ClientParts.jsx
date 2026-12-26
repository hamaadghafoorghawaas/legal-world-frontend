import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Sym from '../../components/Sym'

export function Breadcrumb({ to, parent, children }) {
  return <nav aria-label="Breadcrumb" className="cl-crumbs"><Link to={to}>{parent}</Link><Sym name="chevron_right" size={16} /><span aria-current="page">{children}</span></nav>
}

export function GuideLink() {
  return <a aria-label="How clients and cases work" className="lw-icon-btn" href="/website/watch-guides/cases-and-clients" rel="noreferrer" target="_blank" title="Guide"><Sym name="help" /></a>
}

const chips = {
  Active: ['low', 'check_circle'], Archived: ['', 'archive'], Verified: ['low', 'verified_user'], Pending: ['medium', 'hourglass_top'], 'Needs documents': ['high', 'description'],
  Paid: ['low', 'check_circle'], 'Partially Paid': ['new', 'data_usage'], Unpaid: ['medium', 'schedule'], Overdue: ['high', 'error'], Draft: ['', 'edit_note'], Void: ['', 'block'],
}
export function StatusChip({ status, label }) {
  const [tone, icon] = chips[status] || ['', 'info']
  return <span className={`lw-chip ${tone ? `tone-${tone}` : ''}`}><Sym name={icon} size={16} />{label || status}</span>
}

export function EmptyState({ icon, title, children, action }) {
  return <div className={`lw-empty cl-empty ${icon === 'cloud_off' ? 'is-error' : ''}`}><span><Sym name={icon} /></span><b>{title}</b>{children && <p>{children}</p>}{action}</div>
}

/** The ⋮ menu. Items: { label, icon, to | onClick, hidden, danger }. A "danger" item is red, below a line. */
export function MoreMenu({ label = 'More actions', items, up = false }) {
  const [open, setOpen] = useState(false)
  const root = useRef(null)
  useEffect(() => {
    if (!open) return undefined
    const close = (event) => {
      if (event.type === 'keydown' ? event.key === 'Escape' : !root.current?.contains(event.target)) {
        setOpen(false)
        if (event.type === 'keydown') root.current?.querySelector('button')?.focus()
      }
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])
  return (
    <div className="lw-menu cl-more" ref={root}>
      <button aria-expanded={open} aria-label={label} className="lw-icon-btn" onClick={() => setOpen(!open)} type="button"><Sym name="more_vert" size={20} /></button>
      {open && <div className={`lw-pop lw-pop-menu ${up ? 'is-up' : ''}`}>
        {items.filter((item) => !item.hidden).map(({ label: text, icon, to, onClick, danger }) => (to
          ? <Link key={text} onClick={() => setOpen(false)} to={to}><Sym name={icon} size={20} />{text}</Link>
          : <button className={danger ? 'is-danger' : undefined} key={text} onClick={(event) => { setOpen(false); onClick(root.current?.querySelector('button') || event.currentTarget) }} type="button"><Sym name={icon} size={20} />{text}</button>))}
      </div>}
    </div>
  )
}

/** A rounded filter drop-down. Options: [value, label] pairs. */
export function PillSelect({ label, value, options, onChange }) {
  return (
    <label className="cl-pill">
      <select aria-label={label} onChange={(event) => onChange(event.target.value)} value={value}>
        {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
      <Sym name="arrow_drop_down" size={20} />
    </label>
  )
}

/** Two or three choices in one rounded bar. Options: [value, label, icon]. */
export function Segmented({ label, name, value, options, onChange, disabled }) {
  return (
    <div aria-label={label} className="cl-segment" role="radiogroup">
      {options.map(([key, text, icon]) => (
        <label key={key}><input checked={value === key} disabled={disabled} name={name} onChange={() => onChange(key)} type="radio" /><Sym fill={value === key} name={icon} size={18} />{text}</label>
      ))}
    </div>
  )
}

/** One line of a timeline: icon, title, details. */
export function Timeline({ items }) {
  return <ol className="cl-timeline">{items.map((item) => (
    <li key={item.key}><i><Sym name={item.icon} size={20} /></i><div><b>{item.title}</b>{item.body && <p>{item.body}</p>}<small className={item.alert ? 'is-alert' : undefined}>{item.meta}</small></div></li>
  ))}</ol>
}

/** A titled card whose content waits for a request made with useLoad. */
export function Panel({ title, detail, action, load, empty, className = '', children }) {
  return (
    <section className={`lw-card ${className}`}>
      <header className="lw-card-head"><div><h2>{title}</h2>{detail && <p>{detail}</p>}</div>{action}</header>
      {load?.error ? <EmptyState action={<button className="lw-btn is-tonal" onClick={load.reload} type="button"><Sym name="refresh" size={20} />Try again</button>} icon="cloud_off" title="Couldn’t load this">Check your internet connection and try again.</EmptyState>
        : load?.loading ? <div aria-label={`Loading ${title}`} className="lw-skeleton-rows" role="status">{[1, 2, 3].map((row) => <div key={row}><i /><span><b /><b /></span></div>)}</div>
          : empty || children}
    </section>
  )
}
