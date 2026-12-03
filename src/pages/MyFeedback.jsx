import { useEffect, useRef, useState } from 'react'
import { fetchFeedback, fetchFeedbackDetail, sendFeedbackReply } from '../services/feedbackService'
import './myFeedback.css'

const statusLabel = (status) => ({ 'Under Review': 'In Review', 'Waiting for Customer': 'Needs Your Reply' }[status] || status)

export default function MyFeedback() {
  const [page, setPage] = useState(1)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(null)

  useEffect(() => {
    let active = true
    fetchFeedback({ page }).then((data) => {
      if (active) setResult(data)
    }).catch((err) => {
      if (active) setError(err.message)
    })
    return () => { active = false }
  }, [page])

  function turnPage(nextPage) {
    setResult(null)
    setError('')
    setPage(nextPage)
  }

  return (
    <section className="my-feedback local-action-flow">
      <h2>My Feedback</h2>
      <p>Track the feedback you’ve sent to the Legal World team.</p>
      {error ? <p role="alert">{error}</p> : !result ? <p role="status">Loading feedback…</p>
        : result.results.length ? result.results.map((ticket) => (
          <button className="my-feedback-ticket" key={ticket.id} type="button" onClick={() => setSelected(ticket.id)}>
            <span><strong>{ticket.subject}</strong><small>{[ticket.ticket_number, ticket.category, ticket.module].filter(Boolean).join(' · ')}</small>
              {ticket.resolution_notes && <small>{ticket.resolution_notes}</small>}
            </span>
            <span>{statusLabel(ticket.status)}</span>
          </button>
        )) : <p>You haven’t submitted feedback yet.</p>}
      {(result?.previous || result?.next) && <div className="my-feedback-toolbar">
        <button className="secondary-button" disabled={!result.previous} type="button" onClick={() => turnPage(page - 1)}>Previous</button>
        <button className="secondary-button" disabled={!result.next} type="button" onClick={() => turnPage(page + 1)}>Next</button>
      </div>}
      {selected && <FeedbackConversation id={selected} onClose={() => setSelected(null)} />}
    </section>
  )
}

function FeedbackConversation({ id, onClose }) {
  const dialog = useRef(null)
  const [ticket, setTicket] = useState(null)
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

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

  const replies = ticket?.activities.filter((activity) => activity.action === 'reply') || []
  return (
    <dialog aria-label={ticket?.subject || 'Feedback details'} className="my-feedback-dialog" ref={dialog} onCancel={(event) => { event.preventDefault(); if (!busy) onClose() }}>
      {ticket ? <>
        <h2>{ticket.subject}</h2>
        <p>{[ticket.ticket_number, statusLabel(ticket.status), ticket.category].filter(Boolean).join(' · ')}</p>
        {(ticket.module || ticket.screen) && <p>{[ticket.module, ticket.screen].filter(Boolean).join(' · ')}</p>}
        <p>{ticket.description}</p>
        {ticket.resolution_notes && <p>{ticket.resolution_notes}</p>}
        <section className="feedback-conversation" aria-label="Feedback conversation">
          <div className="feedback-conversation-heading"><h3>Conversation</h3><span>{replies.length} {replies.length === 1 ? 'message' : 'messages'}</span></div>
          {replies.length ? <div className="feedback-message-list">{replies.map((item) => <article className={`feedback-message ${item.actor_is_staff ? 'is-admin' : 'is-client'}`} key={item.id}><header><strong>{item.actor_is_staff ? 'Legal World support' : item.actor_name || 'You'}</strong><time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' })}</time></header><p>{item.notes}</p></article>)}</div> : <p className="feedback-empty-conversation">No messages yet. Add details or ask a follow-up below.</p>}
        </section>
        {!['Resolved', 'Closed', 'Rejected'].includes(ticket.status) && <form onSubmit={submit}>
          <label className="feedback-reply-compose"><span>Add a message</span><textarea maxLength={4000} placeholder="Add more context, answer a question, or share an update…" required rows={4} value={reply} onChange={(event) => setReply(event.target.value)} /><small>{reply.length}/4000</small></label>
          <button className="primary-button" disabled={busy || !reply.trim()} type="submit">{busy ? 'Sending…' : 'Send Message'}</button>
        </form>}
      </> : !error && <p role="status">Loading feedback…</p>}
      {error && <p role="alert">{error}</p>}
      <button className="secondary-button" disabled={busy} type="button" onClick={onClose}>Close</button>
    </dialog>
  )
}
