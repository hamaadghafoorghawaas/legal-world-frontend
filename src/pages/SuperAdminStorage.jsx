import { useState } from 'react'
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  Ban,
  CheckCircle2,
  CircleHelp,
  CloudUpload,
  Download,
  Eye,
  Files,
  HardDrive,
  Loader2,
  LockKeyhole,
  Plus,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import ContentCard from '../components/ContentCard'
import PageHeader from '../components/PageHeader'
import { Badge, Toolbar } from '../components/UI'

const storageStats = [
  ['Total Storage', '9 TB', 'Platform capacity', '12%', 'blue', HardDrive],
  ['Storage Used', '2.8 TB', 'Across all tenants', '8%', 'teal', CloudUpload],
  ['Documents Stored', '1.28M', 'Files and evidence', '5%', 'purple', Files],
  ['Blocked Uploads', '14', 'Limit or security issue', '7%', 'orange', Ban],
]

const storageUsage = [
  ['Law Firm Storage', '2.1 TB', 'Organization tenants', Users],
  ['Individual Storage', '740 GB', 'Solo lawyers', HardDrive],
  ['Indexed Files', '1.01M', 'Ready for AI search', ShieldCheck],
  ['Archive Queue', '38 GB', 'Pending cleanup', Archive],
]

const tenantStorageRows = [
  ['Ahmad & Associates', 'Law Firm', 'Firm Growth', '500 GB', '286 GB', '214 GB', '1,42,000', 'Active'],
  ['Hamaad Legal Practice', 'Individual', 'Individual Pro', '50 GB', '18 GB', '32 GB', '8,420', 'Active'],
  ['Karachi Corporate Counsel', 'Law Firm', 'Enterprise', 'Custom', '1.1 TB', 'Custom', '4,10,000', 'Review'],
  ['Islamabad Legal Chamber', 'Law Firm', 'Firm Starter', '100 GB', '100 GB', '0', '31,800', 'Blocked'],
  ['Adv. Ayesha Noor', 'Individual', 'Individual Pro', '50 GB', '47 GB', '3 GB', '12,960', 'Warning'],
]

const documentHealthRows = [
  ['PDF Documents', '742K', '1.6 TB', 'Indexed', 'Ready'],
  ['Images & Scans', '318K', '820 GB', 'OCR', 'Review'],
  ['Word Documents', '156K', '290 GB', 'Indexed', 'Ready'],
  ['Audio Notes', '64K', '120 GB', 'Transcription', 'Processing'],
]

const storageActions = [
  ['Increase Limit', Plus],
  ['Reduce Limit', HardDrive],
  ['Block Uploads', Ban],
  ['Unblock Uploads', CheckCircle2],
  ['View Files', Eye],
  ['Reindex Documents', RefreshCw],
  ['Archive Old Files', Archive],
  ['Export Storage Report', Download],
]

const storageRules = [
  ['Upload Limit', 'Control maximum storage per plan and tenant.', HardDrive],
  ['Document Indexing', 'Run OCR and AI indexing for searchable files.', Files],
  ['Blocked Uploads', 'Stop uploads when storage or security limits are reached.', LockKeyhole],
  ['Archive Policy', 'Move old files into long-term storage rules.', Archive],
]

function getStatusTone(status) {
  if (status === 'Active' || status === 'Ready' || status === 'Indexed') return 'success'
  if (status === 'Blocked') return 'danger'
  if (status === 'Processing' || status === 'Review') return 'info'
  return 'warning'
}

