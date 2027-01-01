import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Dialog from '../../components/Dialog'
import Sym from '../../components/Sym'
import { ATTACHMENT_HELP } from '../../data/feedbackOptions'
import { closeFeedback, fetchFeedbackDetail, rateFeedback, sendFeedbackReply } from '../../services/feedbackService'
import { showErrorToast, showSuccessToast } from '../../utils/appToast'
import { formatDateTime } from '../../utils/datePreferences'
import { Path } from '../briefcase/BriefcaseParts'
import { initials, joinDots, shortDate, useLoad } from '../clients/clientData'
import { EmptyState } from '../clients/ClientParts'
import { categoryOf, HOME, isFinished, NEW, STATUSES, statusOf, takesFiles } from './feedbackData'
import { Attachments, FileRows, PickFiles, PriorityChip, StatusChip } from './FeedbackParts'
import useTicketFiles from './useTicketFiles'

const time = (value) => new Date(value).getTime()

/** The first text, the replies and the solution, oldest first. A file goes under the customer's last message before it. */
function threadOf(ticket) {
  const items = [
    { key: 'first', name: ticket.submitted_by_name || 'You', at: ticket.created_at, text: ticket.description, files: [] },
    ...ticket.activities.filter((item) => item.action === 'reply').map((item) => ({ key: item.id, isStaff: item.actor_is_staff, name: item.actor_name || (item.actor_is_staff ? 'Legal World' : 'You'), at: item.created_at, text: item.notes, files: [] })),
  ].sort((a, b) => time(a.at) - time(b.at))
  ;[...ticket.attachments].reverse().forEach((file) => {
    const own = items.filter((item) => !item.isStaff)
    ;(own.findLast((item) => time(item.at) <= time(file.uploaded_at)) || own[0]).files.push(file)
  })
  if (ticket.resolution_notes) items.push({ key: 'answer', isStaff: true, name: 'Our answer', at: null, text: ticket.resolution_notes, files: [] })
  return items
}

