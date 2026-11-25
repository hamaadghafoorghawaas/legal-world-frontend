import { AlertTriangle, ArrowLeft, CheckCircle2, Loader2, Save, ScanSearch } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Badge } from '../../components/UI'
import {
  fetchConflictCheck,
  fetchConflictChecks,
  fetchConflictDashboard,
  finalizeConflictDecision,
  runConflictCheck,
  updateConflictCheck,
} from '../../services/conflictCheckService'
import ConflictPartyFields from './ConflictPartyFields'
import {
  decisionValue,
  decisionApiValue,
  emptyConflictForm,
  formFromCheck,
  formatConflictDate,
  humanize,
  partyFingerprint,
  partyPayload,
  resultLabel,
  resultTone,
  validateCnic,
} from './conflictCheckUtils'

const decisions = ['Proceed', 'Needs review', 'Decline']

function DecisionFields({ currentResult, decision, notes, onDecision, onNotes, error }) {
  const notesRequired = resultLabel(currentResult) === 'Priority review' && decision === 'Proceed'
  return <section className="conflict-decision-section" aria-label="Decision">
    <div className="conflict-section-heading"><div><h3>Decision</h3>{currentResult && <p>Current result: <Badge tone={resultTone(currentResult)}>{resultLabel(currentResult)}</Badge></p>}</div></div>
    <div aria-label="Conflict check decision" className="conflict-decision-buttons" role="group">
      {decisions.map((value) => <button aria-pressed={decision === value} className={decision === value ? 'is-active' : ''} key={value} onClick={() => onDecision(value)} type="button">{value}</button>)}
    </div>
    <label className="conflict-notes-field"><span>Reason / notes {notesRequired && <b>*</b>}</span><textarea aria-invalid={Boolean(error)} aria-required={notesRequired} onChange={(event) => onNotes(event.target.value)} placeholder="Record the reason for your decision" value={notes} />
      {notesRequired && !error && <small>A written reason is required when choosing Proceed on a Priority review.</small>}
      {error && <small className="conflict-field-error" role="alert">{error}</small>}
    </label>
  </section>
}

function MatchSummary({ match }) {
  return <article className="conflict-match-card">
    <div className="conflict-match-heading"><div><strong>{match.name}</strong><small>{match.source || 'Workspace record'}</small></div><Badge tone={match.severity === 'priority_review' ? 'orange' : 'purple'}>{match.severity === 'priority_review' ? 'Priority' : 'Review'}</Badge></div>
    {match.reason && <p className="conflict-match-reason">{match.reason}</p>}
    <dl className="conflict-match-meta">
      <div><dt>Relationship</dt><dd>{match.relationship || 'Possible party match'}</dd></div>
      <div><dt>Matched on</dt><dd>{humanize(match.matched_field || match.matched_on)} · {humanize(match.strength)}</dd></div>
      <div><dt>Direction</dt><dd>{humanize(match.direction)}</dd></div>
      <div><dt>Source status</dt><dd>{humanize(match.source_status)}</dd></div>
    </dl>
  </article>
}

function Results({ result, decision, notes, setDecision, setNotes, decisionError, saving, running, onSave }) {
  const label = resultLabel(result)
  const matches = result.matches || []
  return <section className="conflict-check-card conflict-results-card" aria-live="polite">
    <div className="conflict-results-heading"><div><span className="conflict-overline">CHECK RESULT</span><h2>{result.client_name || result.client}</h2><p>Checked {formatConflictDate(result.created_at, true)}</p></div><Badge tone={resultTone(result)}>{label}</Badge></div>
    <div className={`conflict-why-box ${label === 'No matches' ? 'is-clear' : ''}`}>
      {label === 'No matches' ? <CheckCircle2 size={20} /> : <AlertTriangle size={20} />}
      <div><strong>Why this was flagged</strong><p>{matches[0]?.reason || 'No matching records were found in this workspace.'}</p></div>
    </div>
    <div className="conflict-results-list-heading"><div><h3>Matches found</h3><p>{matches.length ? `${matches.length} possible ${matches.length === 1 ? 'match' : 'matches'} returned by the check.` : 'No matching client, matter, or related-party records were found.'}</p></div></div>
    {matches.length > 0 && <div className="conflict-match-list">{matches.map((match, index) => <MatchSummary key={`${match.source_type}-${match.source_id}-${index}`} match={match} />)}</div>}
    <DecisionFields currentResult={result} decision={decision} error={decisionError} notes={notes} onDecision={setDecision} onNotes={setNotes} />
    <button className="primary-button conflict-save-decision" disabled={saving || running} onClick={onSave} type="button">{saving ? <Loader2 className="is-spinning" size={17} /> : <Save size={17} />}{saving ? 'Saving decision...' : 'Save Decision'}</button>
  </section>
}

