import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import Dialog from '../../components/Dialog'
import Sym from '../../components/Sym'
import { showSuccessToast } from '../../utils/appToast'
import { feedbackDraft } from '../../utils/caseDraftStorage'
import { formatPakistanTime } from '../../utils/pakistanTime'
import { Path } from '../briefcase/BriefcaseParts'
import { HOME, REPLY_TIME } from './feedbackData'
import { FeedbackFields } from './FeedbackParts'
import useFeedbackForm from './useFeedbackForm'

const TIPS = [
  ['screenshot_monitor', 'Add a screenshot of the screen where it happened.'], ['format_list_numbered', 'List the steps you took, one per line.'],
  ['lock', 'Remove client names or CNIC numbers from screenshots.'], ['schedule', 'Track replies in My Feedback. We also notify you in the app.'],
]

function NewFeedback() {
  const navigate = useNavigate()
  const { state } = useLocation()
  // A follow-up brings its own subject, so it neither opens nor replaces the saved draft.
  const isFollowUp = Boolean(state?.subject)
  const [draft, setDraft] = useState(() => (isFollowUp ? null : feedbackDraft.load()))
  const [savedAt, setSavedAt] = useState(draft?.savedAt || null)
  const [target, setTarget] = useState(null)
  const done = useRef(false)
  const root = useRef(null)
  const finish = (ticket) => {
    done.current = true
    if (!isFollowUp) feedbackDraft.clear()
    showSuccessToast(`Thanks! Ticket ${ticket.ticket_number} was created. ${REPLY_TIME}`)
    navigate(HOME, { replace: true, state: { sent: ticket.id } })
  }
  const form = useFeedbackForm(draft?.values || (state && { subject: state.subject || '', category: state.category || '', module: state.module || '', screen: state.screen || '' }), finish, root)
  const { values, files, isDirty, busy, ticket } = form
  const hasFiles = files.rows.length > 0 && !ticket

  useEffect(() => {
    if (isFollowUp || !isDirty) return undefined
    const timer = setTimeout(() => {
      if (done.current) return
      try { setSavedAt(feedbackDraft.save(values).savedAt) } catch { /* Without a draft the form still works. */ }
    }, 800)
    return () => clearTimeout(timer)
  }, [isFollowUp, isDirty, values])

  // The text is kept as a draft; files, and the text of a follow-up, are not. So leaving asks first.
  const asks = !busy && (hasFiles || (isFollowUp && isDirty))
  useEffect(() => {
    if (!asks && !busy) return undefined
    const warn = (event) => { if (!done.current) event.preventDefault() }
    const onClick = (event) => {
      if (!asks || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = event.target.closest?.('a[href]')
      if (!link || link.target === '_blank') return
      const url = new URL(link.href, window.location.href)
      if (url.origin !== window.location.origin) return
      event.preventDefault()
      event.stopPropagation()
      setTarget(`${url.pathname}${url.search}${url.hash}`)
    }
    window.addEventListener('beforeunload', warn)
    document.addEventListener('click', onClick, true)
    return () => { window.removeEventListener('beforeunload', warn); document.removeEventListener('click', onClick, true) }
  }, [asks, busy])

  const hasText = isDirty || Boolean(draft)
  const discard = () => { done.current = true; if (!isFollowUp) feedbackDraft.clear(); navigate(target) }
  const keep = () => {
    done.current = true
    if (!isFollowUp) { try { feedbackDraft.save(values) } catch { /* Nothing more to do. */ } }
    navigate(target)
  }
  const status = ticket ? ['check_circle', `Ticket ${ticket.ticket_number} created`] : isFollowUp ? ['info', 'Not saved as a draft'] : savedAt && hasText ? ['check_circle', `Draft saved at ${formatPakistanTime(savedAt)}`] : ['cloud', 'Your draft saves as you type']
  return (
    <section aria-label="New feedback" className="lw-dash cl-page bf-page fb-page">
      <header className="cl-head"><div><Path steps={[['My Feedback', HOME]]}>New feedback</Path><h1>New feedback</h1><p>Tell us what went wrong or what would make your work easier. {REPLY_TIME}</p></div></header>
      <div className="fb-columns">
        <form className="lw-card fb-form" noValidate onSubmit={(event) => { event.preventDefault(); form.submit() }} ref={root}>
          {draft && <div className="cl-banner"><Sym name="edit_note" size={20} /><p>We opened your saved draft.</p><button className="lw-link" onClick={() => { feedbackDraft.clear(); setDraft(null); setSavedAt(null); form.reset() }} type="button">Start again</button></div>}
          {form.problem && <div className="cl-banner is-error" role="alert"><Sym name="error" size={20} /><p>{form.problem}</p></div>}
          <FeedbackFields form={form} />
          <footer><span role="status"><Sym name={status[0]} size={18} />{status[1]}</span>
            {ticket ? <button className="lw-btn is-text" disabled={busy} onClick={() => finish(ticket)} type="button">Continue without files</button> : <button className="lw-btn is-text" disabled={busy} onClick={() => (hasText || hasFiles ? setTarget(HOME) : navigate(HOME))} type="button">Cancel</button>}
            <button className="lw-btn is-primary" disabled={busy} type="submit"><Sym className={busy ? 'lw-spin' : ''} name={busy ? 'progress_activity' : 'send'} size={20} />{busy ? 'Sending…' : ticket ? 'Try the files again' : 'Send feedback'}</button></footer>
        </form>
        <aside className="lw-card fb-tips"><h2>Get a faster fix</h2><ul>{TIPS.map(([icon, text]) => <li key={icon}><Sym name={icon} size={20} />{text}</li>)}</ul></aside>
      </div>
      {target && <Dialog cancelLabel="Keep editing" className="is-small" footer={<><button className="lw-btn is-outline" onClick={discard} type="button">Discard</button>{!isFollowUp && <button className="lw-btn is-primary" type="submit">Keep draft</button>}</>} onClose={() => setTarget(null)} onSubmit={isFollowUp ? () => setTarget(null) : keep} title="Leave this feedback?">
        <p>{isFollowUp ? 'What you wrote will not be sent.' : `It was not sent. You can keep the text as a draft in this browser${hasFiles ? ', but the files must be added again' : ''}.`}</p>
      </Dialog>}
    </section>
  )
}

export default NewFeedback
