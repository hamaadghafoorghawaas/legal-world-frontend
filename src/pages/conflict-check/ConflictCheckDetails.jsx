import { AlertTriangle, ArrowLeft, CheckCircle2, FilePenLine, Loader2, Printer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Badge } from '../../components/UI'
import { isFirmWorkspace } from '../../data/workspaceAccess'
import { fetchConflictCheck, reviewConflictMatch } from '../../services/conflictCheckService'
import {
  decisionLabel,
  formatConflictDate,
  humanize,
  maskCnic,
  matchKey,
  resultLabel,
  resultTone,
  toList,
} from './conflictCheckUtils'

const reviewChoices = ['Same party', 'Different party', 'Unsure']

const reviewTone = (value) => value === 'Same party' ? 'danger' : value === 'Different party' ? 'success' : value === 'Unsure' ? 'warning' : 'neutral'

const historyDescription = (entry) => {
  const details = entry.details || {}
  if (entry.type === 'decision_created') return `Decision saved: ${decisionLabel(details.decision)}`
  if (entry.type === 'decision_updated') return `Decision changed from ${decisionLabel(details.previous_decision)} to ${decisionLabel(details.new_decision)}`
  if (entry.type === 'search_updated') return `Party details changed; result changed from ${resultLabel({ result: details.previous_result })} to ${resultLabel({ result: details.new_result })}`
  if (entry.type === 'match_review_updated') return `Match review changed from ${details.previous || 'Not reviewed'} to ${details.new || 'Not reviewed'}`
  return humanize(entry.type, 'Conflict check updated')
}

