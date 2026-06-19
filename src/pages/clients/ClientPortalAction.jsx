import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  KeyRound,
  LockKeyhole,
  MessageSquareText,
  Save,
  Send,
  ShieldCheck,
  UserRoundCog,
  UserX,
  Loader2,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Badge } from '../../components/UI'
import WatchGuide from '../../components/WatchGuide'

const configs = {
  invite: {
    icon: Send,
    title: 'Invite Client',
    intro: 'Send secure portal access for one client and matter.',
    primary: 'Send Invite',
  },
  view: {
    icon: ShieldCheck,
    title: 'Portal View',
    intro: 'Preview what the client can safely see.',
    primary: 'Open Secure Preview',
  },
  access: {
    icon: UserRoundCog,
    title: 'Edit Access',
    intro: 'Update client portal permissions for this matter.',
    primary: 'Save Changes',
  },
  reset: {
    icon: KeyRound,
    title: 'Reset 2FA',
    intro: 'Reset client verification for the next login.',
    primary: 'Reset 2FA',
  },
  suspend: {
    icon: UserX,
    title: 'Suspend Access',
    intro: 'Temporarily stop client portal access.',
    primary: 'Suspend Access',
  },
}

const permissionOptions = [
  'Case updates',
  'Documents',
  'Invoices',
  'Payments',
  'Secure messages',
  'Hearings',
  'Approvals',
  'Ledger',
  'Download files',
  'Upload documents',
]

const recentActivity = [
  ['Invoice LW-2026-042 viewed', 'Today', 'Active'],
  ['Affidavit uploaded by client', 'Yesterday', 'Review'],
  ['Message sent to case team', '28 May 2026', 'Done'],
]

function PortalSection({ id, icon: Icon, title, description, status, isOpen, onToggle, children }) {
  return (
    <section className={`case-card client-accordion add-case-ref-accordion portal-action-card ${isOpen ? 'is-open' : ''}`} id={id}>
      <button aria-expanded={isOpen} className="client-accordion-head" onClick={onToggle} type="button">
        <span className="case-card-title">
          <span><Icon size={18} /></span>
          <div>
            <h2>{title}</h2>
            <p>{description}</p>
          </div>
        </span>
        <span className="add-case-section-actions">
          <small className={status === 'In progress' ? 'is-active' : ''}>{status}</small>
          <ChevronDown size={18} />
        </span>
      </button>
      {isOpen && <div className="client-accordion-body">{children}</div>}
    </section>
  )
}