function SuperAdminStorage() {
  const [flow, setFlow] = useState('idle')
  const [selectedAction, setSelectedAction] = useState('')
  const [selectedTenant, setSelectedTenant] = useState('')

  function openFlow(action, tenant = 'Ahmad & Associates') {
    setSelectedAction(action)
    setSelectedTenant(tenant)
    setFlow('confirm')
  }

  function processAction() {
    setFlow('saving')
    window.setTimeout(() => setFlow('success'), 650)
  }

  return (
    <section className="super-admin-storage-page super-admin-page" aria-label="Super Admin Storage">
      <PageHeader
        backLabel="Back to Super Admin"
        backTo="/super-admin"
        eyebrow="Storage Management"
        title="Storage"
        description="Manage tenant storage limits, document volume, upload blocks, indexing, archive rules, and storage reports."
        action={<button className="primary-button local-action-flow" onClick={() => openFlow('Increase Limit')} type="button"><Plus size={17} />Increase Limit</button>}
      />

      <section className="cases-stat-grid" aria-label="Storage summary">
        {storageStats.map(([label, value, detail, trend, tone, Icon]) => (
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

      <section className="super-admin-usage-grid" aria-label="Storage usage">
        {storageUsage.map(([label, value, detail, Icon]) => (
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

      <ContentCard title="Tenant Storage" description="Storage limits, used space, remaining space, files, and upload status.">
        <Toolbar
          placeholder="Search tenant, plan, storage status..."
          filters={[
            { label: 'Account Type', options: ['Law Firm', 'Individual'] },
            { label: 'Plan', options: ['Individual Pro', 'Firm Starter', 'Firm Growth', 'Enterprise'] },
            { label: 'Status', options: ['Active', 'Warning', 'Blocked', 'Review'] },
            { label: 'Usage', options: ['Under 50%', '50-80%', '80-100%', 'Over Limit'] },
          ]}
          actions={<button className="secondary-button local-action-flow" onClick={() => openFlow('Export Storage Report', 'All Tenants')} type="button"><Download size={16} />Export Report</button>}
        />
        <div className="data-table super-admin-storage-table" aria-label="Tenant storage table">
          <div className="data-row data-head"><span>Tenant</span><span>Type</span><span>Plan</span><span>Limit</span><span>Used</span><span>Remaining</span><span>Files</span><span>Status</span><span>Action</span></div>
          {tenantStorageRows.map(([tenant, type, plan, limit, used, remaining, files, status]) => (
            <div className="data-row" key={tenant}>
              <strong>{tenant}</strong>
              <span>{type}</span>
              <span>{plan}</span>
              <span>{limit}</span>
              <span>{used}</span>
              <span>{remaining}</span>
              <span>{files}</span>
              <Badge tone={getStatusTone(status)}>{status}</Badge>
              <div className="super-admin-row-actions">
                {storageActions.map(([action, Icon]) => (
                  <button aria-label={`${action} ${tenant}`} key={action} onClick={() => openFlow(action, tenant)} type="button">
                    <Icon size={15} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </ContentCard>

      <section className="super-admin-grid">
        <ContentCard title="Document Health" description="File types, size, indexing status, and processing state.">
          <div className="data-table super-admin-document-health-table" aria-label="Document health table">
            <div className="data-row data-head"><span>Category</span><span>Files</span><span>Size</span><span>Indexing</span><span>Status</span></div>
            {documentHealthRows.map(([category, files, size, indexing, status]) => (
              <div className="data-row" key={category}>
                <strong>{category}</strong>
                <span>{files}</span>
                <span>{size}</span>
                <Badge tone={getStatusTone(indexing)}>{indexing}</Badge>
                <Badge tone={getStatusTone(status)}>{status}</Badge>
              </div>
            ))}
          </div>
        </ContentCard>

        <ContentCard title="Storage Controls" description="Platform-level storage actions.">
          <div className="super-admin-role-grid">
            {storageRules.map(([title, detail, Icon]) => (
              <button className="local-action-flow" key={title} onClick={() => openFlow(title, 'Platform Rule')} type="button">
                <Icon size={18} />
                <span><strong>{title}</strong><small>{detail}</small></span>
              </button>
            ))}
          </div>
        </ContentCard>
      </section>

      <div className="client-sticky-footer">
        <Link className="secondary-button" to="/super-admin"><ArrowLeft size={16} />Back</Link>
        <button className="secondary-button local-action-flow" onClick={() => openFlow('Export Storage Report', 'All Tenants')} type="button"><Download size={16} />Export Report</button>
        <button className="primary-button local-action-flow" onClick={() => openFlow('Increase Limit')} type="button"><Plus size={16} />Increase Limit</button>
      </div>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Storage action" aria-modal="true" role="dialog">
            {flow === 'confirm' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><CircleHelp size={21} /></span>
                  <div>
                    <strong>{selectedAction}?</strong>
                    <p>Please confirm this storage action for {selectedTenant}.</p>
                  </div>
                </div>
                {(selectedAction === 'Block Uploads' || selectedAction === 'Reduce Limit' || selectedAction === 'Archive Old Files') && (
                  <div className="action-warning-box"><AlertTriangle size={17} />This action may affect uploads, document access, archive rules, or customer storage limits.</div>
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
                <div><strong>Processing...</strong><p>Please wait while Legal World updates this storage action.</p></div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div><strong>Action Completed Successfully</strong><p>The selected storage action has been completed and logged.</p></div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Back to Storage</button>
                  <button className="primary-button local-action-flow" onClick={() => setFlow('idle')} type="button">View Storage Report</button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </section>
  )
}

export default SuperAdminStorage
