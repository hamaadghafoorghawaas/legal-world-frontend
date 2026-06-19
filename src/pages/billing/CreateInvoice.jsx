import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  FilePlus2,
  Loader2,
  Plus,
  ReceiptText,
  Save,
  Send,
  Trash2,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'

const sections = [
  ['invoice-details', 'Invoice Details', FilePlus2, 'In progress'],
  ['invoice-services', 'Services', ReceiptText, 'Not started'],
  ['invoice-summary', 'Summary', ReceiptText, 'Not started'],
  ['invoice-payment', 'Payment Instructions', Send, 'Not started'],
  ['invoice-preview', 'Preview', ReceiptText, 'Not started'],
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

function CreateInvoice() {
  const formRef = useRef(null)
  const navigate = useNavigate()
  const [openSection, setOpenSection] = useState('invoice-details')
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)

  const toggleSection = (section) => setOpenSection((current) => (current === section ? '' : section))
  const jumpToSection = (section) => {
    setOpenSection(section)
    window.requestAnimationFrame(() => document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }
  const scrollToFirstError = () => formRef.current?.querySelector(':invalid')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  const handleSubmit = (event) => {
    event.preventDefault()
    if (!formRef.current?.reportValidity()) {
      scrollToFirstError()
      return
    }
    setFlow('confirm')
  }
  const handleConfirm = () => {
    setFlow('saving')
    window.setTimeout(() => setFlow('success'), 750)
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
  const saveAndLeave = () => {
    setFlow('saving')
    window.setTimeout(() => navigate(leaveTarget ?? '/billing'), 650)
  }
  const leaveWithoutSaving = () => navigate(leaveTarget ?? '/billing')

  return (
    <section className="add-case-page add-case-page--clean add-case-entry-page add-case-reference-page invoice-form-page" aria-label="Create invoice workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, '/billing')} to="/billing"><ArrowLeft size={14} />Back to Billing</Link>
          <h1>Create New Invoice</h1>
          <p>Client, case, services, tax, payment notes, and final invoice in one place.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="CreateInvoice" />
        </div>
      </header>

      <nav className="add-case-progress invoice-form-progress" aria-label="Create invoice progress">
        {sections.map(([id, title, , status], index) => (
          <button className={openSection === id ? 'is-active' : ''} key={id} onClick={() => jumpToSection(id)} type="button">
            <span>{status === 'Completed' ? <CheckCircle2 size={14} /> : index + 1}</span>
            <strong>{title}</strong>
            <small>{status}</small>
          </button>
        ))}
      </nav>

      <section className="case-create-shell">
        <form aria-label="Create invoice form" className="case-create-form client-short-form" id="create-invoice-form" ref={formRef} onSubmit={handleSubmit}>
          {sections.map(([id, title, Icon, status], index) => (
            <SectionCard icon={Icon} id={id} index={index + 1} isOpen={openSection === id} key={id} onToggle={() => toggleSection(id)} status={status} title={title}>
              {id === 'invoice-details' && (
                <div className="form-grid case-form-grid">
                  <label><span>Client *</span><select defaultValue="" required><option value="" disabled>Search and select client</option><option>Apex Textiles</option><option>Ahmed Khan</option><option>Rahman Family</option><option>Naveed Ali</option></select></label>
                  <label><span>Case / Reference</span><input placeholder="Case title or reference number" /></label>
                  <label><span>Invoice Date *</span><input required type="date" /></label>
                  <label><span>Due Date *</span><input required type="date" /></label>
                  <label><span>Fee Type</span><select defaultValue="Fixed fee"><option>Fixed fee</option><option>Hourly</option><option>Retainer adjustment</option><option>Court appearance</option><option>Stage payment</option></select></label>
                  <label><span>Currency</span><select defaultValue="PKR"><option>PKR</option><option>USD</option><option>AED</option></select></label>
                </div>
              )}
              {id === 'invoice-services' && (
                <>
                  <div className="invoice-service-head"><span>Description *</span><span>Amount *</span><span>Total</span><span></span></div>
                  <div className="invoice-service-row">
                    <textarea placeholder="Example: Draft petition, court appearance, legal notice, research, consultation..." required />
                    <input placeholder="Price" required />
                    <strong>PKR 0.00</strong>
                    <button aria-label="Remove service" className="icon-button" type="button"><Trash2 size={16} /></button>
                  </div>
                  <button className="secondary-button invoice-add-service" type="button"><Plus size={16} />Add Service</button>
                </>
              )}
              {id === 'invoice-summary' && (
                <div className="invoice-summary-card invoice-summary-stack">
                  <div className="invoice-summary-line"><span>Subtotal</span><strong>PKR 0.00</strong></div>
                  <label><span>Discount</span><input placeholder="0" /></label>
                  <label><span>Tax / GST</span><select defaultValue="0"><option>0%</option><option>5%</option><option>13%</option><option>15%</option></select></label>
                  <div className="invoice-summary-line total"><span>Total</span><strong>PKR 0.00</strong></div>
                  <label><span>Amount Paid</span><input placeholder="0" /></label>
                  <div className="invoice-summary-line due"><span>Amount Due</span><strong>PKR 0.00</strong></div>
                </div>
              )}
              {id === 'invoice-payment' && (
                <div className="form-grid case-form-grid">
                  <label><span>Payment Method</span><select defaultValue=""><option value="" disabled>Select method</option><option>Bank transfer</option><option>Cash</option><option>Cheque</option><option>JazzCash / Easypaisa</option></select></label>
                  <label><span>Account / IBAN</span><input placeholder="Bank account or IBAN" /></label>
                  <label className="case-wide"><span>Instructions</span><textarea placeholder="Please pay before due date. Mention invoice number in payment reference." /></label>
                  <label className="case-wide"><span>Notes</span><textarea placeholder="Optional internal or client-facing note..." /></label>
                </div>
              )}
              {id === 'invoice-preview' && (
                <section className="invoice-preview-card">
                  <div className="invoice-preview-top"><div><strong>LEGAL WORLD</strong><span>Tax Invoice</span></div><div><strong>LW-2026-048</strong><span>Draft</span></div></div>
                  <div className="invoice-preview-box"><span>Bill To</span><strong>Client not selected</strong><p>Case / reference will appear here.</p></div>
                  <div className="invoice-preview-total"><span>Total Due</span><strong>PKR 0.00</strong></div>
                </section>
              )}
            </SectionCard>
          ))}
        </form>
      </section>

      <footer className="client-sticky-footer add-case-reference-footer">
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/billing')} to="/billing"><ArrowLeft size={15} />Back</Link>
        <span>
          <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/billing')} to="/billing">Cancel</Link>
          <button className="secondary-button" type="button"><Save size={16} />Save Draft</button>
          <button className="primary-button local-action-flow" form="create-invoice-form" type="submit">Create Invoice <ArrowRight size={16} /></button>
        </span>
      </footer>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Invoice action status" aria-modal="true" role="dialog">
            {flow === 'confirm' && <><div className="action-modal-heading"><span className="action-modal-icon"><CircleHelp size={21} /></span><div><strong>Create Invoice?</strong><p>Please confirm the invoice information before creating this invoice.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="primary-button local-action-flow" onClick={handleConfirm} type="button">Create Invoice</button></div></>}
            {flow === 'saving' && <div className="action-modal-heading"><span className="action-modal-icon is-loading"><Loader2 size={21} /></span><div><strong>Creating Invoice...</strong><p>Please wait while Legal World creates the invoice.</p></div><div className="action-loading-bar"><span /></div></div>}
            {flow === 'success' && <><div className="action-modal-heading"><span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span><div><strong>Invoice Created Successfully</strong><p>The invoice has been created and is ready to send.</p></div></div><div className="action-modal-actions"><Link className="secondary-button local-action-flow" to="/billing">Open Invoice</Link><button className="secondary-button local-action-flow" onClick={() => { formRef.current?.reset(); setOpenSection('invoice-details'); setFlow('idle') }} type="button">Add Another Invoice</button><Link className="primary-button local-action-flow" to="/billing">Go to Billing</Link></div></>}
            {flow === 'leave' && <><div className="action-modal-heading"><span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span><div><strong>Unsaved Invoice Information</strong><p>You have unsaved invoice details.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="secondary-button local-action-flow" onClick={leaveWithoutSaving} type="button">Leave Without Saving</button><button className="primary-button local-action-flow" onClick={saveAndLeave} type="button">Save & Leave</button></div></>}
          </section>
        </div>
      )}
    </section>
  )
}

export default CreateInvoice
