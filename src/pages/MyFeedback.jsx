import { useEffect, useState } from 'react'
import { Search, Star, X } from 'lucide-react'
import useModalFocus from '../hooks/useModalFocus'
import { closeFeedback, fetchFeedback, fetchFeedbackDetail, rateFeedback, sendFeedbackReply } from '../services/feedbackService'
import './myFeedback.css'
import FeedbackAttachments from '../components/FeedbackAttachments'
import { FEEDBACK_STATUS_FILTERS, visibleFeedbackModules } from '../data/feedbackOptions'
import { formatDateTime } from '../utils/datePreferences'

const CLOSED_STATUSES = ['Resolved', 'Closed', 'Rejected']
// The API sends customer_status; this covers an older API that does not.
const statusOf = (ticket) => ticket?.customer_status?.label || ticket?.status || ''
const statusTone = (label) => ({
  Received: 'is-received',
  'Under review': 'is-review',
  'In progress': 'is-progress',
  'Waiting for your reply': 'is-waiting',
  Resolved: 'is-resolved',
  Closed: 'is-closed',
  'Not planned': 'is-closed',
}[label] || '')

function StatusBadge({ ticket }) {
  const label = statusOf(ticket)
  return <span className={`my-feedback-status ${statusTone(label)}`}>{label}</span>
}

export default function MyFeedback() {
  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState({ search: '', status: '', module: '' })
  const [query, setQuery] = useState(filters)
  // Each response is stored with the request it answers, so a list for older
  // filters is never shown as the answer to newer ones.
  const [response, setResponse] = useState({ key: '', data: null, error: '' })
  const [selected, setSelected] = useState(null)
  const moduleOptions = visibleFeedbackModules()
  const isFiltered = Boolean(query.search || query.status || query.module)

  // Apply filters after a short pause, so typing a search does not send a
  // request per keystroke; going back to page 1 for each new filter.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(filters)
      setPage(1)
    }, 350)
    return () => window.clearTimeout(timer)
  }, [filters])

  const requestKey = JSON.stringify({ page, ...query })
  const isCurrent = response.key === requestKey
  const result = isCurrent ? response.data : null
  const error = isCurrent ? response.error : ''

  useEffect(() => {
    let active = true
    fetchFeedback({ page, ...Object.fromEntries(Object.entries(query).filter(([, value]) => value)) }).then((data) => {
      if (active) setResponse({ key: requestKey, data, error: '' })
    }).catch((err) => {
      if (active) setResponse({ key: requestKey, data: null, error: err.message })
    })
    return () => { active = false }
  }, [page, query, requestKey])

  const updateFilter = (name) => (event) => setFilters((current) => ({ ...current, [name]: event.target.value }))

  return (
    <section className="my-feedback local-action-flow">
      <h2>My Feedback</h2>
      <p>Track the feedback you’ve sent to the Legal World team.</p>
      <div className="my-feedback-filters" role="search">
        <label className="my-feedback-search"><Search aria-hidden="true" size={16} /><span className="sr-only">Search feedback</span><input onChange={updateFilter('search')} placeholder="Search by subject or ticket number" type="search" value={filters.search} /></label>
        <label><span className="sr-only">Status</span><select onChange={updateFilter('status')} value={filters.status}><option value="">All statuses</option>{FEEDBACK_STATUS_FILTERS.map((status) => <option key={status}>{status}</option>)}</select></label>
        <label><span className="sr-only">Module</span><select onChange={updateFilter('module')} value={filters.module}><option value="">All modules</option>{moduleOptions.map((module) => <option key={module}>{module}</option>)}</select></label>
        {isFiltered && <button className="secondary-button" onClick={() => setFilters({ search: '', status: '', module: '' })} type="button">Clear filters</button>}
      </div>
      {error ? <p role="alert">{error}</p> : !result ? <p role="status">Loading feedback…</p>
        : result.results.length ? result.results.map((ticket) => (
          <button className="my-feedback-ticket" key={ticket.id} type="button" onClick={() => setSelected(ticket.id)}>
            <span>
              <strong>{ticket.subject}</strong>
              <small>{[ticket.ticket_number, ticket.category, ticket.module, ticket.priority && `${ticket.priority} priority`].filter(Boolean).join(' · ')}</small>
              <small>Submitted {formatDateTime(ticket.created_at)}{ticket.updated_at && ticket.updated_at !== ticket.created_at ? ` · Updated ${formatDateTime(ticket.updated_at)}` : ''}</small>
            </span>
            <StatusBadge ticket={ticket} />
          </button>
        )) : <p>{isFiltered ? 'No feedback matches these filters.' : 'You haven’t submitted feedback yet.'}</p>}
      {(result?.previous || result?.next) && <div className="my-feedback-toolbar">
        <button className="secondary-button" disabled={!result.previous} type="button" onClick={() => setPage(page - 1)}>Previous</button>
        <button className="secondary-button" disabled={!result.next} type="button" onClick={() => setPage(page + 1)}>Next</button>
      </div>}
      {selected && <FeedbackConversation id={selected} onClose={() => setSelected(null)} />}
    </section>
  )
}