function ClientPortalAction({ mode }) {
  const navigate = useNavigate()
  const config = configs[mode] ?? configs.invite
  const Icon = config.icon
  const isView = mode === 'view'
  const isReset = mode === 'reset'
  const isSuspend = mode === 'suspend'
  const steps = ['Client & Matter', 'Portal Access', isView ? 'Client Preview' : 'Security', 'Review']
  const [openSection, setOpenSection] = useState('portal-action-0')
  const [flow, setFlow] = useState('idle')

  const toggleSection = (target) => {
    setOpenSection((current) => (current === target ? '' : target))
  }

  const jumpToSection = (target) => {
    setOpenSection(target)
    document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    setFlow('saving')
    window.setTimeout(() => {
      const audit = {
        action: config.primary,
        mode,
        client: 'Ahmed Khan',
        matter: 'Khan v Federation',
        at: new Date().toISOString(),
      }
      window.localStorage.setItem('legal-world-client-portal-action', JSON.stringify(audit))
      setFlow('success')
    }, 700)
  }

  return (
    <section className="add-case-page add-case-page--clean add-case-entry-page add-case-reference-page client-portal-action-page" aria-label={`${config.title} workspace`}>
      <header className="add-case-header">
        <div>
          <Link className="add-case-back" to="/client-portal"><ArrowLeft size={14} />Back to Client Portal</Link>
          <h1>{config.title}</h1>
          <p>{config.intro}</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="ClientPortalAction" />
          <Link className="secondary-button" to="/client-portal">Cancel</Link>
          <button className="primary-button local-action-flow" form="client-portal-action-form" type="submit">{config.primary} <ArrowRight size={16} /></button>
        </div>
      </header>

      <nav className="add-case-progress client-portal-progress" aria-label={`${config.title} progress`}>
        {steps.map((step, index) => (
          <button className={index === 0 ? 'is-active' : ''} key={step} onClick={() => jumpToSection(`portal-action-${index}`)} type="button">
            <span>{index + 1}</span>
            <strong>{step}</strong>
            <small>{index === 0 ? 'In progress' : 'Not started'}</small>
          </button>
        ))}
      </nav>

      <form aria-label={`${config.title} form`} className="case-create-form client-short-form client-portal-action-grid" id="client-portal-action-form" onSubmit={handleSubmit}>
        <PortalSection
          description="Select who this portal action applies to."
          icon={Icon}
          id="portal-action-0"
          isOpen={openSection === 'portal-action-0'}
          onToggle={() => toggleSection('portal-action-0')}
          status="In progress"
          title="1. Client & Matter"
        >
          <div className="form-grid case-form-grid">
            <label>
              <span>Client *</span>
              <select defaultValue="Ahmed Khan">
                <option>Ahmed Khan</option>
                <option>Apex Textiles</option>
                <option>Rahman Family</option>
              </select>
            </label>
            <label>
              <span>Linked Case *</span>
              <select defaultValue="Khan v Federation">
                <option>Khan v Federation</option>
                <option>Corporate Advisory</option>
                <option>Estate of Rahman</option>
              </select>
            </label>
            <label>
              <span>Email *</span>
              <input defaultValue="client@example.com" placeholder="client@example.com" type="email" />
            </label>
            <label>
              <span>Phone</span>
              <input defaultValue="+92 300 1234567" placeholder="+92 300 1234567" />
            </label>
          </div>
        </PortalSection>

        <PortalSection
          description="Keep only useful client permissions enabled."
          icon={LockKeyhole}
          id="portal-action-1"
          isOpen={openSection === 'portal-action-1'}
          onToggle={() => toggleSection('portal-action-1')}
          status="Not started"
          title="2. Portal Access"
        >
          <div className="client-portal-presets">
            <button className="case-purple-button" type="button">Basic Access</button>
            <button className="secondary-button" type="button">Billing Access</button>
            <button className="secondary-button" type="button">Full Access</button>
          </div>
          <div className="option-grid">
            {permissionOptions.map((option, index) => (
              <label key={option}><input type="checkbox" defaultChecked={index < 5} disabled={isReset || isSuspend} />{option}</label>
            ))}
          </div>
        </PortalSection>

        {isView ? (
          <PortalSection
            description="Client-facing information only."
            icon={MessageSquareText}
            id="portal-action-2"
            isOpen={openSection === 'portal-action-2'}
            onToggle={() => toggleSection('portal-action-2')}
            status="Not started"
            title="3. Client Preview"
          >
            <div className="detail-grid">
              <div><span>Status</span><strong>Active Portal</strong></div>
              <div><span>Next Hearing</span><strong>03 Jun 2026</strong></div>
              <div><span>Visible Documents</span><strong>12 files</strong></div>
              <div><span>Open Invoices</span><strong>PKR 400,000</strong></div>
            </div>
            <div className="data-table upload-table briefcase-upload-table">
              <div className="data-row data-head"><span>Activity</span><span>Date</span><span>Status</span></div>
              {recentActivity.map(([activity, date, status]) => (
                <div className="data-row" key={activity}>
                  <strong>{activity}</strong>
                  <span>{date}</span>
                  <Badge tone={status === 'Review' ? 'warning' : 'success'}>{status}</Badge>
                </div>
              ))}
            </div>
          </PortalSection>
        ) : (
          <PortalSection
            description="Verification and expiry settings."
            icon={ShieldCheck}
            id="portal-action-2"
            isOpen={openSection === 'portal-action-2'}
            onToggle={() => toggleSection('portal-action-2')}
            status="Not started"
            title="3. Security"
          >
            <div className="option-grid">
              <label><input type="checkbox" defaultChecked disabled={isSuspend} />Enable 2FA</label>
              <label><input type="checkbox" defaultChecked disabled={isSuspend} />Require password setup</label>
              <label><input type="checkbox" defaultChecked disabled={isReset} />Allow file upload</label>
              <label><input type="checkbox" defaultChecked disabled={isReset} />Allow secure messages</label>
            </div>
            <div className="form-grid case-form-grid">
              <label>
                <span>Invite Expiry</span>
                <select defaultValue="7 days" disabled={isReset || isSuspend}>
                  <option>24 hours</option>
                  <option>3 days</option>
                  <option>7 days</option>
                </select>
              </label>
              <label>
                <span>Status After Action</span>
                <select defaultValue={isSuspend ? 'Suspended' : isReset ? '2FA reset required' : 'Pending'}>
                  <option>Pending</option>
                  <option>Active</option>
                  <option>2FA reset required</option>
                  <option>Suspended</option>
                </select>
              </label>
            </div>
          </PortalSection>
        )}

        <PortalSection
          description="Confirm before saving."
          icon={CheckCircle2}
          id="portal-action-3"
          isOpen={openSection === 'portal-action-3'}
          onToggle={() => toggleSection('portal-action-3')}
          status="Not started"
          title="4. Review"
        >
          <div className="detail-grid">
            <div><span>Client</span><strong>Ahmed Khan</strong></div>
            <div><span>Case</span><strong>Khan v Federation</strong></div>
            <div><span>Access</span><strong>Documents, invoices, updates</strong></div>
            <div><span>Security</span><strong>{isReset ? 'Reset 2FA on next login' : isSuspend ? 'Suspend portal login' : '2FA enabled'}</strong></div>
          </div>
          <label className="case-final-notes">
            <span>Internal Note</span>
            <textarea placeholder="Optional note for firm audit..." rows="3" />
          </label>
        </PortalSection>
      </form>

      <footer className="client-sticky-footer add-case-reference-footer">
        <span>
          <Link className="secondary-button" to="/client-portal">Cancel</Link>
          <button className="primary-button local-action-flow" form="client-portal-action-form" type="submit"><Save size={16} />{config.primary}</button>
        </span>
      </footer>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label={`${config.title} result`} aria-modal="true" role="dialog">
            {flow === 'saving' ? (
              <div className="action-modal-heading">
                <span className="action-modal-icon is-loading"><Loader2 size={21} /></span>
                <div><strong>Saving Portal Update</strong><p>Legal World is applying this client portal change.</p></div>
                <div className="action-loading-bar"><span /></div>
              </div>
            ) : (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div><strong>{config.primary} Completed</strong><p>The client portal record has been updated and logged locally.</p></div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button" onClick={() => setFlow('idle')} type="button">Continue Editing</button>
                  <button className="primary-button" onClick={() => navigate('/client-portal')} type="button">Back to Client Portal</button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </section>
  )
}

export default ClientPortalAction
