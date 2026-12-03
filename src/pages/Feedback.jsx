import { AlertTriangle, ArrowLeft, CheckCircle2, ChevronDown, CircleHelp, Loader2, Bug, Lightbulb, Paperclip, Send, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import WatchGuide from '../components/WatchGuide'
import { isIndividualWorkspace } from '../data/workspaceAccess'
import { submitFeedback, uploadFeedbackAttachment } from '../services/feedbackService'
import MyFeedback from './MyFeedback'

const sections = [
  ['feedback-submit', 'Submit Feedback', Send, 'In progress'],
  // ['feedback-help', 'What to Send', Lightbulb, 'Reference'],
]

const initialFeedbackValues = { subject: '', category: '', details: '', expected_result: '', module: '', screen: '', blocking_work: false }
const feedbackModules = ['Dashboard', 'Ask Lex AI', 'Clients', 'Case Management', 'Hearings & Calendar', 'Tasks & Reminders', 'My Briefcase', 'Conflict Check', 'Billing & Invoices', 'Firm Reports', 'Team & Users', 'Settings', 'Other']
const individualLawyerExcludedModules = new Set(['Firm Reports', 'Team & Users'])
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

function Feedback() {
  const formRef = useRef(null)
  const detailsRef = useRef(null)
  const navigate = useNavigate()
  const [openSection, setOpenSection] = useState('feedback-submit')
  const [showHistory, setShowHistory] = useState(false)
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [attachmentName, setAttachmentName] = useState('')
  const [pendingFeedbackId, setPendingFeedbackId] = useState(null)
  const [feedbackValues, setFeedbackValues] = useState(initialFeedbackValues)
  const [guideNotice, setGuideNotice] = useState('')
  const visibleFeedbackModules = isIndividualWorkspace()
    ? feedbackModules.filter((module) => !individualLawyerExcludedModules.has(module))
    : feedbackModules
  const detailsLabel = feedbackDetailsLabels[feedbackValues.category] || 'Details'
  const isBugReport = feedbackValues.category === 'Bug'

  const supportedExtensions = ['png', 'jpg', 'jpeg', 'webp', 'pdf', 'doc', 'docx']
  const MAX_FILE_SIZE = 10 * 1024 * 1024

  const hasUnsavedChanges = () => {
    return Boolean(attachmentName || Object.values(feedbackValues).some((value) => typeof value === 'string' ? value.trim() : value))
  }

  const updateFeedbackValue = (event) => {
    const { name, value } = event.target
    setFeedbackValues((current) => ({ ...current, [name]: value }))
  }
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
  const requestLeave = (event, target) => {
    if (!hasUnsavedChanges()) return
    event.preventDefault()
    setLeaveTarget(target)
    setFlow('leave')
  }
  const handleSubmit = (event) => {
    event.preventDefault()
    setError('')
    if (!formRef.current?.reportValidity()) {
      formRef.current?.querySelector(':invalid')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    const fileInput = formRef.current?.querySelector('input[name="attachment"]')
    const file = fileInput?.files?.[0]
    if (file) {
      const name = (file.name || '').toLowerCase()
      const extension = name.includes('.') ? name.split('.').pop() : ''
      if (!supportedExtensions.includes(extension)) {
        setError('Unsupported attachment format. Use PNG, JPG, JPEG, WEBP, PDF, DOC, or DOCX.')
        return
      }
      if (file.size > MAX_FILE_SIZE) {
        setError('Attachment must not exceed 10MB.')
        return
      }
    }
    setFlow('confirm')
  }
  const processAction = async () => {
    if (!formRef.current) return
    setFlow('saving')
    setIsSubmitting(true)
    setError('')
    let feedbackId = pendingFeedbackId
    try {
      const formData = new FormData(formRef.current)
      const attachment = formData.get('attachment')
      const hasAttachment = attachment instanceof File && attachment.size > 0 && Boolean(attachment.name)
      const payload = {
        subject: formData.get('subject') || '',
        category: formData.get('category') || '',
        description: isBugReport
          ? `What happened?\n${formData.get('details') || ''}\n\nExpected result\n${formData.get('expected_result') || ''}`
          : formData.get('details') || '',
        module: feedbackValues.module,
        screen: feedbackValues.screen,
        blocking_work: feedbackValues.blocking_work,
      }
      if (!feedbackId) {
        const created = await submitFeedback(payload)
        feedbackId = created.id
        setPendingFeedbackId(feedbackId)
      }
      if (hasAttachment) {
        const attachmentPayload = new FormData()
        attachmentPayload.append('file', attachment)
        await uploadFeedbackAttachment(feedbackId, attachmentPayload)
      }
      setError('')
      setPendingFeedbackId(null)
      setFlow('success')
    } catch (submitError) {
      setFlow('idle')
      setError(feedbackId ? 'Feedback was submitted, but the attachment could not upload. Please try sending again.' : submitError.message || 'Unable to send feedback.')
    } finally {
      setIsSubmitting(false)
    }
  }
  const saveAndLeave = () => {
    setError('')
    setFlow('saving')
    window.setTimeout(() => navigate(leaveTarget ?? '/dashboard'), 650)
  }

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
          <button aria-pressed={showHistory} className="secondary-button local-action-flow" type="button" onClick={() => setShowHistory((current) => !current)}>My Feedback</button>
          <WatchGuide moduleKey="Feedback" />
        </div>
      </header>

      {showHistory && <>
      <hr className="feedback-history-divider" />
        <div className="feedback-submit-toolbar">
          <button className="secondary-button local-action-flow" type="button" aria-controls="feedback-form" aria-expanded={false} onClick={() => {
            setOpenSection('feedback-submit')
            setShowHistory(false)
            window.requestAnimationFrame(() => document.getElementById('feedback-subject')?.focus())
          }}>+ Submit Feedback</button>
        </div>
        <MyFeedback />
      </>}
      <section className="case-create-shell" hidden={showHistory} style={showHistory ? { display: 'none' } : undefined}>
        <form aria-label="Submit feedback form" className="case-create-form client-short-form" id="feedback-form" ref={formRef} onSubmit={handleSubmit}>
          {sections.map(([id, title, Icon, status]) => (
            <SectionCard icon={Icon} id={id} isOpen={openSection === id} key={id} onToggle={() => setOpenSection((current) => current === id ? '' : id)} status={status} title={title}>
              {id === 'feedback-submit' && (
                <div className="form-grid case-form-grid">
                  <label><span>Subject *</span><input id="feedback-subject" name="subject" onChange={updateFeedbackValue} placeholder="Short title" required value={feedbackValues.subject} /></label>
                  <label><span>Category *</span><select name="category" onChange={updateFeedbackValue} required value={feedbackValues.category}><option value="" disabled>Select category</option><option>Bug</option><option>Feature request</option><option>Workflow improvement</option><option>Support question</option></select></label>
                  <label><span>Module</span><select name="module" onChange={updateFeedbackValue} value={feedbackValues.module}>
                    <option value="">Select module</option>
                    {visibleFeedbackModules.map((module) => <option key={module}>{module}</option>)}
                  </select></label>
                  <label><span>Screen</span><input name="screen" maxLength={120} onChange={updateFeedbackValue} placeholder="e.g. Agenda" value={feedbackValues.screen} /></label>
                  <label className="case-wide"><span>{detailsLabel} *</span><textarea name="details" onChange={(event) => { updateFeedbackValue(event); resizeFeedbackDetails(event.currentTarget) }} placeholder="Explain the issue or request in detail..." ref={(element) => { detailsRef.current = element; resizeFeedbackDetails(element) }} required value={feedbackValues.details} /></label>
                  {isBugReport && <label className="case-wide"><span>Expected result *</span><textarea name="expected_result" onChange={(event) => { updateFeedbackValue(event); resizeFeedbackDetails(event.currentTarget) }} placeholder="Describe what you expected to happen..." required value={feedbackValues.expected_result} /></label>}
                  <label className="feedback-upload case-wide">
                    <Upload size={22} />
                    <strong>Attach screenshot or file</strong>
                    <span>PNG, JPG, WEBP, PDF, DOCX. Max 10MB.</span>
                    <input accept=".png,.jpg,.jpeg,.webp,.pdf,.doc,.docx" id="feedback-attachment" name="attachment" onChange={(event) => setAttachmentName(event.target.files?.[0]?.name || '')} type="file" />
                    {attachmentName && <small className="feedback-upload-name">Selected: {attachmentName}</small>}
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
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/dashboard')} to="/dashboard"><ArrowLeft size={15} />Back</Link>
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/dashboard')} to="/dashboard">Cancel</Link>
        <button className="primary-button local-action-flow" disabled={isSubmitting} form="feedback-form" type="submit"><Send size={17} />{isSubmitting ? 'Sending...' : 'Send Feedback'}</button>
      </footer>}
      {error && <div role="status" className="action-toast"><AlertTriangle size={16} />{error}</div>}

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation"><section className="action-modal" aria-label="Feedback action status" aria-modal="true" role="dialog">
          {flow === 'confirm' && <><div className="action-modal-heading"><span className="action-modal-icon"><CircleHelp size={21} /></span><div><strong>Send Feedback?</strong><p>Please confirm the feedback information before sending.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="primary-button local-action-flow" onClick={processAction} type="button">Send Feedback</button></div></>}
          {flow === 'saving' && <div className="action-modal-heading"><span className="action-modal-icon is-loading"><Loader2 size={21} /></span><div><strong>Sending Feedback...</strong><p>Please wait while Legal World sends your feedback.</p></div><div className="action-loading-bar"><span /></div></div>}
          {flow === 'success' && <><div className="action-modal-heading"><span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span><div><strong>Feedback Sent Successfully</strong><p>Your feedback has been sent to the Legal World team.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => { formRef.current?.reset(); setFeedbackValues(initialFeedbackValues); setAttachmentName(''); setGuideNotice(''); setPendingFeedbackId(null); setOpenSection('feedback-submit'); setFlow('idle') }} type="button">Send More Feedback</button><Link className="primary-button local-action-flow" to="/dashboard">Go to Dashboard</Link></div></>}
          {flow === 'leave' && <><div className="action-modal-heading"><span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span><div><strong>Unsaved Feedback</strong><p>You have unsaved feedback details.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="secondary-button local-action-flow" onClick={() => navigate(leaveTarget ?? '/dashboard')} type="button">Leave Without Saving</button><button className="primary-button local-action-flow" onClick={saveAndLeave} type="button">Save & Leave</button></div></>}
        </section></div>
      )}
    </section>
  )
}

export default Feedback
