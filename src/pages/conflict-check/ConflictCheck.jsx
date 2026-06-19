import { AlertTriangle, CheckCircle2, ScanSearch, ShieldAlert, TrendingUp } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import { ActionMenu, Badge, Toolbar, ViewToggle } from '../../components/UI'

const checks = [
  ['CC-2026-018', 'Horizon Builders', 'Ahmed Khan', 'Property', 'Medium Risk', 'Sara Malik', 'Review'],
  ['CC-2026-019', 'Apex Textiles', 'Nova Suppliers', 'Corporate', 'Clear', 'Omar Raza', 'Approved'],
  ['CC-2026-020', 'Rahman Family', 'City Bank', 'Estate', 'High Risk', 'Hina Shah', 'Partner Review'],
  ['CC-2026-021', 'Zara Retail', 'Old Vendor', 'Commercial', 'Clear', 'Ahmad Khan', 'Approved'],
  ['CC-2026-022', 'John Doe', 'Police Station', 'Criminal', 'Medium Risk', 'Sara Malik', 'Review'],
  ['CC-2026-023', 'M/s Builders', 'Rahman Family', 'Property', 'High Risk', 'Omar Raza', 'Hold'],
]

const stats = [
  ['Checks', '42', 'This month', '12%', 'blue', ScanSearch],
  ['Clear', '31', 'No issue', '8%', 'teal', CheckCircle2],
  ['Review', '8', 'Needs lawyer', '5%', 'purple', AlertTriangle],
  ['High Risk', '3', 'Partner approval', '2%', 'orange', ShieldAlert],
]

function ConflictCheck() {
  const [viewMode, setViewMode] = useState('list')

  return (
    <section className="conflict-page" aria-label="Conflict Check workspace">
      <PageHeader
        backLabel="Back to Cases"
        backTo="/cases"
        eyebrow="Conflict Check"
        title="Conflict Check"
        description="Check parties before accepting a client or case."
        action={<Link className="primary-button" to="/conflict-check/run"><ScanSearch size={17} />Run Check</Link>}
      />

      <section className="cases-stat-grid" aria-label="Conflict check summary">
        {stats.map(([label, value, detail, trend, tone, Icon]) => (
          <article className={`cases-stat cases-stat-${tone}`} key={label}>
            <div className="cases-stat-icon"><Icon aria-hidden="true" size={25} /></div>
            <span className="cases-stat-trend"><TrendingUp aria-hidden="true" size={14} />{trend}</span>
            <p>{label}</p>
            <strong>{value}</strong>
            <small>{detail}</small>
            <Icon aria-hidden="true" className="cases-stat-watermark" size={92} strokeWidth={1.1} />
          </article>
        ))}
      </section>

      <ContentCard title="Conflict Register" description="Review previous checks and decisions.">
        <Toolbar
          placeholder="Search client, opposing party, CNIC, NTN..."
          filters={[
            { label: 'Risk', options: ['Clear', 'Medium Risk', 'High Risk'] },
            { label: 'Matter Type', options: ['Civil', 'Criminal', 'Corporate', 'Family', 'Property'] },
            { label: 'Decision', options: ['Approved', 'Review', 'Hold'] },
          ]}
          actions={<ViewToggle onChange={setViewMode} value={viewMode} />}
        />
        {viewMode === 'list' ? (
          <div className="data-table conflict-table" aria-label="Conflict register table">
            <div className="data-row data-head">
              <span>Check ID</span><span>Client</span><span>Opposing Party</span><span>Matter</span><span>Risk</span><span>Reviewer</span><span>Decision</span><span>Action</span>
            </div>
            {checks.map(([id, client, opposing, matter, risk, reviewer, decision]) => (
              <div className="data-row" key={id}>
                <strong>{id}</strong><span>{client}</span><span>{opposing}</span><span>{matter}</span>
                <Badge tone={risk === 'Clear' ? 'success' : risk === 'High Risk' ? 'danger' : 'warning'}>{risk}</Badge>
                <span>{reviewer}</span><span>{decision}</span>
                <ActionMenu items={['Open', 'Assign Reviewer', 'Approve', 'Decline', 'Export PDF']} />
              </div>
            ))}
          </div>
        ) : (
          <div className="module-grid-view" aria-label="Conflict check grid">
            {checks.map(([id, client, opposing, matter, risk, reviewer, decision]) => (
              <article className="module-grid-card" key={id}>
                <div className="module-grid-card-head"><strong>{id}</strong><ActionMenu items={['Open', 'Assign Reviewer', 'Approve', 'Decline', 'Export PDF']} /></div>
                <div className="module-grid-card-meta">
                  <span><b>Client</b>{client}</span><span><b>Opposing Party</b>{opposing}</span><span><b>Matter</b>{matter}</span>
                  <span><b>Risk</b><Badge tone={risk === 'Clear' ? 'success' : risk === 'High Risk' ? 'danger' : 'warning'}>{risk}</Badge></span>
                  <span><b>Reviewer</b>{reviewer}</span><span><b>Decision</b>{decision}</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </ContentCard>
    </section>
  )
}

export default ConflictCheck
