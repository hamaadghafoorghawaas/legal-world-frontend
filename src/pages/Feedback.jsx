import { AlertTriangle, ArrowLeft, CheckCircle2, ChevronDown, CircleHelp, Loader2, Bug, Lightbulb, Paperclip, Send, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import WatchGuide from '../components/WatchGuide'
import { submitFeedback, uploadFeedbackAttachment } from '../services/feedbackService'

const sections = [
  ['feedback-submit', 'Submit Feedback', Send, 'In progress'],
  ['feedback-help', 'What to Send', Lightbulb, 'Reference'],
]

function SectionCard({ id, title, status, icon: Icon, isOpen, onToggle, children }) {
  return (
    <section className={`case-card client-accordion ${isOpen ? 'is-open' : ''}`} id={id}>
      <button aria-expanded={isOpen} className="client-accordion-head" onClick={onToggle} type="button">
        <span className="case-card-title"><span><Icon size={18} /></span><div><h2>{title}</h2><p>{status}</p></div></span>
        <ChevronDown size={18} />
      </button>
      {isOpen && <div className="client-accordion-body">{children}</div>}
    </section>
  )
}

function Feedback() {
  const formRef = useRef(null)
  const navigate = useNavigate()
  const [openSection, setOpenSection] = useState('feedback-submit')
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  const supportedExtensions = ['png', 'jpg', 'jpeg', 'pdf', 'doc', 'docx']
  const MAX_FILE_SIZE = 10 * 1024 * 1024

  const hasUnsavedChanges = () => {
    const form = formRef.current
    if (!form) return false
    return Array.from(form.elements).some((field) => {
      if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)) return false
      if (field.type === 'file') return field.files.length > 0
      return field.value !== field.defaultValue
    })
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
        setError('Unsupported attachment format. Use PNG, JPG, JPEG, PDF, DOC, or DOCX.')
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
    try {
      const formData = new FormData(formRef.current)
      const attachment = formData.get('attachment')
      const payload = {
        subject: formData.get('subject') || '',
        category: formData.get('category') || '',
        description: formData.get('details') || '',
      }
      const created = await submitFeedback(payload)
      if (attachment && attachment instanceof File) {
        const attachmentPayload = new FormData()
        attachmentPayload.append('file', attachment)
        await uploadFeedbackAttachment(created.id, attachmentPayload)
      }
      setError('')
      setFlow('success')
    } catch (submitError) {
      setFlow('idle')
      setError(submitError.message || 'Unable to send feedback.')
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
          <span className="page-eyebrow">Feedback</span>
          <h1>Feedback</h1>
          <p>Send issues, ideas, and improvement requests to the Legal World team.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="Feedback" />
        </div>
      </header>

      <section className="case-create-shell">
        <form aria-label="Submit feedback form" className="case-create-form client-short-form" id="feedback-form" ref={formRef} onSubmit={handleSubmit}>
          {sections.map(([id, title, Icon, status]) => (
            <SectionCard icon={Icon} id={id} isOpen={openSection === id} key={id} onToggle={() => setOpenSection((current) => current === id ? '' : id)} status={status} title={title}>
              {id === 'feedback-submit' && (
                <div className="form-grid case-form-grid">
                  <label><span>Subject *</span><input name="subject" placeholder="Short title" required /></label>
                  <label><span>Category *</span><select defaultValue="" name="category" required><option value="" disabled>Select category</option><option>Bug</option><option>Feature request</option><option>Workflow improvement</option><option>Support question</option></select></label>
                  <label className="case-wide"><span>Details *</span><textarea name="details" placeholder="Explain what happened, what you expected, and where it happened..." required /></label>
                  <label className="feedback-upload case-wide">
                    <Upload size={22} />
                    <strong>Attach screenshot or file</strong>
                    <span>PNG, JPG, PDF, DOCX. Max 10MB.</span>
                    <input name="attachment" type="file" />
                  </label>
                </div>
              )}
              {id === 'feedback-help' && (
                <div className="feedback-help-list">
                  <div><Bug size={18} /><span>Bug</span><strong>Screen name and error</strong></div>
                  <div><Lightbulb size={18} /><span>Idea</span><strong>What should improve</strong></div>
                  <div><Paperclip size={18} /><span>Attachment</span><strong>Screenshot if possible</strong></div>
                </div>
              )}
            </SectionCard>
          ))}
        </form>
      </section>

      <footer className="client-sticky-footer">
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/dashboard')} to="/dashboard"><ArrowLeft size={15} />Back</Link>
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/dashboard')} to="/dashboard">Cancel</Link>
        <button className="primary-button local-action-flow" disabled={isSubmitting} form="feedback-form" type="submit"><Send size={17} />{isSubmitting ? 'Sending...' : 'Send Feedback'}</button>
      </footer>
      {error && <div role="status" className="action-toast"><AlertTriangle size={16} />{error}</div>}

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation"><section className="action-modal" aria-label="Feedback action status" aria-modal="true" role="dialog">
          {flow === 'confirm' && <><div className="action-modal-heading"><span className="action-modal-icon"><CircleHelp size={21} /></span><div><strong>Send Feedback?</strong><p>Please confirm the feedback information before sending.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="primary-button local-action-flow" onClick={processAction} type="button">Send Feedback</button></div></>}
          {flow === 'saving' && <div className="action-modal-heading"><span className="action-modal-icon is-loading"><Loader2 size={21} /></span><div><strong>Sending Feedback...</strong><p>Please wait while Legal World sends your feedback.</p></div><div className="action-loading-bar"><span /></div></div>}
          {flow === 'success' && <><div className="action-modal-heading"><span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span><div><strong>Feedback Sent Successfully</strong><p>Your feedback has been sent to the Legal World team.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => { formRef.current?.reset(); setOpenSection('feedback-submit'); setFlow('idle') }} type="button">Send More Feedback</button><Link className="primary-button local-action-flow" to="/dashboard">Go to Dashboard</Link></div></>}
          {flow === 'leave' && <><div className="action-modal-heading"><span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span><div><strong>Unsaved Feedback</strong><p>You have unsaved feedback details.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="secondary-button local-action-flow" onClick={() => navigate(leaveTarget ?? '/dashboard')} type="button">Leave Without Saving</button><button className="primary-button local-action-flow" onClick={saveAndLeave} type="button">Save & Leave</button></div></>}
        </section></div>
      )}
    </section>
  )
}

export default Feedback
