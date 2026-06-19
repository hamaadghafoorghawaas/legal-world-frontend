import { AlertTriangle, ArrowLeft, ArrowRight, BellRing, CheckCircle2, ChevronDown, CircleHelp, Loader2, Send } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'

const sections = [
  ['reminder-details', 'Reminder', BellRing, 'In progress'],
  ['reminder-preview', 'Preview', Send, 'Not started'],
]

function SectionCard({ id, index, title, status, icon: Icon, isOpen, onToggle, children }) {
  return (
    <section className={`case-card client-accordion add-case-ref-accordion ${isOpen ? 'is-open' : ''}`} id={id}>
      <button aria-expanded={isOpen} className="client-accordion-head" onClick={onToggle} type="button">
        <span className="case-card-title"><span><Icon size={18} /></span><div><h2>{index}. {title}</h2><p>{status}</p></div></span>
        <span className="add-case-section-actions"><small className={status === 'In progress' ? 'is-active' : ''}>{status}</small><ChevronDown size={18} /></span>
      </button>
      {isOpen && <div className="client-accordion-body">{children}</div>}
    </section>
  )
}

function PaymentReminder() {
  const formRef = useRef(null)
  const navigate = useNavigate()
  const [openSection, setOpenSection] = useState('reminder-details')
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)

  const toggleSection = (section) => setOpenSection((current) => (current === section ? '' : section))
  const jumpToSection = (section) => {
    setOpenSection(section)
    window.requestAnimationFrame(() => document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }
  const handleSubmit = (event) => {
    event.preventDefault()
    if (!formRef.current?.reportValidity()) {
      formRef.current?.querySelector(':invalid')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    setFlow('confirm')
  }
  const hasUnsavedChanges = () => {
    const form = formRef.current
    if (!form) return false
    return Array.from(form.elements).some((field) => {
      if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)) return false
      return field.value !== field.defaultValue
    })
  }
  const requestLeave = (event, target) => {
    if (!hasUnsavedChanges()) return
    event.preventDefault()
    setLeaveTarget(target)
    setFlow('leave')
  }
  const processAction = () => {
    setFlow('saving')
    window.setTimeout(() => setFlow('success'), 750)
  }
  const saveAndLeave = () => {
    setFlow('saving')
    window.setTimeout(() => navigate(leaveTarget ?? '/billing'), 650)
  }

  return (
    <section className="add-case-page add-case-page--clean add-case-entry-page add-case-reference-page invoice-form-page" aria-label="Payment reminder workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, '/billing')} to="/billing"><ArrowLeft size={14} />Back to Billing</Link>
          <h1>Payment Reminder</h1>
          <p>Prepare a polite reminder for unpaid or overdue invoices.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="PaymentReminder" />
        </div>
      </header>
      <nav className="add-case-progress invoice-small-progress" aria-label="Payment reminder progress">
        {sections.map(([id, title, , status], index) => (
          <button className={openSection === id ? 'is-active' : ''} key={id} onClick={() => jumpToSection(id)} type="button">
            <span>{status === 'Completed' ? <CheckCircle2 size={14} /> : index + 1}</span>
            <strong>{title}</strong>
            <small>{status}</small>
          </button>
        ))}
      </nav>
      <section className="case-create-shell">
        <form aria-label="Payment reminder form" className="case-create-form client-short-form" id="payment-reminder-form" ref={formRef} onSubmit={handleSubmit}>
          {sections.map(([id, title, Icon, status], index) => (
            <SectionCard icon={Icon} id={id} index={index + 1} isOpen={openSection === id} key={id} onToggle={() => toggleSection(id)} status={status} title={title}>
              {id === 'reminder-details' && (
                <div className="form-grid case-form-grid">
                  <label><span>Client *</span><select defaultValue="" required><option value="" disabled>Select client</option><option>Apex Textiles</option><option>Ahmed Khan</option><option>Zara Retail Pvt Ltd</option></select></label>
                  <label><span>Invoice *</span><select defaultValue="" required><option value="" disabled>Select invoice</option><option>LW-2026-042</option><option>LW-2026-043</option><option>LW-2026-047</option></select></label>
                  <label><span>Send By</span><select defaultValue="Email"><option>Email</option><option>WhatsApp</option><option>SMS</option><option>Print letter</option></select></label>
                  <label><span>Tone</span><select defaultValue="Polite"><option>Polite</option><option>Firm</option><option>Final notice</option></select></label>
                  <label className="case-wide"><span>Message</span><textarea defaultValue="Dear Client, this is a gentle reminder that the invoice balance is due. Kindly arrange payment at your earliest convenience." /></label>
                </div>
              )}
              {id === 'reminder-preview' && (
                <div className="invoice-preview-box">
                  <span>Subject</span>
                  <strong>Payment reminder for invoice</strong>
                  <p>Invoice number, amount due, due date, and payment instructions will be included.</p>
                </div>
              )}
            </SectionCard>
          ))}
        </form>
      </section>
      <footer className="client-sticky-footer add-case-reference-footer">
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/billing')} to="/billing"><ArrowLeft size={15} />Back</Link>
        <span>
          <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/billing')} to="/billing">Cancel</Link>
          <button className="primary-button local-action-flow" form="payment-reminder-form" type="submit">Send Reminder <ArrowRight size={16} /></button>
        </span>
      </footer>
      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation"><section className="action-modal" aria-label="Payment reminder action status" aria-modal="true" role="dialog">
          {flow === 'confirm' && <><div className="action-modal-heading"><span className="action-modal-icon"><CircleHelp size={21} /></span><div><strong>Send Reminder?</strong><p>Please confirm the reminder information before sending this reminder.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="primary-button local-action-flow" onClick={processAction} type="button">Send Reminder</button></div></>}
          {flow === 'saving' && <div className="action-modal-heading"><span className="action-modal-icon is-loading"><Loader2 size={21} /></span><div><strong>Sending Reminder...</strong><p>Please wait while Legal World sends the reminder.</p></div><div className="action-loading-bar"><span /></div></div>}
          {flow === 'success' && <><div className="action-modal-heading"><span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span><div><strong>Reminder Sent Successfully</strong><p>The payment reminder has been sent.</p></div></div><div className="action-modal-actions"><Link className="secondary-button local-action-flow" to="/billing">Open Invoice</Link><button className="secondary-button local-action-flow" onClick={() => { formRef.current?.reset(); setOpenSection('reminder-details'); setFlow('idle') }} type="button">Send Another Reminder</button><Link className="primary-button local-action-flow" to="/billing">Go to Billing</Link></div></>}
          {flow === 'leave' && <><div className="action-modal-heading"><span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span><div><strong>Unsaved Payment Reminder</strong><p>You have unsaved payment reminder details.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="secondary-button local-action-flow" onClick={() => navigate(leaveTarget ?? '/billing')} type="button">Leave Without Saving</button><button className="primary-button local-action-flow" onClick={saveAndLeave} type="button">Save & Leave</button></div></>}
        </section></div>
      )}
    </section>
  )
}

export default PaymentReminder
