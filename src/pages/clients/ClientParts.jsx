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

/** The ⋮ menu, or a button with "text". Items: { label, icon, to | href | onClick, hidden, danger }. A "danger" item is red, below a line. */
export function MoreMenu({ label = 'More actions', items, up = false, text, icon }) {
  const [open, setOpen] = useState(false)
  const root = useRef(null)
  const options = () => [...root.current.querySelectorAll('[role="menuitem"]')]
  const toTrigger = () => root.current?.querySelector('button')?.focus()
  // A menu takes the focus when it opens; the arrow keys then move along it.
  useEffect(() => { if (open) options()[0]?.focus() }, [open])
  const onKeyDown = (event) => {
    if (event.key === 'Tab') {
      toTrigger()
      setOpen(false)
      return
    }
    const all = options()
    const at = all.indexOf(document.activeElement)
    const next = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    all[(next + all.length) % all.length]?.focus()
  }
  useEffect(() => {
    if (!open) return undefined
    const close = (event) => {
      if (event.type === 'keydown' ? event.key === 'Escape' : !root.current?.contains(event.target)) {
        setOpen(false)
        if (event.type === 'keydown') toTrigger()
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
    <div className={`lw-menu cl-more ${text ? 'is-text' : ''}`} ref={root}>
      {text ? <button aria-expanded={open} aria-haspopup="menu" className="lw-btn is-outline" onClick={() => setOpen(!open)} type="button"><Sym name={icon} size={20} />{text}</button>
        : <button aria-expanded={open} aria-haspopup="menu" aria-label={label} className="lw-icon-btn" onClick={() => setOpen(!open)} type="button"><Sym name="more_vert" size={20} /></button>}
      {open && <div aria-label={text || label} className={`lw-pop lw-pop-menu ${up ? 'is-up' : ''}`} onKeyDown={onKeyDown} role="menu">
        {items.filter((item) => !item.hidden).map(({ label: name, icon: sign, to, href, onClick, danger }) => (to
          ? <Link key={name} onClick={() => setOpen(false)} role="menuitem" tabIndex={-1} to={to}><Sym name={sign} size={20} />{name}</Link>
          : href ? <a href={href} key={name} onClick={() => setOpen(false)} rel="noreferrer" role="menuitem" tabIndex={-1} target={href.startsWith('http') ? '_blank' : undefined}><Sym name={sign} size={20} />{name}</a>
          : <button className={danger ? 'is-danger' : undefined} key={name} onClick={(event) => { toTrigger(); setOpen(false); onClick(root.current?.querySelector('button') || event.currentTarget) }} role="menuitem" tabIndex={-1} type="button"><Sym name={sign} size={20} />{name}</button>))}
      </div>}
    </div>
  )
}

/** A rounded filter drop-down; with an "icon" it looks like a text button. Options: [value, label] pairs. */
export function PillSelect({ label, value, options, onChange, icon }) {
  return (
    <label className={`cl-pill ${icon ? 'is-text' : ''}`}>
      {icon && <Sym name={icon} size={20} />}
      <select aria-label={label} onChange={(event) => onChange(event.target.value)} value={value}>
        {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
      <Sym name="arrow_drop_down" size={20} />
    </label>
  )
}

/** The underlined tab bar. Tabs: [key, label, count]. Arrow keys move along it. */
export function Tabs({ label, tabs, value, onChange, className = '' }) {
  const onKeyDown = (event) => {
    const buttons = [...event.currentTarget.querySelectorAll('[role="tab"]')]
    const at = buttons.indexOf(event.target)
    const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: buttons.length - 1 }[event.key]
    if (next === undefined || at < 0) return
    event.preventDefault()
    buttons[(next + buttons.length) % buttons.length].focus()
  }
  return (
    <div aria-label={label} className={`lw-tabs cl-tabs ${className}`} onKeyDown={onKeyDown} role="tablist">
      {tabs.map(([key, text, count]) => <button aria-selected={value === key} key={key} onClick={() => onChange(key)} role="tab" tabIndex={value === key ? 0 : -1} type="button">{text}{count != null && <small>{count}</small>}</button>)}
    </div>
  )
}

/** Two or three choices in one rounded bar. Options: [value, label, icon]. */
export function Segmented({ label, name, value, options, onChange, disabled, required }) {
  return (
    <div aria-label={label} aria-required={required} className="cl-segment" role="radiogroup">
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
      {load?.error ? <EmptyState action={<button className="lw-btn is-tonal" onClick={load.reload} type="button"><Sym name="refresh" size={20} />Try again</button>} icon="cloud_off" title="Couldn’t load this">{load.offline ? 'Check your internet connection and try again.' : 'Something went wrong on our side. Try again in a moment.'}</EmptyState>
        : load?.loading ? <div aria-label={`Loading ${title}`} className="lw-skeleton-rows" role="status">{[1, 2, 3].map((row) => <div key={row}><i /><span><b /><b /></span></div>)}</div>
          : empty || children}
    </section>
  )
}
