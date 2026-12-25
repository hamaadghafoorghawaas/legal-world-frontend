import { useEffect, useState } from 'react'
import { fetchClientActivity } from '../../services/clientService'
import { formatDateTime } from '../../utils/datePreferences'

const dateFormat = { format: (value) => formatDateTime(value) }

export default function ClientActivity({ clientId }) {
  const [page, setPage] = useState(1)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    fetchClientActivity(clientId, page)
      .then((data) => { if (active) setResult(data) })
      .catch((err) => { if (active) setError(err.message) })
    return () => { active = false }
  }, [clientId, page, attempt])

  function loadPage(nextPage) {
    setResult(null)
    setError('')
    setPage(nextPage)
    setAttempt((previous) => previous + 1)
  }

  return (
    <section className="client-identity local-action-flow" aria-labelledby="client-activity-heading">
      <div className="company-overview-heading">
        <div>
          <h2 id="client-activity-heading">Client Activity History</h2>
          <p>Changes to this client’s profile, identity verification, contacts, and documents.</p>
        </div>
      </div>
      {error ? <>
        <p className="company-form-error" role="alert">{error}</p>
        <button className="secondary-button" type="button" onClick={() => loadPage(page)}>Retry</button>
      </> : !result ? <p role="status">Loading activity…</p>
        : result.results.length ? <>
          <div className="company-document-list">
            {result.results.map((event) => (
              <article key={event.id}>
                <div>
                  <strong>{event.title}</strong>
                  <p>By {event.actor_name || 'user not recorded'} · <time dateTime={event.created_at}>{dateFormat.format(new Date(event.created_at))}</time></p>
                </div>
                <div className="client-detail-badges"><span>Activity</span></div>
              </article>
            ))}
          </div>
          {(result.previous || result.next) && <div className="company-modal-actions">
            <button className="secondary-button" disabled={!result.previous} type="button" onClick={() => loadPage(page - 1)}>Previous</button>
            <button className="secondary-button" disabled={!result.next} type="button" onClick={() => loadPage(page + 1)}>Next</button>
          </div>}
        </> : <p className="company-empty">No activity recorded yet.</p>}
    </section>
  )
}
