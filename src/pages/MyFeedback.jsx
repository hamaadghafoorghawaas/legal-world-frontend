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
    fetchFeedbackDetail(id).then((data) => {
      if (active) setTicket(data)
    }).catch((err) => {
      if (active) setError(err.message)
    })
    return () => { active = false }
  }, [id])

  async function submit(event) {
    event.preventDefault()
    if (!reply.trim() || busy) return
    setBusy(true)
    setError('')
    try {
      const activity = await sendFeedbackReply(id, reply.trim())
      setTicket((current) => ({ ...current, activities: [...current.activities, activity] }))
      setReply('')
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
        <h3>Conversation</h3>
        {replies.length ? <ul>{replies.map((item) => <li key={item.id}>{item.notes}</li>)}</ul> : <p>No replies yet.</p>}
        {!['Resolved', 'Closed', 'Rejected'].includes(ticket.status) && <form onSubmit={submit}>
          <label>Your reply<textarea maxLength={4000} required rows={3} value={reply} onChange={(event) => setReply(event.target.value)} /></label>
          <button className="primary-button" disabled={busy || !reply.trim()} type="submit">{busy ? 'Sending…' : 'Send Reply'}</button>
        </form>}
      </> : !error && <p role="status">Loading feedback…</p>}
      {error && <p role="alert">{error}</p>}
      <button className="secondary-button" disabled={busy} type="button" onClick={onClose}>Close</button>
    </dialog>
  )
}