function RunConflictCheck() {
  const { id: routeCheckId } = useParams()
  const [searchParams] = useSearchParams()
  const editId = routeCheckId || searchParams.get('check')
  const isEdit = Boolean(editId)
  const navigate = useNavigate()
  const [form, setForm] = useState(emptyConflictForm)
  const [opposingDraft, setOpposingDraft] = useState('')
  const [baselineFingerprint, setBaselineFingerprint] = useState('')
  const [checkedFingerprint, setCheckedFingerprint] = useState('')
  const [result, setResult] = useState(null)
  const [loadingPage, setLoadingPage] = useState(isEdit)
  const [running, setRunning] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [decisionError, setDecisionError] = useState('')
  const [cnicErrors, setCnicErrors] = useState({})
  const [notes, setNotes] = useState('')
  const [decision, setDecision] = useState('')

  useEffect(() => {
    if (!editId) return undefined
    let active = true
    fetchConflictCheck(editId)
      .then((check) => {
        if (!active) return
        const populated = formFromCheck(check)
        setForm(populated)
        setBaselineFingerprint(partyFingerprint(populated))
        setResult(check)
        setNotes(check.reason_notes || '')
        setDecision(decisionValue(check.decision))
      })
      .catch((requestError) => active && setError(requestError.message || 'Unable to open this conflict check.'))
      .finally(() => active && setLoadingPage(false))
    return () => { active = false }
  }, [editId])

  const partyChanged = useMemo(() => isEdit && baselineFingerprint && partyFingerprint(form, opposingDraft) !== baselineFingerprint, [baselineFingerprint, form, isEdit, opposingDraft])
  const resultStale = !isEdit && result && checkedFingerprint !== partyFingerprint(form, opposingDraft)

  const validateForm = () => {
    const nextErrors = { client: validateCnic(form.clientCnic), opposing: validateCnic(form.opposingCnic) }
    setCnicErrors(nextErrors)
    if (!form.clientName.trim()) {
      setError('Enter a prospective client name before running the check.')
      return false
    }
    if (nextErrors.client || nextErrors.opposing) {
      setError('Correct the CNIC fields before continuing.')
      return false
    }
    setError('')
    return true
  }

  const handleRunCheck = async (event) => {
    event.preventDefault()
    if (!validateForm()) return
    setRunning(true)
    setDecisionError('')
    setError('')
    try {
      const payload = partyPayload(form, opposingDraft)
      const checked = result?.id
        ? await updateConflictCheck(result.id, payload)
        : await runConflictCheck(payload)
      setResult(checked)
      setCheckedFingerprint(JSON.stringify(payload))
      setDecision('')
      setNotes('')
    } catch (requestError) {
      setError(requestError.message || 'Unable to run the conflict check.')
    } finally {
      setRunning(false)
    }
  }

  const refreshRegisterData = () => Promise.allSettled([fetchConflictChecks(), fetchConflictDashboard()])

  const saveNewDecision = async () => {
    if (!decision) { setDecisionError('Select a decision before saving.'); return }
    if (!validateForm()) return
    setSaving(true)
    setDecisionError('')
    setError('')
    try {
      const decisionPayload = { decision: decisionApiValue(decision), reason_notes: notes.trim(), match_reviews: {} }
      const saved = result.id
        ? await finalizeConflictDecision(result.id, decisionPayload)
        : await runConflictCheck({ ...partyPayload(form, opposingDraft), ...decisionPayload })
      if (!saved?.id) throw new Error('The server did not return a saved conflict check id.')
      setResult(saved)
      await refreshRegisterData()
      navigate(`/conflict-check/${saved.id}`, { replace: true })
    } catch (requestError) {
      const message = requestError.data?.reason_notes?.[0] || requestError.message || 'Unable to save the decision.'
      setDecisionError(message)
      setError(message)
    } finally {
      setSaving(false)
    }
  }

  const saveEdit = async (event) => {
    event.preventDefault()
    if (!partyChanged && !decision) { setDecisionError('Select a decision before saving.'); return }
    if (!validateForm()) return
    setSaving(true)
    setDecisionError('')
    setError('')
    try {
      const updated = partyChanged
        ? await updateConflictCheck(editId, {
          ...partyPayload(form, opposingDraft),
          ...(decision ? { decision: decisionApiValue(decision) } : {}),
          reason_notes: notes.trim(),
        })
        : await finalizeConflictDecision(editId, {
          decision: decisionApiValue(decision),
          reason_notes: notes.trim(),
        })
      if (!updated?.id) throw new Error('The server did not return the updated conflict check.')
      setResult(updated)
      await refreshRegisterData()
      navigate(`/conflict-check/${updated.id}`, { replace: true })
    } catch (requestError) {
      const message = requestError.data?.reason_notes?.[0] || requestError.message || 'Unable to save this conflict check.'
      setDecisionError(message)
      setError(message)
    } finally {
      setSaving(false)
    }
  }

  if (loadingPage) return <section className="conflict-check-workspace"><p className="cases-table-placeholder"><Loader2 className="is-spinning" size={18} /> Loading conflict check...</p></section>
  if (isEdit && !result) return <section className="conflict-check-workspace"><Link className="add-case-back" to="/conflict-check"><ArrowLeft size={15} />Back to Conflict Check</Link><p className="cases-table-placeholder" role="alert">{error || 'Unable to load this conflict check.'}</p></section>

  return <section className="add-case-page add-case-page--clean add-case-entry-page conflict-run-page conflict-check-workspace" aria-label={isEdit ? 'Edit conflict check' : 'Run conflict check'}>
    <header className="add-case-header conflict-check-header"><div><Link className="add-case-back" to={isEdit ? `/conflict-check/${editId}` : '/conflict-check'}><ArrowLeft size={15} />{isEdit ? `Back to check ${result?.check_id || ''}` : 'Back to Conflict Check'}</Link><span className="conflict-overline">{isEdit ? `${result?.check_id || ''} · EDIT CONFLICT CHECK` : 'CONFLICT CHECK'}</span><h1>{isEdit ? 'Edit conflict check' : 'Run conflict check'}</h1><p>{isEdit ? 'Change the parties or the decision. Changing party details runs the check again.' : 'Screen a prospective matter before accepting instructions.'}</p></div></header>

    <form className="conflict-check-card" onSubmit={isEdit ? saveEdit : handleRunCheck}>
      <h2>Who should we check?</h2><p className="conflict-card-intro">Enter the prospective client's name. The person does not need to be a saved client.</p>
      <ConflictPartyFields cnicErrors={cnicErrors} form={form} opposingDraft={opposingDraft} setForm={setForm} setOpposingDraft={setOpposingDraft} />
      {isEdit && partyChanged && <div className="conflict-rerun-notice"><AlertTriangle size={19} /><div><strong>Check will run again</strong><p>Saving changed party details runs the check again. Match reviews are reset, and the previous result stays in History.</p></div></div>}
      {isEdit ? <>
        <DecisionFields currentResult={result} decision={decision} error={decisionError} notes={notes} onDecision={(value) => { setDecision(value); setDecisionError('') }} onNotes={(value) => { setNotes(value); setDecisionError('') }} />
        <div className="conflict-edit-actions"><Link className="secondary-button" to={`/conflict-check/${editId}`}>Cancel</Link><button className="primary-button" disabled={saving} type="submit">{saving ? <Loader2 className="is-spinning" size={17} /> : <Save size={17} />}{saving ? (partyChanged ? 'Saving and re-running...' : 'Saving...') : partyChanged ? 'Save and re-run check' : 'Save decision'}</button></div>
      </> : <button className="primary-button conflict-run-button" disabled={running || saving} type="submit">{running ? <Loader2 className="is-spinning" size={17} /> : <ScanSearch size={17} />}{running ? 'Running check...' : result && !resultStale ? 'Run check again' : 'Run conflict check'}</button>}
    </form>

    {!isEdit && resultStale && <div className="conflict-rerun-notice"><AlertTriangle size={19} /><div><strong>Run the check again</strong><p>Party details changed after this result was produced. Run the check again before saving a decision.</p></div></div>}
    {!isEdit && result && !resultStale && <Results decision={decision} decisionError={decisionError} notes={notes} onSave={saveNewDecision} result={result} running={running} saving={saving} setDecision={(value) => { setDecision(value); setDecisionError('') }} setNotes={(value) => { setNotes(value); setDecisionError('') }} />}
    {error && <p className="action-toast" role="alert">{error}</p>}
  </section>
}

export default RunConflictCheck
