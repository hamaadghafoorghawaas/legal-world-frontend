import { AlertTriangle, ArrowLeft, CheckCircle2, ChevronDown, CircleHelp, Loader2, Bug, Lightbulb, Paperclip, Send, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import WatchGuide from '../components/WatchGuide'
import { ATTACHMENT_EXTENSIONS, ATTACHMENT_HELP, FEEDBACK_CATEGORIES, attachmentError, visibleFeedbackModules } from '../data/feedbackOptions'
import { submitFeedback, uploadFeedbackAttachment } from '../services/feedbackService'
import { showSuccessToast } from '../utils/appToast'
import MyFeedback from './MyFeedback'

const sections = [
  ['feedback-submit', 'Submit Feedback', Send, 'In progress'],
  // ['feedback-help', 'What to Send', Lightbulb, 'Reference'],
]

const initialFeedbackValues = { subject: '', category: '', details: '', expected_result: '', module: '', screen: '', blocking_work: false }
const feedbackDetailsLabels = {
  Bug: 'What happened?',
  'Feature request': 'What would you like to do more easily?',
  'Workflow improvement': 'Which step slows you down?',
  'Support question': 'What do you need help with?',
}
const feedbackGuides = [
  { key: 'bug', icon: Bug, label: 'Report a bug', detail: 'Add a structured bug report', category: 'Bug', subject: 'Problem in ', template: 'What happened:\n\nWhat I expected:\n\nWhere it happened (screen / page):\n\nSteps to reproduce:\n' },
  { key: 'idea', icon: Lightbulb, label: 'Suggest an improvement', detail: 'Add a feature request template', category: 'Feature request', subject: 'Suggestion: ', template: 'What would you like to improve:\n\nWhy this would help:\n\nSuggested workflow or result:\n' },
  { key: 'attachment', icon: Paperclip, label: 'Add supporting file', detail: 'Open the form to attach evidence', category: '', subject: '', template: '' },
]

function SectionCard({ id, title, status, icon: Icon, isOpen, onToggle, children }) {
  return (
    <section className={`case-card client-accordion ${isOpen ? 'is-open' : ''}`} id={id}>
      <button aria-expanded={isOpen} className="client-accordion-head" onClick={onToggle} type="button">
        <span className="case-card-title"><span><Icon size={18} /></span><div><h2>{title}</h2><p>{status}</p></div></span>
        <ChevronDown size={18} />
      </button>
      <div aria-hidden={!isOpen} className="client-accordion-body" hidden={!isOpen}>{children}</div>
    </section>
  )
}

// Same limits as FeedbackSerializer in the API.
const FEEDBACK_LIMITS = { subjectMin: 5, subjectMax: 240, descriptionMin: 20, descriptionMax: 4000, happenedMin: 10, expectedMin: 5, expectedMax: 900 }

function validateFeedback(values, isBugReport) {
  const subject = String(values.subject || '').trim()
  const details = String(values.details || '').trim()
  const expected = String(values.expected_result || '').trim()
  const errors = {}
  if (!subject) errors.subject = 'Please enter a subject.'
  else if (subject.length < FEEDBACK_LIMITS.subjectMin) errors.subject = `Subject must be at least ${FEEDBACK_LIMITS.subjectMin} characters.`
  if (isBugReport) {
    if (!details) errors.details = 'Please describe what happened.'
    else if (details.length < FEEDBACK_LIMITS.happenedMin) errors.details = `Please add a little more detail (at least ${FEEDBACK_LIMITS.happenedMin} characters).`
    if (!expected) errors.expected_result = 'Please describe the expected result.'
    else if (expected.length < FEEDBACK_LIMITS.expectedMin) errors.expected_result = `Expected result must be at least ${FEEDBACK_LIMITS.expectedMin} characters.`
  } else if (!details) errors.details = 'Please enter the details.'
  else if (details.length < FEEDBACK_LIMITS.descriptionMin) errors.details = `Please add a little more detail (at least ${FEEDBACK_LIMITS.descriptionMin} characters).`
  return errors
}

function Feedback() {
  const formRef = useRef(null)
  const detailsRef = useRef(null)
  const navigate = useNavigate()
  const [openSection, setOpenSection] = useState('feedback-submit')
  const [showHistory, setShowHistory] = useState(true)
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [attachmentName, setAttachmentName] = useState('')
  const [pendingFeedbackId, setPendingFeedbackId] = useState(null)
  const [pendingFeedbackTicket, setPendingFeedbackTicket] = useState('')
  const [submissionReceipt, setSubmissionReceipt] = useState(null)
  // Set synchronously so a second click in the same frame (before React
  // re-renders the disabled button) cannot start another request.
  const submittingRef = useRef(false)
  const idempotencyKeyRef = useRef('')
  const newIdempotencyKey = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`
  const [feedbackValues, setFeedbackValues] = useState(initialFeedbackValues)
  const [guideNotice, setGuideNotice] = useState('')
  const feedbackModuleOptions = visibleFeedbackModules()
  const detailsLabel = feedbackDetailsLabels[feedbackValues.category] || 'Details'
  const isBugReport = feedbackValues.category === 'Bug'


  // Anything typed or chosen that has not been sent yet.
  const hasUnsavedChanges = Boolean(attachmentName || Object.values(feedbackValues).some((value) => typeof value === 'string' ? value.trim() : value))
  const MY_FEEDBACK = 'my-feedback'
  const resetForm = () => {
    formRef.current?.reset()
    setFeedbackValues(initialFeedbackValues)
    setAttachmentName('')
    setFieldErrors({})
    setGuideNotice('')
    setPendingFeedbackId(null)
    setPendingFeedbackTicket('')
    idempotencyKeyRef.current = ''
  }
  const goTo = (target) => {
    setLeaveTarget(null)
    setFlow('idle')
    if (target === MY_FEEDBACK) {
      setShowHistory(true)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } else navigate(target)
  }
  // Cancel, Back and links away from the page: ask before throwing away a
  // half-written feedback. Cancel and Back return to My Feedback.
  const requestLeave = (event, target) => {
    event?.preventDefault()
    if (!hasUnsavedChanges) {
      goTo(target)
      return
    }
    setLeaveTarget(target)
    setFlow('leave')
  }
  const discardAndLeave = () => {
    const target = leaveTarget ?? MY_FEEDBACK
    resetForm()
    goTo(target)
  }

  const updateFeedbackValue = (event) => {
    const { name, value } = event.target
    setFeedbackValues((current) => ({ ...current, [name]: value }))
    setFieldErrors((current) => (current[name] ? { ...current, [name]: '' } : current))
  }
  // Check the file the moment it is chosen; a rejected file is cleared so it
  // cannot be sent by accident.
  const chooseAttachment = (event) => {
    const file = event.target.files?.[0] || null
    const problem = attachmentError(file)
    if (problem) event.target.value = ''
    setAttachmentName(problem ? '' : file?.name || '')
    setFieldErrors((current) => ({ ...current, attachment: problem }))
  }
  const fieldErrorProps = (name) => ({
    'aria-invalid': Boolean(fieldErrors[name]),
    'aria-describedby': fieldErrors[name] ? `feedback-error-${name}` : undefined,
  })
  const renderFieldError = (name) => fieldErrors[name]
    ? <small className="billing-field-error settings-field-error" id={`feedback-error-${name}`} role="alert">{fieldErrors[name]}</small>
    : null
  const resizeFeedbackDetails = (element = detailsRef.current) => {
    if (!element) return
    element.style.height = 'auto'
    element.style.height = `${element.scrollHeight}px`
  }

  const applyFeedbackGuide = (guide) => {
    const hasDraft = Boolean(feedbackValues.subject || feedbackValues.category || feedbackValues.details)
    setFeedbackValues((current) => ({
      subject: current.subject || guide.subject,
      category: current.category || guide.category,
      details: current.details || guide.template,
    }))
    setGuideNotice(guide.key === 'attachment'
      ? 'The feedback form is ready. Select a screenshot or supporting file below.'
      : hasDraft
        ? 'Your draft was kept. The guide only filled empty fields.'
        : 'A feedback template has been added. Complete it with the relevant details.')
    setOpenSection('feedback-submit')
    window.requestAnimationFrame(() => document.getElementById(guide.key === 'attachment' ? 'feedback-attachment' : 'feedback-subject')?.focus())
  }
  const handleSubmit = (event) => {
    event.preventDefault()
    if (submittingRef.current) return
    setError('')
    // Trimmed checks first: spaces alone satisfy the browser's "required".
    const errors = validateFeedback(feedbackValues, isBugReport)
    setFieldErrors(errors)
    const [firstInvalid] = Object.keys(errors)
    if (firstInvalid) {
      const field = formRef.current?.querySelector(`[name="${firstInvalid}"]`)
      field?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      field?.focus({ preventScroll: true })
      return
    }
    if (!formRef.current?.reportValidity()) {
      formRef.current?.querySelector(':invalid')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    const fileProblem = attachmentError(formRef.current?.querySelector('input[name="attachment"]')?.files?.[0])
    if (fileProblem) {
      setFieldErrors((current) => ({ ...current, attachment: fileProblem }))
      return
    }
    processAction()
  }
  const processAction = async () => {
    if (!formRef.current || submittingRef.current) return
    submittingRef.current = true
    if (!idempotencyKeyRef.current) idempotencyKeyRef.current = newIdempotencyKey()
    setFlow('saving')
    setIsSubmitting(true)
    setError('')
    let feedbackId = pendingFeedbackId
    try {
      const formData = new FormData(formRef.current)
      const attachment = formData.get('attachment')
      const hasAttachment = attachment instanceof File && attachment.size > 0 && Boolean(attachment.name)
      const payload = {
        subject: String(formData.get('subject') || '').trim().replace(/\s+/g, ' '),
        category: formData.get('category') || '',
        description: isBugReport
          ? `What happened?\n${String(formData.get('details') || '').trim()}\n\nExpected result\n${String(formData.get('expected_result') || '').trim()}`
          : String(formData.get('details') || '').trim(),
        module: feedbackValues.module,
        screen: feedbackValues.screen,
        blocking_work: feedbackValues.blocking_work,
      }
      let createdFeedback = null
      if (!feedbackId) {
        const created = await submitFeedback(payload, idempotencyKeyRef.current)
        createdFeedback = created
        feedbackId = created.id
        setPendingFeedbackId(feedbackId)
        setPendingFeedbackTicket(created.ticket_number || '')
      }
      if (hasAttachment) {
        const attachmentPayload = new FormData()
        attachmentPayload.append('file', attachment)
        await uploadFeedbackAttachment(feedbackId, attachmentPayload)
      }
      setError('')
      resetForm()
      const ticketNumber = createdFeedback?.ticket_number || pendingFeedbackTicket || 'Your feedback'
      setSubmissionReceipt({ ticketNumber, responseTarget: 'within 2 working days' })
      showSuccessToast(`${ticketNumber} received.`)
      setFlow('success')
    } catch {
      setFlow('idle')
      setError(feedbackId ? 'Feedback was submitted, but the attachment could not upload. Please try sending again.' : 'Could not send your feedback. Check your connection and try again.')
    } finally {
      submittingRef.current = false
      setIsSubmitting(false)
    }
  }
  // Warn before the browser tab closes, and before sidebar or top-bar links
  // leave the page, while there is unsent feedback.
  useEffect(() => {
    if (!hasUnsavedChanges) return undefined
    const onBeforeUnload = (event) => {
      event.preventDefault()
      event.returnValue = ''
    }
    const onLinkClick = (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = event.target.closest?.('a[href]')
      if (!link || link.target === '_blank' || link.hasAttribute('download')) return
      const url = new URL(link.href, window.location.href)
      if (url.origin !== window.location.origin) return
      const target = `${url.pathname}${url.search}${url.hash}`
      if (target === `${window.location.pathname}${window.location.search}${window.location.hash}`) return
      event.preventDefault()
      event.stopPropagation()
      setLeaveTarget(target)
      setFlow('leave')
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    document.addEventListener('click', onLinkClick, true)
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload)
      document.removeEventListener('click', onLinkClick, true)
    }
  }, [hasUnsavedChanges])

  return (
    <section className="add-case-page add-case-page--clean add-case-entry-page feedback-page" aria-label="Feedback workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, '/dashboard')} to="/dashboard"><ArrowLeft size={14} />Back to Dashboard</Link>
          {/* <span className="page-eyebrow">Feedback</span> */}
          <h1>Feedback</h1>
          <p>Send issues, ideas, and improvement requests to the Legal World team.</p>
        </div>
        <div className="add-case-header-actions">
          <button aria-pressed={showHistory} className="secondary-button local-action-flow" type="button" onClick={() => setShowHistory(true)}>My Feedback</button>
          <button className="primary-button local-action-flow" type="button" onClick={() => {
            setShowHistory(false)
            window.requestAnimationFrame(() => document.getElementById('feedback-subject')?.focus())
          }}><Send size={16} />Create Feedback</button>
          <WatchGuide moduleKey="Feedback" />
        </div>
      </header>

      {showHistory && <>
      <hr className="feedback-history-divider" />
        <MyFeedback />
      </>}
      <section className="case-create-shell" hidden={showHistory} style={showHistory ? { display: 'none' } : undefined}>
        <form aria-label="Submit feedback form" className="case-create-form client-short-form" id="feedback-form" ref={formRef} onSubmit={handleSubmit}>
          {sections.map(([id, title, Icon, status]) => (
            <SectionCard icon={Icon} id={id} isOpen={openSection === id} key={id} onToggle={() => setOpenSection((current) => current === id ? '' : id)} status={status} title={title}>
              {id === 'feedback-submit' && (
                <div className="form-grid case-form-grid">
                  <label><span>Subject *</span><input {...fieldErrorProps('subject')} id="feedback-subject" maxLength={FEEDBACK_LIMITS.subjectMax} name="subject" onChange={updateFeedbackValue} placeholder="Short title" required value={feedbackValues.subject} />{renderFieldError('subject')}</label>
                  <label><span>Category *</span><select name="category" onChange={updateFeedbackValue} required value={feedbackValues.category}><option value="" disabled>Select category</option>{FEEDBACK_CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select></label>
                  <label><span>Module</span><select name="module" onChange={updateFeedbackValue} value={feedbackValues.module}>
                    <option value="">Select module</option>
                    {feedbackModuleOptions.map((module) => <option key={module}>{module}</option>)}
                  </select></label>
                  <label><span>Screen</span><input name="screen" maxLength={120} onChange={updateFeedbackValue} placeholder="e.g. Agenda" value={feedbackValues.screen} /></label>
                  <label className="case-wide"><span>{detailsLabel} *</span><textarea {...fieldErrorProps('details')} maxLength={FEEDBACK_LIMITS.descriptionMax} name="details" onChange={(event) => { updateFeedbackValue(event); resizeFeedbackDetails(event.currentTarget) }} placeholder="Explain the issue or request in detail..." ref={(element) => { detailsRef.current = element; resizeFeedbackDetails(element) }} required value={feedbackValues.details} />{renderFieldError('details')}</label>
                  {isBugReport && <label className="case-wide"><span>Expected result *</span><textarea {...fieldErrorProps('expected_result')} maxLength={FEEDBACK_LIMITS.expectedMax} name="expected_result" onChange={(event) => { updateFeedbackValue(event); resizeFeedbackDetails(event.currentTarget) }} placeholder="Describe what you expected to happen..." required value={feedbackValues.expected_result} />{renderFieldError('expected_result')}</label>}
                  <label className="feedback-upload case-wide">
                    <Upload size={22} />
                    <strong>Attach screenshot or file</strong>
                    <span id="feedback-attachment-help">{ATTACHMENT_HELP}</span>
                    <input accept={ATTACHMENT_EXTENSIONS.map((extension) => `.${extension}`).join(',')} aria-describedby={fieldErrors.attachment ? 'feedback-attachment-help feedback-error-attachment' : 'feedback-attachment-help'} aria-invalid={Boolean(fieldErrors.attachment)} id="feedback-attachment" name="attachment" onChange={chooseAttachment} type="file" />
                    {attachmentName && <small className="feedback-upload-name">Selected: {attachmentName}</small>}
                    {renderFieldError('attachment')}
                  </label>
                  <label className="feedback-blocking case-wide">
                    <input name="blocking_work" type="checkbox" checked={feedbackValues.blocking_work} onChange={(event) => setFeedbackValues((current) => ({ ...current, blocking_work: event.target.checked }))} />
                    <span>Blocking my work</span>
                  </label>
                  {guideNotice && <p className="feedback-guide-notice case-wide" role="status">{guideNotice}</p>}
                </div>
              )}
              {id === 'feedback-help' && (
                <div className="feedback-help-list">
                  {feedbackGuides.map((guide) => {
                    const GuideIcon = guide.icon
                    return <button key={guide.key} onClick={() => applyFeedbackGuide(guide)} type="button"><GuideIcon size={18} /><span>{guide.label}</span><strong>{guide.detail}</strong></button>
                  })}
                </div>
              )}
            </SectionCard>
          ))}
        </form>
      </section>

      {!showHistory && <footer className="client-sticky-footer">
        <button className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, MY_FEEDBACK)} type="button"><ArrowLeft size={15} />Back</button>
        <button className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, MY_FEEDBACK)} type="button">Cancel</button>
        <button className="primary-button local-action-flow" disabled={isSubmitting} form="feedback-form" type="submit"><Send size={17} />{isSubmitting ? 'Sending...' : 'Send Feedback'}</button>
      </footer>}
      {error && <div role="alert" className="action-toast action-toast-error"><AlertTriangle size={16} /><span>{error}</span></div>}

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation"><section className="action-modal" aria-label="Feedback action status" aria-modal="true" role="dialog">
          {flow === 'confirm' && <><div className="action-modal-heading"><span className="action-modal-icon"><CircleHelp size={21} /></span><div><strong>Send Feedback?</strong><p>Please confirm the feedback information before sending.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="primary-button local-action-flow" onClick={processAction} type="button">Send Feedback</button></div></>}
          {flow === 'saving' && <div className="action-modal-heading"><span className="action-modal-icon is-loading"><Loader2 size={21} /></span><div><strong>Sending Feedback...</strong><p>Please wait while Legal World sends your feedback.</p></div><div className="action-loading-bar"><span /></div></div>}
          {flow === 'success' && <><div className="action-modal-heading"><span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span><div><strong>Feedback received</strong><p><strong>{submissionReceipt?.ticketNumber || 'Your feedback'}</strong> received; we reply {submissionReceipt?.responseTarget || 'within 2 working days'}.</p><p>You will receive an in-app notification when Legal World support replies.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => { setSubmissionReceipt(null); setOpenSection('feedback-submit'); setFlow('idle') }} type="button">Send More Feedback</button><button className="primary-button local-action-flow" onClick={() => { setSubmissionReceipt(null); setShowHistory(true); setFlow('idle') }} type="button">View My Feedback</button></div></>}
          {flow === 'leave' && <><div className="action-modal-heading"><span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span><div><strong>Discard this feedback?</strong><p>What you have written{attachmentName ? ' and the attached file' : ''} will not be sent and cannot be recovered.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => { setLeaveTarget(null); setFlow('idle') }} type="button">Keep Editing</button><button className="primary-button local-action-flow" onClick={discardAndLeave} type="button">Discard Feedback</button></div></>}
        </section></div>
      )}
    </section>
  )
}

export default Feedback
