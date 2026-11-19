import { ArrowLeft, CheckCircle2, ChevronDown, ChevronRight, Loader2, RotateCcw, ScanSearch } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { fetchClients } from '../../services/clientService'
import { createConflictCheck, fetchConflictCheck, finalizeConflictDecision } from '../../services/conflictCheckService'

const emptyForm = { clientId: '', clientName: '', opposingParty: '', matterType: '', relatedPersons: '', clientCnic: '', opposingCnic: '', companyIdentifier: '' }
const displayName = (client) => client.display_name || client.name || client.full_name || ''
const matchKey = (match, index) => `${match.source_type}-${match.source_id}-${index}`
const reviewChoices = ['Not reviewed', 'Same party', 'Different party', 'Unsure']

function RunConflictCheck() {
  const [searchParams] = useSearchParams()
  const linkedCheckId = searchParams.get('check')
  const [form, setForm] = useState(emptyForm)
  const [showDetails, setShowDetails] = useState(false)
  const [result, setResult] = useState(null)
  const [matchReviews, setMatchReviews] = useState({})
  const [clients, setClients] = useState([])
  const [loading, setLoading] = useState(false)
  const [savingDecision, setSavingDecision] = useState(false)
  const [error, setError] = useState('')
  const [notes, setNotes] = useState('')
  const [decision, setDecision] = useState('')

  useEffect(() => { fetchClients({ page_size: 500 }).then((response) => setClients(response.items || [])).catch(() => setClients([])) }, [])
  useEffect(() => {
    if (!linkedCheckId) return undefined
    let active = true
    fetchConflictCheck(linkedCheckId).then((check) => {
      if (!active) return
      setResult(check)
      setForm({ clientId: check.prospective_client_id ? String(check.prospective_client_id) : '', clientName: check.client_name || '', opposingParty: check.opposing_party || '', matterType: check.matter_type || '', relatedPersons: check.related_persons || '', clientCnic: check.client_cnic || '', opposingCnic: check.opposing_cnic || '', companyIdentifier: check.ntn || check.seck_or_registration || '' })
      setNotes(check.reason_notes || ''); setDecision(check.decision || ''); setMatchReviews(check.match_reviews || {})
    }).catch((requestError) => active && setError(requestError.message || 'Unable to open this conflict check.'))
    return () => { active = false }
  }, [linkedCheckId])

  const reviewedCount = useMemo(() => Object.values(matchReviews).filter((value) => value && value !== 'Not reviewed').length, [matchReviews])
  const setValue = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const runCheck = async (event) => {
    event.preventDefault()
    if (!form.clientName.trim()) { setError('Select a prospective client before running the check.'); return }
    setError(''); setLoading(true)
    try {
      const created = await createConflictCheck({ prospective_client_id: form.clientId || null, client_name: form.clientName.trim(), opposing_party: form.opposingParty.trim(), matter_type: form.matterType || 'General', related_persons: form.relatedPersons.trim(), client_cnic: form.clientCnic.trim(), opposing_cnic: form.opposingCnic.trim(), ntn: form.companyIdentifier.trim(), existing_clients: true, opposing_parties: true, closed_matters: true, related_companies: true, restricted_contacts: true, client_portal_records: false })
      setResult(created); setMatchReviews(created.match_reviews || {}); setDecision(''); setNotes('')
    } catch (requestError) { setError(requestError.message || 'Unable to run the conflict check.') } finally { setLoading(false) }
  }
  const saveDecision = async () => {
    if (!result) return
    if (!decision) { setError('Select a decision before saving.'); return }
    setSavingDecision(true); setError('')
    try {
      const updated = await finalizeConflictDecision(result.id, { decision, reason_notes: notes.trim(), match_reviews: matchReviews })
      setResult(updated); setMatchReviews(updated.match_reviews || matchReviews)
    } catch (requestError) { setError(requestError.message || 'Unable to save the decision.') } finally { setSavingDecision(false) }
  }
  const reset = () => { setForm(emptyForm); setShowDetails(false); setResult(null); setMatchReviews({}); setNotes(''); setDecision(''); setError('') }
  const formattedTime = result?.created_at ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium' }).format(new Date(result.created_at)) : ''

  return <section className="add-case-page add-case-page--clean add-case-entry-page conflict-run-page conflict-check-workspace" aria-label="Run conflict check">
    <header className="add-case-header conflict-check-header"><div><Link className="add-case-back" to="/conflict-check"><ArrowLeft size={15} />Back to Conflict Check</Link><h1>Run conflict check</h1><p>Screen a prospective matter before accepting instructions.</p></div></header>
    <form className="conflict-check-card" onSubmit={runCheck}>
      <h2>Who should we check?</h2><p className="conflict-card-intro">Start with names in English or Urdu. Add identifiers only if needed.</p>
      <div className="conflict-form-grid">
        <label><span>Prospective client <b>*</b></span><select onChange={(event) => { const client = clients.find((item) => String(item.id) === event.target.value); setForm((current) => ({ ...current, clientId: event.target.value, clientName: client ? displayName(client) : '' })) }} required value={form.clientId}><option value="">Select prospective client</option>{clients.map((client) => <option key={client.id} value={client.id}>{displayName(client)}</option>)}</select></label>
        <label><span>Opposing party <small>(if known)</small></span><input onChange={(event) => setValue('opposingParty', event.target.value)} placeholder="Person, company or department" value={form.opposingParty} /></label>
      </div>
      <button aria-expanded={showDetails} className="conflict-details-toggle" onClick={() => setShowDetails((current) => !current)} type="button">{showDetails ? <ChevronDown size={18} /> : <ChevronRight size={18} />}Add matter details or identifiers</button>
      {showDetails && <div className="conflict-details-grid">
        <label><span>Matter type</span><select onChange={(event) => setValue('matterType', event.target.value)} value={form.matterType}><option value="">Select type</option><option>Civil</option><option>Criminal</option><option>Family</option><option>Property</option><option>Corporate</option><option>Tax</option><option>Service</option></select></label><label><span>Related parties</span><input onChange={(event) => setValue('relatedPersons', event.target.value)} placeholder="Separate names with commas" value={form.relatedPersons} /></label>
        <label><span>Prospective client CNIC</span><input onChange={(event) => setValue('clientCnic', event.target.value)} placeholder="With or without hyphens" value={form.clientCnic} /></label><label><span>Opposing party CNIC</span><input onChange={(event) => setValue('opposingCnic', event.target.value)} placeholder="With or without hyphens" value={form.opposingCnic} /></label><label><span>Company identifier</span><input onChange={(event) => setValue('companyIdentifier', event.target.value)} placeholder="NTN, STRN or SECP registration" value={form.companyIdentifier} /></label>
      </div>}
      <button className="primary-button conflict-run-button" disabled={loading} type="submit">{loading ? <Loader2 className="is-spinning" size={17} /> : <ScanSearch size={17} />}{loading ? 'Running check...' : 'Run conflict check'}</button>
    </form>
    {result && <section className="conflict-check-card conflict-results-card" aria-live="polite"><h2 className={result.matches?.length === 0 ? 'is-clear' : ''}>{result.matches?.length === 0 ? 'No matches found' : 'Review possible matches'}</h2><p className="conflict-card-intro">{result.matches?.length === 0 ? `${result.client_name} · No match in the sample records searched.` : `${result.client_name} · ${result.opposing_party || 'No opposing party provided'} · Review the matched records before deciding.`}</p><p className="conflict-search-meta">Checked {formattedTime}. Records searched: current and former clients, opposing parties, related companies and restricted contacts.{!result.opposing_party && <><br />Opposing party not checked (name not provided).</>}</p><p className="conflict-search-meta">{result.matches?.length || 0} possible match{result.matches?.length === 1 ? '' : 'es'}{result.matches?.length > 0 && ` · ${reviewedCount} reviewed · ${(result.matches?.length || 0) - reviewedCount} pending`}</p>
      {result.matches?.length === 0 ? <div className="conflict-clear-state"><CheckCircle2 size={19} />No matching firm records found.</div> : result.matches.map((match, index) => { const key = matchKey(match, index); const review = matchReviews[key] || 'Not reviewed'; return <article className="conflict-match-card" key={key}><strong>{match.name}</strong><p>{match.relationship} · Matched on {match.matched_on || 'name'} · {match.source}</p><label><span>Identity review</span><select onChange={(event) => setMatchReviews((current) => ({ ...current, [key]: event.target.value }))} value={review}>{reviewChoices.map((choice) => <option key={choice}>{choice}</option>)}</select></label></article> })}
      <button className="secondary-button conflict-rerun" onClick={runCheck} type="button"><RotateCcw size={16} />Run again</button>{result.id ? <div className="conflict-final-decision"><label><span>Your decision <b>*</b></span><select onChange={(event) => setDecision(event.target.value)} value={decision}><option value="">Select a decision</option><option value="Approved">Proceed</option><option value="Partner Review">Needs review</option><option value="Decline">Decline</option></select></label><label><span>Reason / notes</span><textarea onChange={(event) => setNotes(event.target.value)} placeholder="Record the reason for your decision" value={notes} /></label><button className="primary-button" disabled={savingDecision} onClick={saveDecision} type="button">{savingDecision && <Loader2 className="is-spinning" size={17} />}Save decision</button></div> : <p className="conflict-search-meta">This clear result has not been added to the conflict register.</p>}
    </section>}
    {error && <p className="action-toast" role="alert">{error}</p>}{result && <button className="conflict-new-check" onClick={reset} type="button">Start a new check</button>}
  </section>
}

export default RunConflictCheck