function Reply({ ticket, onSent }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const files = useTicketFiles()
  // A state update is too late for a second click in the same instant; this ref is not.
  const running = useRef(false)
  const allowsFiles = takesFiles(ticket)
  const hasFiles = files.rows.length > 0
  const isEmpty = !text.trim() && !hasFiles
  useEffect(() => {
    if (isEmpty) return undefined
    const warn = (event) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [isEmpty])
  const send = async (event) => {
    event.preventDefault()
    if (running.current || isEmpty) return
    if (files.rows.some((row) => row.status === 'refused')) { setError('Remove the files that cannot be sent.'); return }
    running.current = true
    setBusy(true)
    setError('')
    try {
      if (text.trim()) { await sendFeedbackReply(ticket.id, text.trim()); setText('') }
      const failed = await files.send(ticket.id)
      if (failed) setError('Some files did not upload. Press Send reply to try them again.')
      else files.clear()
      onSent()
    } catch (problem) {
      setError(problem instanceof TypeError ? 'Your reply was not sent. Check your connection and try again.' : problem.message)
    } finally { running.current = false; setBusy(false) }
  }
  return (
    <form className="fb-reply" onSubmit={send}>
      <textarea aria-label="Your reply" maxLength={4000} onChange={(event) => { setText(event.target.value); setError('') }} placeholder="Write a reply…" rows={2} value={text} />
      <FileRows busy={busy} files={files} />
      {error && <p className="is-alert" role="alert">{error}</p>}
      <div>{allowsFiles && <PickFiles disabled={busy} files={files} icon="attach_file" iconOnly>Attach files</PickFiles>}<small>{allowsFiles ? ATTACHMENT_HELP : 'Files cannot be added while we wait for your reply.'}</small>
        <button className="lw-btn is-primary" disabled={busy || isEmpty} type="submit"><Sym className={busy ? 'lw-spin' : ''} name={busy ? 'progress_activity' : 'send'} size={20} />{busy ? 'Sending…' : 'Send reply'}</button></div>
    </form>
  )
}

function Rating({ ticket, onRated }) {
  const [stars, setStars] = useState(0)
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  if (ticket.customer_rating) {
    return <div className="fb-rating"><b>You rated our support</b><span aria-label={`${ticket.customer_rating} out of 5`} className="fb-stars" role="img">{[1, 2, 3, 4, 5].map((value) => <Sym className={value <= ticket.customer_rating ? 'is-on' : ''} fill={value <= ticket.customer_rating} key={value} name="star" />)}</span>{ticket.customer_rating_comment && <p>“{ticket.customer_rating_comment}”</p>}</div>
  }
  const send = async (event) => {
    event.preventDefault()
    if (!stars || busy) return
    setBusy(true)
    try { onRated(await rateFeedback(ticket.id, stars, comment.trim())); showSuccessToast('Thank you for your rating.') } catch (error) { showErrorToast(error.message); setBusy(false) }
  }
  return (
    <form className="fb-rating" onSubmit={send}>
      <b>How was our support?</b>
      <div aria-label="Rating" className="fb-stars" role="radiogroup">{[1, 2, 3, 4, 5].map((value) => <label className={value <= stars ? 'is-on' : ''} key={value}><input aria-label={`${value} out of 5`} checked={stars === value} name="rating" onChange={() => setStars(value)} type="radio" /><Sym fill={value <= stars} name="star" size={28} /></label>)}</div>
      {stars > 0 && <><textarea aria-label="Comment, optional" maxLength={2000} onChange={(event) => setComment(event.target.value)} placeholder="Anything you want to add? (optional)" rows={2} value={comment} /><button className="lw-btn is-tonal" disabled={busy} type="submit">{busy ? 'Sending…' : 'Send rating'}</button></>}
    </form>
  )
}

function TicketDetails({ id }) {
  const load = useLoad(() => fetchFeedbackDetail(id))
  const [changed, setChanged] = useState(null)
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const latest = useRef(0)
  const refresh = () => {
    const turn = ++latest.current
    return fetchFeedbackDetail(id).then((data) => { if (turn === latest.current) setChanged(data) }).catch(() => {})
  }
  const show = (data) => { latest.current += 1; setChanged(data) }
  const isLoaded = Boolean(load.data)
  // New replies appear without a reload while the page is in view.
  useEffect(() => {
    if (!isLoaded) return undefined
    const timer = setInterval(() => {
      if (document.hidden) return
      const turn = ++latest.current
      fetchFeedbackDetail(id).then((data) => { if (turn === latest.current) setChanged(data) }).catch(() => {})
    }, 15000)
    return () => clearInterval(timer)
  }, [id, isLoaded])

  const ticket = changed || load.data
  if (!ticket) {
    return (
      <section aria-label="Ticket" className="lw-dash cl-page bf-page fb-page">
        <Path steps={[['My Feedback', HOME]]}>Ticket</Path>
        <section className="lw-card">{load.error
          ? <EmptyState action={<div className="cl-actions"><button className="lw-btn is-tonal" onClick={load.reload} type="button"><Sym name="refresh" size={20} />Try again</button><Link className="lw-btn is-outline" to={HOME}>My Feedback</Link></div>} icon="cloud_off" title="We couldn’t load this ticket">It may not exist any more, or the connection was lost.</EmptyState>
          : <div aria-label="Loading ticket" className="lw-skeleton-rows" role="status">{[1, 2, 3].map((row) => <div key={row}><i /><span><b /><b /></span></div>)}</div>}</section>
      </section>
    )
  }

  const status = statusOf(ticket)
  const finished = isFinished(ticket)
  const isWaiting = ticket.status === 'Waiting for Customer'
  const history = [...ticket.activities].sort((a, b) => time(a.created_at) - time(b.created_at))
  const finishedAt = finished && history.findLast((item) => ['status_changed', 'closed_by_customer'].includes(item.action))?.created_at
  const thread = threadOf(ticket)
  const answered = isWaiting && !thread.at(-1).isStaff && thread.length > 1
  const followUp = <Link className="lw-btn is-outline" state={{ subject: `Follow-up to ${ticket.ticket_number}`, category: categoryOf(ticket), module: ticket.module, screen: ticket.screen }} to={NEW}><Sym name="undo" size={20} />Send a follow-up</Link>
  const close = async () => {
    if (busy) return
    setBusy(true)
    try { show(await closeFeedback(id)); setAsking(false); showSuccessToast(`Ticket ${ticket.ticket_number} is closed.`) } catch (error) { showErrorToast(error.message) } finally { setBusy(false) }
  }
  const facts = [
    ['Status', <StatusChip key="status" status={status} />], ['Ticket', ticket.ticket_number], ['Category', categoryOf(ticket)], ['Module', ticket.module || '—'], ['Screen', ticket.screen || '—'], ['Priority', <PriorityChip key="priority" priority={ticket.priority} />],
    ['Blocking', ticket.blocking_work ? 'Yes, blocking my work' : 'No'], ['Opened', shortDate(ticket.created_at)], finishedAt ? [status === 'Not planned' ? 'Decided' : status, shortDate(finishedAt)] : ['Last update', shortDate(ticket.updated_at)],
  ]
  return (
    <section aria-label={ticket.subject} className="lw-dash cl-page bf-page fb-page">
      <header className="cl-head"><div><Path steps={[['My Feedback', HOME]]}>{ticket.ticket_number}</Path><h1>{ticket.subject}</h1><p>{joinDots(categoryOf(ticket), ticket.module, `Opened ${shortDate(ticket.created_at)} by you`)}</p></div>
        <div className="cl-actions">{finished ? followUp : <button className="lw-btn is-outline" onClick={() => setAsking(true)} type="button"><Sym name="check_circle" size={20} />Close ticket</button>}</div></header>
      <div className="fb-columns">
        <section className="lw-card fb-thread">
          <div className="fb-status"><Sym name={STATUSES[status]?.[1] || 'info'} size={20} /><div><b>{finished && finishedAt ? `${status} on ${shortDate(finishedAt)}` : status}</b><small>{ticket.status === 'Resolved' ? 'Did this answer solve your problem?' : answered ? 'We have your reply and will continue from here.' : ticket.customer_status?.explanation}</small></div>
            {ticket.status === 'Resolved' && <button className="lw-btn is-tonal" disabled={busy} onClick={close} type="button"><Sym name="thumb_up" size={20} />Yes, close it</button>}</div>
          <ol>{thread.map((item) => (
            <li className={item.isStaff ? 'is-staff' : undefined} key={item.key}><span aria-hidden="true" className="lw-avatar">{item.isStaff ? 'LW' : initials(item.name)}</span>
              <div><p><b>{item.name}</b> <small>{joinDots(item.isStaff ? 'Legal World Support' : 'You', item.at && formatDateTime(item.at))}</small></p><p>{item.text}</p>{item.files.length > 0 && <Attachments items={item.files} />}</div></li>
          ))}</ol>
          {finished ? <Rating onRated={show} ticket={ticket} /> : <Reply onSent={refresh} ticket={ticket} />}
        </section>
        <aside className="lw-card fb-facts"><h2>Ticket details</h2>
          <dl>{facts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
          {ticket.attachments.length > 0 && <section><h3>Attachments</h3><Attachments items={ticket.attachments} /></section>}
          <details><summary>Activity<Sym name="expand_more" size={20} /></summary><ol>{history.map((item) => <li key={item.id}>{item.summary}<small>{formatDateTime(item.created_at)}</small></li>)}</ol></details>
        </aside>
      </div>
      {asking && <Dialog busy={busy} cancelLabel="Keep open" className="is-small" footer={<button className="lw-btn is-primary" disabled={busy} type="submit">{busy ? 'Closing…' : 'Close ticket'}</button>} onClose={() => setAsking(false)} onSubmit={close} title="Close this ticket?"><p>We will stop working on {ticket.ticket_number}, and you can no longer add replies. A closed ticket cannot be opened again.</p></Dialog>}
    </section>
  )
}

export default TicketDetails