function FeedbackConversation({ id, onClose }) {
  const [ticket, setTicket] = useState(null)
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirmClose, setConfirmClose] = useState(false)
  const [rating, setRating] = useState(0)
  const [ratingComment, setRatingComment] = useState('')
  // Focus moves into the dialog and stays there; Escape closes it (unless a
  // message is sending); focus returns to the ticket that opened it.
  const dialog = useModalFocus({ onClose, canClose: !busy })

  useEffect(() => {
    dialog.current.showModal()
    let active = true
    const loadConversation = () => fetchFeedbackDetail(id).then((data) => {
      if (active) setTicket(data)
    }).catch((err) => {
      if (active) setError(err.message)
    })
    loadConversation()
    const refreshTimer = window.setInterval(loadConversation, 10000)
    return () => { active = false; window.clearInterval(refreshTimer) }
  }, [id])

  async function submit(event) {
    event.preventDefault()
    if (!reply.trim() || busy) return
    setBusy(true)
    setError('')
    try {
      const activity = await sendFeedbackReply(id, reply.trim())
      setTicket((current) => ({ ...current, activities: [...(current?.activities || []), activity] }))
      setReply('')
      // The optimistic update keeps the conversation responsive; this refresh makes
      // the thread authoritative if another participant posted at the same time.
      const refreshedTicket = await fetchFeedbackDetail(id)
      setTicket(refreshedTicket)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  // Close and rate act on the ticket and return it whole, so the dialog shows the result at once.
  async function act(action) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      setTicket(await action())
      setConfirmClose(false)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const activities = ticket?.activities || []
  const replies = activities.filter((activity) => activity.action === 'reply')
  const history = [...activities].sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
  return (
    <dialog aria-describedby="my-feedback-dialog-meta" aria-labelledby="my-feedback-dialog-title" className="my-feedback-dialog" ref={dialog} onCancel={(event) => event.preventDefault()} onClose={onClose}>
      <header className="my-feedback-dialog-header">
        <h2 id="my-feedback-dialog-title">{ticket?.subject || 'Feedback details'}</h2>
        <button aria-label="Close feedback details" className="my-feedback-dialog-close" disabled={busy} onClick={onClose} type="button"><X aria-hidden="true" size={18} /></button>
      </header>
      {ticket ? <>
        <p className="my-feedback-meta" id="my-feedback-dialog-meta">{[ticket.ticket_number, ticket.category, ticket.module, ticket.screen].filter(Boolean).join(' · ')}</p>
        <div className="my-feedback-status-panel">
          <StatusBadge ticket={ticket} />
          {ticket.customer_status?.explanation && <span>{ticket.customer_status.explanation}</span>}
        </div>
        <dl className="my-feedback-facts">
          <div><dt>Submitted</dt><dd>{formatDateTime(ticket.created_at)}</dd></div>
          <div><dt>Last updated</dt><dd>{formatDateTime(ticket.updated_at)}</dd></div>
          <div><dt>Priority</dt><dd>{ticket.priority_display || ticket.priority || '—'}</dd></div>
        </dl>
        <section className="my-feedback-section" aria-label="Your feedback">
          <h3>Your feedback</h3>
          <p>{ticket.description}</p>
        </section>
        {ticket.resolution_notes && (
          <section className="my-feedback-section my-feedback-resolution" aria-label="Resolution">
            <h3>Resolution</h3>
            <p>{ticket.resolution_notes}</p>
          </section>
        )}
        <FeedbackAttachments attachments={ticket.attachments} />
        <section className="feedback-conversation" aria-label="Feedback conversation">
          <div className="feedback-conversation-heading"><h3>Conversation</h3><span>{replies.length} {replies.length === 1 ? 'message' : 'messages'}</span></div>
          {replies.length ? <div className="feedback-message-list">{replies.map((item) => <article className={`feedback-message ${item.actor_is_staff ? 'is-admin' : 'is-client'}`} key={item.id}><header><strong>{item.actor_is_staff ? 'Legal World support' : item.actor_name || 'You'}</strong><time dateTime={item.created_at}>{formatDateTime(item.created_at)}</time></header><p>{item.notes}</p></article>)}</div> : <p className="feedback-empty-conversation">No messages yet. Add details or ask a follow-up below.</p>}
        </section>
        {!CLOSED_STATUSES.includes(ticket.status) && <form onSubmit={submit}>
          <label className="feedback-reply-compose"><span>Add a message</span><textarea maxLength={4000} placeholder="Add more context, answer a question, or share an update…" required rows={4} value={reply} onChange={(event) => setReply(event.target.value)} /><small>{reply.length}/4000</small></label>
          <button className="primary-button" disabled={busy || !reply.trim()} type="submit">{busy ? 'Sending…' : 'Send Message'}</button>
        </form>}
        {ticket.status !== 'Closed' && (
          <section className="my-feedback-section feedback-close-panel" aria-label="Close feedback">
            {confirmClose ? <>
              <p>Close {ticket.ticket_number || 'this feedback'}? Support will stop working on it and you can no longer add messages.</p>
              <div className="feedback-close-actions">
                <button className="secondary-button" disabled={busy} onClick={() => setConfirmClose(false)} type="button">Keep open</button>
                <button className="primary-button" disabled={busy} onClick={() => act(() => closeFeedback(id))} type="button">{busy ? 'Closing…' : 'Close feedback'}</button>
              </div>
            </> : <button className="secondary-button" disabled={busy} onClick={() => setConfirmClose(true)} type="button">I don't need more help: close this feedback</button>}
          </section>
        )}
        {CLOSED_STATUSES.includes(ticket.status) && (
          <section className="my-feedback-section feedback-rating-panel" aria-label="Rate support">
            <h3>Rate the support</h3>
            {ticket.customer_rating ? (
              <p><span className="feedback-rating-stars" aria-label={`${ticket.customer_rating} out of 5`}>{[1, 2, 3, 4, 5].map((value) => <Star aria-hidden="true" className={value <= ticket.customer_rating ? 'is-filled' : ''} key={value} size={18} />)}</span>{ticket.customer_rating_comment ? ` “${ticket.customer_rating_comment}”` : ' Thank you for your rating.'}</p>
            ) : <form onSubmit={(event) => { event.preventDefault(); if (rating) act(() => rateFeedback(id, rating, ratingComment.trim())) }}>
              <div className="feedback-rating-stars" role="radiogroup" aria-label="Rating from 1 to 5">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button aria-checked={rating === value} aria-label={`${value} out of 5`} className={value <= rating ? 'is-filled' : ''} key={value} onClick={() => setRating(value)} role="radio" type="button"><Star aria-hidden="true" size={22} /></button>
                ))}
              </div>
              <label className="feedback-reply-compose"><span>Comment (optional)</span><textarea maxLength={2000} rows={2} value={ratingComment} onChange={(event) => setRatingComment(event.target.value)} /></label>
              <button className="primary-button" disabled={busy || !rating} type="submit">{busy ? 'Sending…' : 'Send rating'}</button>
            </form>}
          </section>
        )}
        {history.length > 0 && (
          <section className="my-feedback-section" aria-label="Activity history">
            <h3>Activity history</h3>
            <ol className="my-feedback-history">
              {history.map((item) => (
                <li key={item.id}>
                  <time dateTime={item.created_at}>{formatDateTime(item.created_at)}</time>
                  <span>{item.summary || item.notes || item.action}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </> : !error && <p role="status">Loading feedback…</p>}
      {error && <p role="alert">{error}</p>}
      <button className="secondary-button" disabled={busy} type="button" onClick={onClose}>Close</button>
    </dialog>
  )
}
