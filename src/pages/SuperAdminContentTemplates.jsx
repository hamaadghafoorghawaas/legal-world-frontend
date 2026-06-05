import { useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CircleHelp,
  Copy,
  Download,
  Eye,
  FilePenLine,
  FileText,
  Languages,
  Loader2,
  Megaphone,
  Plus,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import ContentCard from '../components/ContentCard'
import PageHeader from '../components/PageHeader'
import { Badge, Toolbar } from '../components/UI'

const contentStats = [
  ['Templates', '128', 'Platform content library', '12%', 'blue', FileText],
  ['Legal Drafts', '54', 'Petitions, notices, replies', '8%', 'teal', FilePenLine],
  ['Languages', '3', 'English, Urdu, bilingual', '5%', 'purple', Languages],
  ['Pending Review', '9', 'Need approval', '7%', 'orange', AlertTriangle],
]

const contentUsage = [
  ['Invoice Templates', '12 active', 'Billing layouts', FileText],
  ['Notification Templates', '18 active', 'Emails and alerts', Megaphone],
  ['Legal Templates', '54 active', 'Drafting library', FilePenLine],
  ['Approved Content', '119 items', 'Ready to use', ShieldCheck],
]

const templateRows = [
  ['TPL-501', 'Legal Notice Template', 'Drafting', 'English', 'v2.1', 'Active', 'Approved'],
  ['TPL-502', 'Invoice Standard Layout', 'Billing', 'English', 'v1.8', 'Active', 'Approved'],
  ['TPL-503', 'Payment Reminder Email', 'Notifications', 'English', 'v1.4', 'Active', 'Approved'],
  ['TPL-504', 'Urdu Petition Template', 'Drafting', 'Urdu', 'v0.9', 'Review', 'Pending'],
  ['TPL-505', 'Client Portal Invite', 'Client Portal', 'Bilingual', 'v1.2', 'Active', 'Approved'],
]

const versionRows = [
  ['Legal Notice Template', 'v2.1', 'Sara Malik', 'Today', 'Approved'],
  ['Invoice Standard Layout', 'v1.8', 'Omar Raza', 'Yesterday', 'Approved'],
  ['Urdu Petition Template', 'v0.9', 'Hina Shah', '31 May 2026', 'Pending'],
  ['Security Notice', 'v1.1', 'Bilal Noor', '30 May 2026', 'Review'],
]

const templateActions = [
  ['Preview Template', Eye],
  ['Edit Template', FilePenLine],
  ['Duplicate Template', Copy],
  ['Publish Version', CheckCircle2],
  ['Archive Template', RefreshCw],
  ['Export Template', Download],
]

const contentControls = [
  ['Create Template', 'Add a new legal, invoice, or notification template.', Plus],
  ['Review Drafts', 'Check pending content before publishing.', AlertTriangle],
  ['Publish Version', 'Approve a template version for customer use.', CheckCircle2],
  ['Export Library', 'Download content and template inventory.', Download],
]

function getTone(value) {
  if (value === 'Active' || value === 'Approved') return 'success'
  if (value === 'Pending') return 'danger'
  if (value === 'Review') return 'info'
  return 'warning'
}

function SuperAdminContentTemplates() {
  const [flow, setFlow] = useState('idle')
  const [selectedAction, setSelectedAction] = useState('')
  const [selectedTemplate, setSelectedTemplate] = useState('')

  function openFlow(action, template = 'TPL-501') {
    setSelectedAction(action)
    setSelectedTemplate(template)
    setFlow('confirm')
  }

  function processAction() {
    setFlow('saving')
    window.setTimeout(() => setFlow('success'), 650)
  }

  return (
    <section className="super-admin-content-page super-admin-page" aria-label="Super Admin Content and Templates">
      <PageHeader
        backLabel="Back to Super Admin"
        backTo="/super-admin"
        eyebrow="Content Library"
        title="Content & Templates"
        description="Manage legal templates, invoice templates, notification templates, system content, versions, approvals, and publishing."
        action={<button className="primary-button local-action-flow" onClick={() => openFlow('Create Template', 'New Template')} type="button"><Plus size={17} />Create Template</button>}
      />

      <section className="cases-stat-grid" aria-label="Content template summary">
        {contentStats.map(([label, value, detail, trend, tone, Icon]) => (
          <article className={`cases-stat cases-stat-${tone}`} key={label}>
            <div className="cases-stat-icon"><Icon size={25} /></div>
            <span className="cases-stat-trend">+ {trend}</span>
            <p>{label}</p>
            <strong>{value}</strong>
            <small>{detail}</small>
            <Icon className="cases-stat-watermark" size={92} strokeWidth={1.1} />
          </article>
        ))}
      </section>

      <section className="super-admin-usage-grid" aria-label="Content usage">
        {contentUsage.map(([label, value, detail, Icon]) => (
          <article className="super-admin-usage-card" key={label}>
            <span><Icon size={18} /></span>
            <div>
              <p>{label}</p>
              <strong>{value}</strong>
              <small>{detail}</small>
            </div>
          </article>
        ))}
      </section>

      <ContentCard title="Template Library" description="Templates, module, language, version, status, and approval state.">
        <Toolbar
          placeholder="Search template, module, language, status..."
          filters={[
            { label: 'Module', options: ['Drafting', 'Billing', 'Notifications', 'Client Portal'] },
            { label: 'Language', options: ['English', 'Urdu', 'Bilingual'] },
            { label: 'Status', options: ['Active', 'Review', 'Archived'] },
            { label: 'Approval', options: ['Approved', 'Pending'] },
          ]}
          actions={<button className="secondary-button local-action-flow" onClick={() => openFlow('Export Library', 'All Templates')} type="button"><Download size={16} />Export Library</button>}
        />
        <div className="data-table super-admin-template-library-table" aria-label="Template library table">
          <div className="data-row data-head"><span>ID</span><span>Template</span><span>Module</span><span>Language</span><span>Version</span><span>Status</span><span>Approval</span><span>Action</span></div>
          {templateRows.map(([id, template, module, language, version, status, approval]) => (
            <div className="data-row" key={id}>
              <strong>{id}</strong>
              <span>{template}</span>
              <span>{module}</span>
              <span>{language}</span>
              <span>{version}</span>
              <Badge tone={getTone(status)}>{status}</Badge>
              <Badge tone={getTone(approval)}>{approval}</Badge>
              <div className="super-admin-row-actions">
                {templateActions.map(([action, Icon]) => (
                  <button aria-label={`${action} ${id}`} key={action} onClick={() => openFlow(action, id)} type="button">
                    <Icon size={15} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </ContentCard>

      <section className="super-admin-grid">
        <ContentCard title="Version Review" description="Recent template versions and approval status.">
          <div className="data-table super-admin-template-version-table" aria-label="Template version table">
            <div className="data-row data-head"><span>Template</span><span>Version</span><span>Owner</span><span>Updated</span><span>Status</span></div>
            {versionRows.map(([template, version, owner, updated, status]) => (
              <div className="data-row" key={`${template}-${version}`}>
                <strong>{template}</strong>
                <span>{version}</span>
                <span>{owner}</span>
                <span>{updated}</span>
                <Badge tone={getTone(status)}>{status}</Badge>
              </div>
            ))}
          </div>
        </ContentCard>

        <ContentCard title="Content Controls" description="Common content and publishing actions.">
          <div className="super-admin-role-grid">
            {contentControls.map(([title, detail, Icon]) => (
              <button className="local-action-flow" key={title} onClick={() => openFlow(title, 'Template Library')} type="button">
                <Icon size={18} />
                <span><strong>{title}</strong><small>{detail}</small></span>
              </button>
            ))}
          </div>
        </ContentCard>
      </section>

      <div className="client-sticky-footer">
        <Link className="secondary-button" to="/super-admin"><ArrowLeft size={16} />Back</Link>
        <button className="secondary-button local-action-flow" onClick={() => openFlow('Export Library', 'All Templates')} type="button"><Download size={16} />Export Library</button>
        <button className="primary-button local-action-flow" onClick={() => openFlow('Create Template', 'New Template')} type="button"><Plus size={16} />Create Template</button>
      </div>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Content template action" aria-modal="true" role="dialog">
            {flow === 'confirm' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><CircleHelp size={21} /></span>
                  <div>
                    <strong>{selectedAction}?</strong>
                    <p>Please confirm this content and template action for {selectedTemplate}.</p>
                  </div>
                </div>
                {(selectedAction === 'Publish Version' || selectedAction === 'Archive Template') && (
                  <div className="action-warning-box"><AlertTriangle size={17} />This action may affect templates visible to Legal World customers.</div>
                )}
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Cancel</button>
                  <button className="primary-button local-action-flow" onClick={processAction} type="button">Continue</button>
                </div>
              </>
            )}
            {flow === 'saving' && (
              <div className="action-modal-heading">
                <span className="action-modal-icon is-loading"><Loader2 size={21} /></span>
                <div><strong>Processing...</strong><p>Please wait while Legal World updates this content action.</p></div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div><strong>Action Completed Successfully</strong><p>The selected content and template action has been completed and logged.</p></div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Back to Templates</button>
                  <button className="primary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Preview Template</button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </section>
  )
}

export default SuperAdminContentTemplates
