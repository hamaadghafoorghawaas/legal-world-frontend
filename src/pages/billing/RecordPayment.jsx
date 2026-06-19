import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, ChevronDown, CircleHelp, Loader2, Save, WalletCards } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'

const sections = [
  ['payment-details', 'Payment', WalletCards, 'In progress'],
  ['payment-review', 'Review', CheckCircle2, 'Not started'],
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

function RecordPayment() {
  const formRef = useRef(null)
  const navigate = useNavigate()
  const [openSection, setOpenSection] = useState('payment-details')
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
    <section className="add-case-page add-case-page--clean add-case-entry-page add-case-reference-page invoice-form-page" aria-label="Record payment workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, '/billing')} to="/billing"><ArrowLeft size={14} />Back to Billing</Link>
          <h1>Record Payment</h1>
          <p>Post cash, bank, cheque, or mobile wallet payment against an invoice.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="RecordPayment" />
        </div>
      </header>
      <nav className="add-case-progress invoice-small-progress" aria-label="Record payment progress">
        {sections.map(([id, title, , status], index) => (
          <button className={openSection === id ? 'is-active' : ''} key={id} onClick={() => jumpToSection(id)} type="button">
            <span>{status === 'Completed' ? <CheckCircle2 size={14} /> : index + 1}</span>
            <strong>{title}</strong>
            <small>{status}</small>
          </button>
        ))}
      </nav>
      <section className="case-create-shell">
        <form aria-label="Record payment form" className="case-create-form client-short-form" id="record-payment-form" ref={formRef} onSubmit={handleSubmit}>
          {sections.map(([id, title, Icon, status], index) => (
            <SectionCard icon={Icon} id={id} index={index + 1} isOpen={openSection === id} key={id} onToggle={() => toggleSection(id)} status={status} title={title}>
              {id === 'payment-details' && (
                <div className="form-grid case-form-grid">
                  <label><span>Client *</span><select defaultValue="" required><option value="" disabled>Select client</option><option>Apex Textiles</option><option>Ahmed Khan</option><option>Rahman Family</option></select></label>
                  <label><span>Invoice *</span><select defaultValue="" required><option value="" disabled>Select invoice</option><option>LW-2026-042</option><option>LW-2026-043</option><option>LW-2026-046</option></select></label>
                  <label><span>Amount Received *</span><input placeholder="PKR amount" required /></label>
                  <label><span>Date *</span><input required type="date" /></label>
                  <label><span>Payment Mode</span><select defaultValue="Bank transfer"><option>Bank transfer</option><option>Cash</option><option>Cheque</option><option>JazzCash</option><option>Easypaisa</option></select></label>
                  <label><span>Reference No.</span><input placeholder="Cheque / transaction number" /></label>
                </div>
              )}
              {id === 'payment-review' && (
                <>
                  <div className="briefcase-simple-review">
                    <div><strong>Invoice</strong><span>Not selected</span></div>
                    <div><strong>Received</strong><span>PKR 0</span></div>
                    <div><strong>Balance</strong><span>Pending</span></div>
                    <div><strong>Receipt</strong><span>Ready after posting</span></div>
                  </div>
                  <label className="case-final-notes"><span>Receipt Note</span><textarea placeholder="Optional note for receipt..." /></label>
                </>
              )}
            </SectionCard>
          ))}
        </form>
      </section>
      <footer className="client-sticky-footer add-case-reference-footer">
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/billing')} to="/billing"><ArrowLeft size={15} />Back</Link>
        <span>
          <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/billing')} to="/billing">Cancel</Link>
          <button className="secondary-button" type="button"><Save size={16} />Save Note</button>
          <button className="primary-button local-action-flow" form="record-payment-form" type="submit">Record Payment <ArrowRight size={16} /></button>
        </span>
      </footer>
      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation"><section className="action-modal" aria-label="Record payment action status" aria-modal="true" role="dialog">
          {flow === 'confirm' && <><div className="action-modal-heading"><span className="action-modal-icon"><CircleHelp size={21} /></span><div><strong>Record Payment?</strong><p>Please confirm the payment information before recording this payment.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="primary-button local-action-flow" onClick={processAction} type="button">Record Payment</button></div></>}
          {flow === 'saving' && <div className="action-modal-heading"><span className="action-modal-icon is-loading"><Loader2 size={21} /></span><div><strong>Recording Payment...</strong><p>Please wait while Legal World records the payment.</p></div><div className="action-loading-bar"><span /></div></div>}
          {flow === 'success' && <><div className="action-modal-heading"><span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span><div><strong>Payment Recorded Successfully</strong><p>The payment has been posted against the invoice.</p></div></div><div className="action-modal-actions"><Link className="secondary-button local-action-flow" to="/billing">Open Receipt</Link><button className="secondary-button local-action-flow" onClick={() => { formRef.current?.reset(); setOpenSection('payment-details'); setFlow('idle') }} type="button">Record Another Payment</button><Link className="primary-button local-action-flow" to="/billing">Go to Billing</Link></div></>}
          {flow === 'leave' && <><div className="action-modal-heading"><span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span><div><strong>Unsaved Payment Information</strong><p>You have unsaved payment details.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="secondary-button local-action-flow" onClick={() => navigate(leaveTarget ?? '/billing')} type="button">Leave Without Saving</button><button className="primary-button local-action-flow" onClick={saveAndLeave} type="button">Save & Leave</button></div></>}
        </section></div>
      )}
    </section>
  )
}

export default RecordPayment
