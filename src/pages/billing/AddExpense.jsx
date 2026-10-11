import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, ChevronDown, CircleHelp, Loader2, ReceiptText, Save, UploadCloud, WalletCards } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'
import useCaseOptions from '../../hooks/useCaseOptions'
import useClientOptions from '../../hooks/useClientOptions'

const sections = [
  ['expense-details', 'Expense Details', ReceiptText, 'In progress'],
  ['expense-matter', 'Matter Link', WalletCards, 'Not started'],
  ['expense-receipt', 'Receipt', UploadCloud, 'Not started'],
  ['expense-review', 'Review', CheckCircle2, 'Not started'],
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

function AddExpense() {
  const formRef = useRef(null)
  const navigate = useNavigate()
  const { clients, clientsLoading, clientsError } = useClientOptions()
  const { cases, casesLoading, casesError } = useCaseOptions()
  const [openSection, setOpenSection] = useState('expense-details')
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
  const processAction = () => {
    setFlow('saving')
    window.setTimeout(() => setFlow('success'), 750)
  }
  const saveAndLeave = () => {
    setFlow('saving')
    window.setTimeout(() => navigate(leaveTarget ?? '/accounting'), 650)
  }

  return (
    <section className="add-case-page add-case-page--clean add-case-entry-page add-case-reference-page invoice-form-page" aria-label="Add expense workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, '/accounting')} to="/accounting"><ArrowLeft size={14} />Back to Billing</Link>
          <h1>Add Expense</h1>
          <p>Record a matter expense, receipt, reimbursement status, and client billing treatment.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="AddExpense" />
        </div>
      </header>

      <nav className="add-case-progress invoice-expense-progress" aria-label="Add expense progress">
        {sections.map(([id, title, , status], index) => (
          <button className={openSection === id ? 'is-active' : ''} key={id} onClick={() => jumpToSection(id)} type="button">
            <span>{status === 'Completed' ? <CheckCircle2 size={14} /> : index + 1}</span>
            <strong>{title}</strong>
            <small>{status}</small>
          </button>
        ))}
      </nav>

      <section className="case-create-shell">
        <form aria-label="Add expense form" className="case-create-form client-short-form" id="add-expense-form" ref={formRef} onSubmit={handleSubmit}>
          {sections.map(([id, title, Icon, status], index) => (
            <SectionCard icon={Icon} id={id} index={index + 1} isOpen={openSection === id} key={id} onToggle={() => toggleSection(id)} status={status} title={title}>
              {id === 'expense-details' && (
                <div className="form-grid case-form-grid">
                  <label><span>Expense *</span><input placeholder="Court fee, courier, copies, expert witness..." required /></label>
                  <label><span>Amount *</span><input placeholder="PKR amount" required /></label>
                  <label><span>Date *</span><input required type="date" /></label>
                  <label><span>Billing</span><select defaultValue="Reimbursable"><option>Reimbursable</option><option>Client approval</option><option>Non-reimbursable</option><option>Firm expense</option></select></label>
                </div>
              )}
              {id === 'expense-matter' && (
                <div className="form-grid case-form-grid">
                  <label><span>Client *</span><select defaultValue="" disabled={clientsLoading} name="client" required><option value="" disabled>{clientsLoading ? 'Loading clients...' : 'Select client'}</option>{clients.map((client) => <option key={client.id} value={String(client.id)}>{client.name || client.display_name || `Client ${client.id}`}</option>)}</select>{clientsError && <small role="alert">{clientsError}</small>}</label>
                  <label><span>Case *</span><select defaultValue="" disabled={casesLoading} name="case" required><option value="" disabled>{casesLoading ? 'Loading cases...' : 'Select case'}</option>{cases.map((caseItem) => <option key={caseItem.id} value={String(caseItem.id)}>{caseItem.name || caseItem.case_no || `Case ${caseItem.id}`}</option>)}</select>{casesError && <small role="alert">{casesError}</small>}</label>
                  <label><span>Status</span><select defaultValue="Pending"><option>Approved</option><option>Pending</option><option>Requested</option></select></label>
                  <label><span>Responsible Lawyer</span><select defaultValue=""><option value="" disabled>Select lawyer</option><option>Adv. Ahmad Khan</option><option>Sara Malik</option><option>Omar Raza</option></select></label>
                </div>
              )}
              {id === 'expense-receipt' && (
                <div className="case-upload">
                  <UploadCloud size={32} />
                  <strong>Attach Receipt</strong>
                  <span>Upload receipt, voucher, challan, or supporting document.</span>
                  <button className="case-purple-button" type="button">Choose File</button>
                </div>
              )}
              {id === 'expense-review' && (
                <div className="briefcase-simple-review">
                  <div><strong>Expense</strong><span>Not added</span></div>
                  <div><strong>Case</strong><span>Not linked</span></div>
                  <div><strong>Amount</strong><span>PKR 0</span></div>
                  <div><strong>Status</strong><span>Pending</span></div>
                </div>
              )}
            </SectionCard>
          ))}
        </form>
      </section>

      <footer className="client-sticky-footer add-case-reference-footer">
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/accounting')} to="/accounting"><ArrowLeft size={15} />Back</Link>
        <span>
          <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/accounting')} to="/accounting">Cancel</Link>
          <button className="secondary-button" type="button"><Save size={16} />Save Draft</button>
          <button className="primary-button local-action-flow" form="add-expense-form" type="submit">Add Expense <ArrowRight size={16} /></button>
        </span>
      </footer>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation"><section className="action-modal" aria-label="Add expense action status" aria-modal="true" role="dialog">
          {flow === 'confirm' && <><div className="action-modal-heading"><span className="action-modal-icon"><CircleHelp size={21} /></span><div><strong>Add Expense?</strong><p>Please confirm the expense information before adding this expense.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="primary-button local-action-flow" onClick={processAction} type="button">Add Expense</button></div></>}
          {flow === 'saving' && <div className="action-modal-heading"><span className="action-modal-icon is-loading"><Loader2 size={21} /></span><div><strong>Adding Expense...</strong><p>Please wait while Legal World adds the expense.</p></div><div className="action-loading-bar"><span /></div></div>}
          {flow === 'success' && <><div className="action-modal-heading"><span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span><div><strong>Expense Added Successfully</strong><p>The expense has been added to the matter ledger.</p></div></div><div className="action-modal-actions"><Link className="secondary-button local-action-flow" to="/accounting">Open Expense</Link><button className="secondary-button local-action-flow" onClick={() => { formRef.current?.reset(); setOpenSection('expense-details'); setFlow('idle') }} type="button">Add Another Expense</button><Link className="primary-button local-action-flow" to="/accounting">Go to Billing</Link></div></>}
          {flow === 'leave' && <><div className="action-modal-heading"><span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span><div><strong>Unsaved Expense Information</strong><p>You have unsaved expense details.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="secondary-button local-action-flow" onClick={() => navigate(leaveTarget ?? '/accounting')} type="button">Leave Without Saving</button><button className="primary-button local-action-flow" onClick={saveAndLeave} type="button">Save & Leave</button></div></>}
        </section></div>
      )}
    </section>
  )
}

export default AddExpense
