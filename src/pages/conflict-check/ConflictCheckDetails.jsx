import { AlertTriangle, CheckCircle2, FileSearch, Loader2, ShieldAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import { Badge } from '../../components/UI'
import { fetchConflictCheck } from '../../services/conflictCheckService'

const toneForRisk = (risk) => risk === 'Clear' ? 'success' : risk === 'High Risk' ? 'danger' : 'warning'
const keyForMatch = (match, index) => `${match.source_type}-${match.source_id}-${index}`

function ConflictCheckDetails() {
  const { id } = useParams()
  const [check, setCheck] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    fetchConflictCheck(id).then((data) => active && setCheck(data)).catch((requestError) => active && setError(requestError.message || 'Unable to load this conflict check.'))
    return () => { active = false }
  }, [id])

  if (error) return <section className="conflict-page conflict-detail-page"><PageHeader backLabel="Back to Conflict Check" backTo="/conflict-check" eyebrow="Conflict Check" title="Conflict check unavailable" /><p className="cases-table-placeholder" role="alert">{error}</p></section>
  if (!check) return <section className="conflict-page conflict-detail-page"><p className="cases-table-placeholder"><Loader2 className="is-spinning" size={18} /> Loading conflict check...</p></section>

  const checkedAt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(check.created_at))
  const matches = check.matches || []
  return <section className="conflict-page conflict-detail-page" aria-label="Conflict check details">
    <PageHeader backLabel="Back to Conflict Check" backTo="/conflict-check" eyebrow={check.check_id} title="Conflict Check Details" description={`Checked ${checkedAt}`} action={<Link className="secondary-button" to={`/conflict-check/run?check=${check.id}`}><FileSearch size={16} />Open review</Link>} />
    <section className="conflict-detail-summary">
      <article><span>Prospective client</span><strong>{check.client_name}</strong></article><article><span>Opposing party</span><strong>{check.opposing_party || 'Not provided'}</strong></article><article><span>Matter type</span><strong>{check.matter_type || 'General'}</strong></article><article><span>Risk</span><Badge tone={toneForRisk(check.risk)}>{check.risk}</Badge></article><article><span>Decision</span><strong>{check.decision || 'Review'}</strong></article><article><span>Reviewer</span><strong>{check.reviewer?.name || check.created_by?.name || 'Not assigned'}</strong></article>
    </section>
    <ContentCard title={matches.length ? 'Possible matches' : 'No matches found'} description={matches.length ? 'Records returned by the conflict search.' : 'No matching client, case, or related-party record was returned.'}>
      {matches.length ? <div className="conflict-detail-matches">{matches.map((match, index) => { const review = check.match_reviews?.[keyForMatch(match, index)] || 'Not reviewed'; return <article key={keyForMatch(match, index)}><div><strong>{match.name}</strong><p>{match.relationship} · Matched on {match.matched_on || 'name'} · {match.source}</p></div><Badge tone={review === 'Same party' ? 'danger' : review === 'Different party' ? 'success' : review === 'Unsure' ? 'warning' : 'neutral'}>{review}</Badge></article> })}</div> : <p className="conflict-detail-clear"><CheckCircle2 size={18} /> No matching firm records found.</p>}
    </ContentCard>
    <ContentCard title="Decision record" description="Final review outcome and supporting notes."><div className="conflict-detail-notes"><span>{check.decision === 'Decline' ? <ShieldAlert size={18} /> : <AlertTriangle size={18} />}</span><div><strong>{check.decision || 'Review'}</strong><p>{check.reason_notes || 'No decision notes were recorded.'}</p></div></div></ContentCard>
  </section>
}

export default ConflictCheckDetails
