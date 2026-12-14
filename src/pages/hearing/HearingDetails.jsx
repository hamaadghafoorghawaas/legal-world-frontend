import { ArrowLeft } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { deleteHearing, downloadHearingOrder, fetchHearing, updateHearing } from '../../services/hearingService'
import './hearingDetails.css'
import { formatPakistanDateTime, pakistanDateTimeValue } from '../../utils/pakistanTime'
import { formatDate } from '../../utils/datePreferences'

const zone = 'Asia/Karachi'
const dateFormat = { format: (value) => formatDate(value, '--', { timeZone: zone }) }
const timeFormat = new Intl.DateTimeFormat('en-GB', { timeStyle: 'short', timeZone: zone })
const inputDate = new Intl.DateTimeFormat('sv-SE', { timeZone: zone })

export default function HearingDetails() {
  const { id } = useParams()
  const [hearing, setHearing] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    fetchHearing(id).then((record) => {
      if (active) setHearing(record)
    }).catch((err) => {
      if (active) setError(err.message)
    })
    return () => { active = false }
  }, [id])

  if (error) return <p role="alert">{error}</p>
  if (!hearing || String(hearing.id) !== id) return <p role="status">Loading hearing…</p>
  return <HearingRecord hearing={hearing} key={id} onSave={setHearing} />
}

function HearingRecord({ hearing, onSave }) {
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const next = hearing.next_hearing_datetime ? new Date(hearing.next_hearing_datetime) : null
  const date = new Date(hearing.hearing_datetime)
  const rows = [
    ['Court', hearing.court_forum],
    ['Hearing Date', dateFormat.format(date)],
    ['Time', hearing.time_not_fixed ? 'Time not fixed' : timeFormat.format(date)],
    ['Purpose', hearing.purpose],
    ['Reminder', hearing.reminder],
    ['Preparation Notes', hearing.notes],
  ]

  async function run(action, message) {
    setBusy(true)
    setFeedback(null)
    try {
      const result = await action()
      if (message) setFeedback(typeof message === 'function' ? message(result) : { message })
    } catch (err) {
      setFeedback({ message: err.message, error: true })
    } finally {
      setBusy(false)
    }
  }

  function save(event) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    const { court_order: file, next_date: nextDate, next_time: nextTime, ...values } = Object.fromEntries(fields)
    if (nextTime && !nextDate) {
      setFeedback({ error: true, message: 'Choose a next hearing date before entering a time.' })
      return
    }
    values.next_hearing_datetime = nextDate ? pakistanDateTimeValue(nextDate, nextTime) : null
    let payload = values
    if (file.size) {
      payload = new FormData()
      Object.entries(values).forEach(([key, value]) => payload.append(key, value ?? ''))
      payload.append('court_order', file)
    }
    const hadNextHearing = hearing.next_hearing?.id
    run(async () => {
      const updated = await updateHearing(hearing.id, payload)
      onSave(updated)
      form.elements.court_order.value = ''
      return updated
    }, (updated) => {
      const created = updated?.next_hearing
      if (!values.next_hearing_datetime || !created) return { message: 'Outcome saved.' }
      return {
        message: `Outcome saved. This hearing is marked ${updated.status}. Next hearing ${hadNextHearing ? 'moved to' : 'scheduled for'} ${formatPakistanDateTime(created.hearing_datetime)}.`,
        link: `/court-deadlines/${created.id}/details`,
      }
    })
  }

  return (
    <section className="hearing-details local-action-flow">
      <Link className="add-case-back" to="/court-deadlines"><ArrowLeft size={14} />Back to Hearings &amp; Calendar</Link>
      <h1>Hearing Details</h1>
      <p>Review court appearance, preparation and outcome.</p>
      {feedback && (
        <div className="action-toast">
          <span role={feedback.error ? 'alert' : 'status'}>{feedback.message}</span>
          {feedback.link && <Link className="secondary-button" to={feedback.link}>Open next hearing</Link>}
          <button className="secondary-button" type="button" onClick={() => setFeedback(null)}>Dismiss</button>
        </div>
      )}
      <div className="hearing-details-columns">
        <article className="hearing-details-panel">
          <header><div><h2>{hearing.case_title}</h2><p>{hearing.case_number}</p></div>
            <span className="hearing-details-status">{hearing.status}</span></header>
          <dl>{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || '—'}</dd></div>)}</dl>
          <div className="hearing-details-actions">
            <Link className="primary-button" to={`/court-deadlines/${hearing.id}`}>Edit Hearing</Link>
            <button className="secondary-button" disabled={busy || hearing.status === 'Completed'} type="button" onClick={() =>
              run(async () => onSave(await updateHearing(hearing.id, { status: 'Completed' })), 'Hearing marked completed.')
            }>Mark Completed</button>
            <button className="secondary-button" disabled={busy} type="button" onClick={() => {
              if (window.confirm('Delete this hearing?')) run(async () => {
                await deleteHearing(hearing.id)
                navigate('/court-deadlines')
              })
            }}>Delete</button>
          </div>
        </article>
        <form className="hearing-details-panel" onSubmit={save}>
          <h2>Hearing Follow-up</h2>
          <fieldset disabled={busy}>
            <label>Bench<input name="bench" maxLength={120} defaultValue={hearing.bench} /></label>
            <label>Judge<input name="judge_bench_officer" maxLength={220} defaultValue={hearing.judge_bench_officer} /></label>
            <label>Cause List Number<input name="cause_list_no" maxLength={120} defaultValue={hearing.cause_list_no} /></label>
            <h3>Record Outcome &amp; Schedule Next Hearing</h3>
            <label>Order / Outcome<textarea name="outcome" rows={3} defaultValue={hearing.outcome} /></label>
            <label>Attach Court Order (PDF, up to 1 MB)<input name="court_order" type="file" accept=".pdf,application/pdf" /></label>
            {hearing.has_court_order && <button className="secondary-button" type="button" onClick={() => run(async () => {
              const url = URL.createObjectURL(await downloadHearingOrder(hearing.id))
              const link = document.createElement('a')
              link.href = url
              link.download = 'court-order.pdf'
              link.click()
              window.setTimeout(() => URL.revokeObjectURL(url), 1000)
            })}>Download Court Order</button>}
            {hearing.next_hearing && <p className="hearing-next-link">Next hearing: <Link to={`/court-deadlines/${hearing.next_hearing.id}/details`}>{formatPakistanDateTime(hearing.next_hearing.hearing_datetime)}</Link> ({hearing.next_hearing.status})</p>}
            {hearing.previous_hearing_id && <p className="hearing-next-link">Adjourned from <Link to={`/court-deadlines/${hearing.previous_hearing_id}/details`}>the previous hearing</Link>.</p>}
            <label>Next Hearing Date<input name="next_date" type="date" defaultValue={next ? inputDate.format(next) : ''} /></label>
            <label>Next Hearing Time (optional)<input name="next_time" type="time" defaultValue={next ? timeFormat.format(next) : ''} /></label>
            <button className="primary-button" type="submit">{busy ? 'Working…' : 'Save Outcome'}</button>
          </fieldset>
        </form>
      </div>
    </section>
  )
}