function ConflictCheckDetails() {
  const { id } = useParams()
  const firmWorkspace = isFirmWorkspace()
  const [check, setCheck] = useState(null)
  const [error, setError] = useState('')
  const [reviewingKey, setReviewingKey] = useState('')

  useEffect(() => {
    let active = true
    fetchConflictCheck(id)
      .then((data) => active && setCheck(data))
      .catch((requestError) => active && setError(requestError.message || 'Unable to load this conflict check.'))
    return () => { active = false }
  }, [id])

  const saveMatchReview = async (key, value) => {
    setReviewingKey(key)
    setError('')
    try {
      const updated = await reviewConflictMatch(id, key, value)
      setCheck(updated)
    } catch (requestError) {
      setError(requestError.message || 'Unable to save this match review.')
    } finally {
      setReviewingKey('')
    }
  }

  if (error && !check) return <section className="conflict-page conflict-detail-page"><Link className="add-case-back" to="/conflict-check"><ArrowLeft size={15} />Back to Conflict Check</Link><p className="cases-table-placeholder" role="alert">{error}</p></section>
  if (!check) return <section className="conflict-page conflict-detail-page"><p className="cases-table-placeholder"><Loader2 className="is-spinning" size={18} /> Loading conflict check...</p></section>

  const matches = check.matches || []
  const opposingParties = toList(check.opposing_parties).length ? toList(check.opposing_parties) : toList(check.opposing_party)
  const opposingLabel = opposingParties.flatMap((party) => toList(party)).join(', ') || 'No opposing party'
  const relatedParties = toList(check.related_parties).map((party) => typeof party === 'object'
    ? { name: String(party.name || '').trim(), side: party.side === 'opposing' ? 'opposing' : 'client' }
    : { name: String(party || '').trim(), side: 'client' }).filter((party) => party.name)
  const label = resultLabel(check)
  const decision = decisionLabel(check.decision)
  const decisionHistory = [...(check.history || [])].reverse().find((entry) => ['decision_created', 'decision_updated'].includes(entry.type))
  const decisionActor = decisionHistory?.by?.name || check.created_by?.name || 'a workspace user'
  const decisionAt = decisionHistory?.at || check.updated_at

  return <section className="conflict-page conflict-detail-page conflict-report" aria-label="Conflict check details">
    <header className="conflict-detail-header">
      <div>
        <Link className="add-case-back conflict-print-hidden" to="/conflict-check"><ArrowLeft size={15} />Back to Conflict Check</Link>
        <span className="conflict-overline">{check.check_id} · CONFLICT CHECK</span>
        <h1>{check.client_name} <span>vs.</span> {opposingLabel}</h1>
        <div className="conflict-detail-badges"><Badge tone={resultTone(check)}>{label}</Badge><Badge tone="info">{decision}</Badge><Badge>{check.matter_type || 'General'}</Badge><Badge>Run {formatConflictDate(check.created_at)}</Badge></div>
      </div>
      <div className="conflict-detail-actions conflict-print-hidden"><button className="secondary-button" onClick={() => window.print()} type="button"><Printer size={16} />Print report</button><Link className="primary-button" to={`/conflict-check/${check.id}/edit`}><FilePenLine size={16} />Edit check</Link></div>
    </header>

    <div className="conflict-detail-layout">
      <main className="conflict-detail-main">
        <div className={`conflict-why-box ${label === 'No matches' ? 'is-clear' : ''}`}>
          {label === 'No matches' ? <CheckCircle2 size={20} /> : <AlertTriangle size={20} />}
          <div><strong>Why this was flagged</strong><p>{matches[0]?.reason || 'No matching records were found in this workspace.'}</p></div>
        </div>

        <section className="conflict-detail-card">
          <div className="conflict-detail-card-heading"><div><h2>Matches found</h2><p>{matches.length ? `${matches.length} ${matches.length === 1 ? 'match' : 'matches'}. Mark each one so the decision has a clear basis.` : 'No matches were returned by the check.'}</p></div></div>
          {matches.length === 0 && <p className="conflict-detail-clear"><CheckCircle2 size={18} />No matching workspace records found.</p>}
          <div className="conflict-detail-match-list">
            {matches.map((match, index) => {
              const key = matchKey(match, index)
              const review = check.match_reviews?.[key] || 'Not reviewed'
              return <article className="conflict-detail-match" key={key}>
                <div className="conflict-match-heading"><div><strong>{match.name}</strong><small>{match.source || 'Workspace record'}</small></div><Badge tone={match.severity === 'priority_review' ? 'orange' : 'purple'}>{match.severity === 'priority_review' ? 'Priority' : 'Review'}</Badge></div>
                {match.reason && <p className="conflict-match-reason">{match.reason}</p>}
                <dl className="conflict-match-meta">
                  <div><dt>Relationship</dt><dd>{match.relationship || 'Possible party match'}</dd></div>
                  <div><dt>Matched on</dt><dd>{humanize(match.matched_field || match.matched_on)} · {humanize(match.strength)}</dd></div>
                  <div><dt>Direction</dt><dd>{humanize(match.direction)}</dd></div>
                  <div><dt>Source status</dt><dd>{humanize(match.source_status)}</dd></div>
                </dl>
                <div className="conflict-match-review conflict-print-hidden"><span>Is this the same party?</span><div>{reviewChoices.map((choice) => <button aria-pressed={review === choice} className={review === choice ? 'is-active' : ''} disabled={reviewingKey === key} key={choice} onClick={() => saveMatchReview(key, choice)} type="button">{reviewingKey === key && review === choice ? <Loader2 className="is-spinning" size={14} /> : null}{choice}</button>)}</div></div>
                <div className="conflict-print-review"><span>Match review</span><Badge tone={reviewTone(review)}>{review}</Badge></div>
              </article>
            })}
          </div>
        </section>
      </main>

      <aside className="conflict-detail-aside">
        <section className="conflict-detail-card conflict-decision-card">
          <div className="conflict-detail-card-heading"><div><h2>Decision</h2><p>Saved by {decisionActor} on {formatConflictDate(decisionAt, true)}.</p></div></div>
          <dl className="conflict-detail-pairs"><div><dt>Decision</dt><dd><Badge tone="info">{decision}</Badge></dd></div><div><dt>Reason / notes</dt><dd>{check.reason_notes || 'No decision notes were recorded.'}</dd></div>{firmWorkspace && <div><dt>Reviewer</dt><dd>{check.reviewer?.name || 'Not assigned'}</dd></div>}</dl>
          <Link className="secondary-button conflict-print-hidden" to={`/conflict-check/${check.id}/edit`}>Change decision</Link>
        </section>

        <section className="conflict-detail-card">
          <div className="conflict-detail-card-heading"><div><h2>Parties checked</h2><p>As entered when the check was run.</p></div></div>
          <dl className="conflict-detail-pairs">
            <div><dt>Prospective client</dt><dd>{check.client_name}</dd></div>
            <div><dt>Opposing parties</dt><dd>{opposingLabel}</dd></div>
            <div><dt>Related parties</dt><dd>{relatedParties.length ? relatedParties.map((party) => `${party.name} (${party.side === 'opposing' ? 'Opposing side' : 'Client side'})`).join(', ') : 'None'}</dd></div>
            <div><dt>CNIC (client / opposing)</dt><dd>{maskCnic(check.client_cnic)} / {maskCnic(check.opposing_cnic)}</dd></div>
            <div><dt>Matter type</dt><dd>{check.matter_type || 'General'}</dd></div>
            {check.company_identifier?.value && <div><dt>{check.company_identifier.type}</dt><dd>{check.company_identifier.value}</dd></div>}
          </dl>
        </section>

        <section className="conflict-detail-card">
          <div className="conflict-detail-card-heading"><div><h2>History</h2><p>Every change is kept.</p></div></div>
          {check.history?.length ? <ol className="conflict-history-list">{[...check.history].reverse().map((entry, index) => <li key={`${entry.at}-${index}`}><time>{formatConflictDate(entry.at, true)}</time><strong>{historyDescription(entry)}</strong><small>{entry.by?.name || 'Workspace user'}</small></li>)}</ol> : <p className="conflict-empty-copy">No changes have been recorded yet.</p>}
        </section>
      </aside>
    </div>
    {error && <p className="action-toast conflict-print-hidden" role="alert">{error}</p>}
  </section>
}

export default ConflictCheckDetails
