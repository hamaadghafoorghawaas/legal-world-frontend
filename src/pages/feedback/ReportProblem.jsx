import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import Dialog from '../../components/Dialog'
import Sym from '../../components/Sym'
import { visibleFeedbackModules } from '../../data/feedbackOptions'
import { showErrorToast, showSuccessToast } from '../../utils/appToast'
import { joinDots } from '../clients/clientData'
import { HOME, moduleOfPath, REPLY_TIME, REPORT_EVENT, ticketUrl } from './feedbackData'
import { FeedbackFields } from './FeedbackParts'
import { canCapture, captureScreen } from './screenshot'
import useFeedbackForm from './useFeedbackForm'

function Screenshot({ files, place, busy }) {
  const [shot, setShot] = useState(null)
  const [taking, setTaking] = useState(false)
  useEffect(() => (shot ? () => URL.revokeObjectURL(shot.url) : undefined), [shot])
  const row = shot && files.rows.find((item) => item.file === shot.file)
  const take = async () => {
    setTaking(true)
    try {
      const file = await captureScreen()
      if (file) { files.add([file]); setShot({ file, url: URL.createObjectURL(file) }) }
    } catch { showErrorToast('The screenshot could not be taken. You can attach a picture instead.') } finally { setTaking(false) }
  }
  return (
    <div className="fb-shot">
      {row ? <img alt="Screenshot of this screen" src={shot.url} /> : <span><Sym name="screenshot_monitor" /></span>}
      <div><b>{row ? 'Screenshot attached' : 'Show us this screen'}</b><small>{row ? 'Check that no client details are in it.' : place}</small></div>
      {row ? <button className="lw-btn is-text" disabled={busy} onClick={() => files.remove(row.id)} type="button">Remove</button> : <button className="lw-btn is-outline" disabled={busy || taking} onClick={take} type="button">{taking ? 'Wait…' : 'Take screenshot'}</button>}
    </div>
  )
}

function ReportPanel({ label, onClose }) {
  const { pathname } = useLocation()
  const [asking, setAsking] = useState(false)
  const root = useRef(null)
  const [filled] = useState(() => { const module = moduleOfPath(pathname); return { module: visibleFeedbackModules().includes(module) ? module : 'Other', screen: label } })
  const finish = (ticket) => {
    showSuccessToast(`Thanks! Ticket ${ticket.ticket_number} was created. ${REPLY_TIME}`, { label: 'View', to: ticketUrl(ticket.id) })
    onClose()
  }
  const form = useFeedbackForm({ category: 'Bug', ...filled }, finish, root)
  const close = () => { if (form.ticket) finish(form.ticket); else if (form.isDirty) setAsking(true); else onClose() }
  return (
    <>
      <Dialog busy={form.busy} cancelLabel={form.ticket ? 'Continue without files' : 'Cancel'} className="cs-sheet fb-sheet" footer={<button className="lw-btn is-primary" disabled={form.busy} type="submit"><Sym className={form.busy ? 'lw-spin' : ''} name={form.busy ? 'progress_activity' : 'send'} size={20} />{form.busy ? 'Sending…' : form.ticket ? 'Try the files again' : 'Send report'}</button>} onClose={close} onSubmit={form.submit} title="Report a problem">
        <div className="cs-sheet-body" ref={root}>
          {form.problem && <div className="cl-banner is-error" role="alert"><Sym name="error" size={20} /><p>{form.problem}</p></div>}
          {canCapture() && !form.ticket && <Screenshot busy={form.busy} files={form.files} place={joinDots(filled.module, filled.screen !== filled.module && filled.screen)} />}
          <FeedbackFields autoFilled={filled} form={form} panel />
        </div>
      </Dialog>
      {asking && <Dialog cancelLabel="Keep editing" className="is-small" footer={<button className="lw-btn is-primary" type="submit">Discard</button>} onClose={() => setAsking(false)} onSubmit={onClose} title="Discard this report?"><p>What you wrote will not be sent.</p></Dialog>}
    </>
  )
}

/** The button in the corner of every screen; also opened from the account menu, and with Shift + ?. */
function ReportProblem({ label }) {
  const { pathname, search } = useLocation()
  const [open, setOpen] = useState(false)
  // The feedback form itself needs no second one on top.
  const isForm = pathname === HOME && new URLSearchParams(search).has('new')
  useEffect(() => {
    if (isForm) return undefined
    const onKey = (event) => {
      if (event.key !== '?' || event.ctrlKey || event.metaKey || event.altKey || event.target.closest?.('input, textarea, select, [contenteditable="true"]') || document.querySelector('[aria-modal="true"]')) return
      event.preventDefault()
      setOpen(true)
    }
    const onAsk = () => setOpen(true)
    document.addEventListener('keydown', onKey)
    window.addEventListener(REPORT_EVENT, onAsk)
    return () => {
      document.removeEventListener('keydown', onKey)
      window.removeEventListener(REPORT_EVENT, onAsk)
    }
  }, [isForm])
  if (isForm) return null
  return (
    <div className="lw-dash cl-page bf-page fb-page fb-float">
      <button className="lw-btn is-primary fb-button" onClick={() => setOpen(true)} title="Shift + ?" type="button"><Sym name="bug_report" size={20} />Report a problem</button>
      {open && <ReportPanel label={label} onClose={() => setOpen(false)} />}
    </div>
  )
}

export default ReportProblem
