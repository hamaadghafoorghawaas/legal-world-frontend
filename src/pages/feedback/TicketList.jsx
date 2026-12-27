import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Sym from '../../components/Sym'
import { visibleFeedbackModules } from '../../data/feedbackOptions'
import { FilterMenu, Pager, Path } from '../briefcase/BriefcaseParts'
import { joinDots, plural, shortDate, useLoad } from '../clients/clientData'
import { EmptyState } from '../clients/ClientParts'
import { categoryOf, loadTickets, NEW, STATUSES, statusOf, ticketUrl } from './feedbackData'
import { PriorityChip, StatusChip } from './FeedbackParts'

function Ticket({ ticket, isNew }) {
  const isUpdated = shortDate(ticket.updated_at) !== shortDate(ticket.created_at)
  return (
    <li><Link className={`lw-card fb-ticket ${isNew ? 'is-new' : ''}`} to={ticketUrl(ticket.id)}>
      <div><small>{joinDots(ticket.ticket_number, categoryOf(ticket))}</small><StatusChip status={statusOf(ticket)} /></div>
      <b>{ticket.subject}</b>
      <div><span>{ticket.module && <small><Sym name="apps" size={16} />{ticket.module}</small>}<PriorityChip priority={ticket.priority} /><small>{joinDots(`Opened ${shortDate(ticket.created_at)}`, isUpdated && `Updated ${shortDate(ticket.updated_at)}`)}</small></span>
        <small>{ticket.attachments_count > 0 && <><Sym name="attach_file" size={16} />{plural(ticket.attachments_count, 'file')}</>}<Sym name="chevron_right" size={20} /></small></div>
    </Link></li>
  )
}

function TicketList() {
  const { state } = useLocation()
  const load = useLoad(loadTickets)
  const [text, setText] = useState('')
  const [statuses, setStatuses] = useState([])
  const [modules, setModules] = useState([])
  const [page, setPage] = useState(1)
  const [size, setSize] = useState(10)
  const change = (setter) => (value) => { setter(value); setPage(1) }
  const tickets = load.data || []
  const words = text.trim().toLowerCase()
  const found = tickets.filter((ticket) => (!words || `${ticket.ticket_number} ${ticket.subject}`.toLowerCase().includes(words)) && (!modules.length || modules.includes(ticket.module)))
  const shown = found.filter((ticket) => !statuses.length || statuses.includes(statusOf(ticket)))
  const pages = Math.max(1, Math.ceil(shown.length / size))
  const at = Math.min(page, pages)
  const clear = () => { setText(''); setStatuses([]); setModules([]); setPage(1) }
  const allModules = [...new Set([...visibleFeedbackModules(), ...tickets.map((ticket) => ticket.module).filter(Boolean)])]
  return (
    <section aria-label="My Feedback" className="lw-dash cl-page bf-page fb-page">
      <header className="cl-head"><div><Path steps={[['Dashboard', '/dashboard']]}>Feedback</Path><h1>My Feedback</h1><p>Track bugs, ideas and support requests you sent to the Legal World team.</p></div>
        <div className="cl-actions"><Link className="lw-btn is-primary" to={NEW}><Sym name="add" size={20} />New feedback</Link></div></header>
      {!load.data ? <section className="lw-card">{load.error
        ? <EmptyState action={<button className="lw-btn is-tonal" onClick={load.reload} type="button"><Sym name="refresh" size={20} />Try again</button>} icon="cloud_off" title="We couldn’t load your feedback">Check your internet connection and try again.</EmptyState>
        : <div aria-label="Loading feedback" className="lw-skeleton-rows" role="status">{[1, 2, 3, 4].map((row) => <div key={row}><span><b /><b /></span></div>)}</div>}</section>
        : !tickets.length ? <section className="lw-card fb-none"><EmptyState action={<div className="cl-actions"><Link className="lw-btn is-outline" state={{ category: 'Bug' }} to={NEW}><Sym name="bug_report" size={20} />Report a problem</Link><Link className="lw-btn is-primary" state={{ category: 'Feature request' }} to={NEW}><Sym name="lightbulb" size={20} />Share an idea</Link></div>} icon="forum" title="No feedback yet">Found a bug or have an idea? Tell us. You can follow every reply from the team here.</EmptyState></section>
          : <>
            <section aria-label="Filters" className="lw-card fb-bar">
              <label className="cl-search"><Sym name="search" size={20} /><input aria-label="Search feedback" onChange={(event) => change(setText)(event.target.value)} placeholder="Search by ticket number or subject" type="search" value={text} /></label>
              <FilterMenu label="Status" onChange={change(setStatuses)} options={Object.keys(STATUSES)} render={(status) => <><StatusChip status={status} /><small>{found.filter((ticket) => statusOf(ticket) === status).length}</small></>} title="Filter by status" value={statuses} />
              <FilterMenu label="Module" onChange={change(setModules)} options={allModules} title="Filter by module" value={modules} />
              <span role="status">{plural(shown.length, 'ticket')}</span>
            </section>
            {shown.length ? <ul className="fb-tickets">{shown.slice((at - 1) * size, at * size).map((ticket) => <Ticket isNew={state?.sent === ticket.id} key={ticket.id} ticket={ticket} />)}</ul>
              : <section className="lw-card"><EmptyState action={<button className="lw-btn is-tonal" onClick={clear} type="button"><Sym name="filter_alt_off" size={20} />Clear filters</button>} icon="search_off" title={words ? `No tickets match “${text.trim()}”` : 'No tickets match these filters'}>Try another word or clear the filters.</EmptyState></section>}
            {shown.length > 10 && <Pager at={at} count={shown.length} onPage={setPage} onSize={change(setSize)} pages={pages} size={size} />}
          </>}
    </section>
  )
}

export default TicketList
