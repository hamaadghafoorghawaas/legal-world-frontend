import { AlertTriangle, ArrowLeft, CheckCircle2, ChevronDown, CircleHelp, KeyRound, Loader2, Save, ShieldCheck } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'

const roles = [
  ['Partner', 'Full access', 'Cases, billing, reports, team'],
  ['Associate', 'Matter access', 'Assigned cases, documents, tasks'],
  ['Accounts', 'Billing access', 'Invoices, payments, ledgers'],
  ['Clerk', 'Court support', 'Hearings, documents, filing tasks'],
]

function SectionCard({ role, access, scope, index, isOpen, onToggle }) {
  return (
    <article className={`case-card client-accordion add-case-ref-accordion ${isOpen ? 'is-open' : ''}`} id={`permission-${index}`}>
      <button aria-expanded={isOpen} className="client-accordion-head" onClick={onToggle} type="button">
        <span className="case-card-title"><span><ShieldCheck size={18} /></span><div><h2>{index}. {role}</h2><p>{access}</p></div></span>
        <span className="add-case-section-actions"><small className={index === 1 ? 'is-active' : ''}>{index === 1 ? 'In progress' : 'Not started'}</small><ChevronDown size={18} /></span>
      </button>
      {isOpen && (
        <div className="client-accordion-body">
          <div className="team-role-scope"><KeyRound size={17} /><span>{scope}</span></div>
          <div className="permission-grid team-permission-grid">
            {['View', 'Create', 'Edit', 'Approve'].map((item, index) => (
              <label key={item}><input defaultChecked={index < 3} type="checkbox" />{item}</label>
            ))}
          </div>
        </div>
      )}
    </article>
  )
}

function TeamPermissions() {
  const formRef = useRef(null)
  const navigate = useNavigate()
  const [openSection, setOpenSection] = useState('Partner')
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)

  const jumpToSection = (role, index) => {
    setOpenSection(role)
    window.requestAnimationFrame(() => document.getElementById(`permission-${index}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  const hasUnsavedChanges = () => {
    const form = formRef.current
    if (!form) return false
    return Array.from(form.elements).some((field) => field instanceof HTMLInputElement && field.checked !== field.defaultChecked)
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
    window.setTimeout(() => navigate(leaveTarget ?? '/team'), 650)
  }

  return (
    <section className="add-case-page add-case-page--clean add-case-entry-page add-case-reference-page team-form-page" aria-label="Team permissions workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, '/team')} to="/team"><ArrowLeft size={14} />Back to Team</Link>
          <h1>Permissions</h1>
          <p>Control what each role can view or change.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="TeamPermissions" />
        </div>
      </header>
      <nav className="add-case-progress team-form-progress" aria-label="Permissions progress">
        {roles.map(([role], index) => (
          <button className={openSection === role ? 'is-active' : ''} key={role} onClick={() => jumpToSection(role, index + 1)} type="button">
            <span>{index + 1}</span>
            <strong>{role}</strong>
            <small>{index === 0 ? 'In progress' : 'Not started'}</small>
          </button>
        ))}
      </nav>
      <section className="case-create-shell">
        <form aria-label="Role permission cards" className="case-create-form client-short-form" id="team-permissions-form" ref={formRef} onSubmit={(event) => { event.preventDefault(); setFlow('confirm') }}>
          {roles.map(([role, access, scope], index) => (
            <SectionCard access={access} index={index + 1} isOpen={openSection === role} key={role} onToggle={() => setOpenSection((current) => current === role ? '' : role)} role={role} scope={scope} />
          ))}
        </form>
      </section>
      <footer className="client-sticky-footer add-case-reference-footer">
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/team')} to="/team"><ArrowLeft size={15} />Back</Link>
        <span>
          <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/team')} to="/team">Cancel</Link>
          <button className="primary-button local-action-flow" form="team-permissions-form" type="submit"><Save size={16} />Save Permissions</button>
        </span>
      </footer>
      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation"><section className="action-modal" aria-label="Permissions action status" aria-modal="true" role="dialog">
          {flow === 'confirm' && <><div className="action-modal-heading"><span className="action-modal-icon"><CircleHelp size={21} /></span><div><strong>Save Permissions?</strong><p>Please confirm the permission changes before saving.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="primary-button local-action-flow" onClick={processAction} type="button">Save Permissions</button></div></>}
          {flow === 'saving' && <div className="action-modal-heading"><span className="action-modal-icon is-loading"><Loader2 size={21} /></span><div><strong>Saving Permissions...</strong><p>Please wait while Legal World saves permissions.</p></div><div className="action-loading-bar"><span /></div></div>}
          {flow === 'success' && <><div className="action-modal-heading"><span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span><div><strong>Permissions Saved Successfully</strong><p>The role permissions have been updated.</p></div></div><div className="action-modal-actions"><Link className="primary-button local-action-flow" to="/team">Go to Team</Link></div></>}
          {flow === 'leave' && <><div className="action-modal-heading"><span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span><div><strong>Unsaved Permissions</strong><p>You have unsaved permission changes.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="secondary-button local-action-flow" onClick={() => navigate(leaveTarget ?? '/team')} type="button">Leave Without Saving</button><button className="primary-button local-action-flow" onClick={saveAndLeave} type="button">Save & Leave</button></div></>}
        </section></div>
      )}
    </section>
  )
}

export default TeamPermissions
