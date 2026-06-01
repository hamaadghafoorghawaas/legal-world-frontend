import { ArrowLeft, ArrowRight, BriefcaseBusiness, CalendarDays, CheckCheck, ClipboardCheck, Gavel, MessageSquareText, Plus, TrendingUp } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import ContentCard from '../components/ContentCard'
import PageHeader from '../components/PageHeader'
import { ActionMenu, Badge, Tabs, Toolbar, ViewToggle } from '../components/UI'

const cases = [
  ['Khan v Federation', 'Ahmed Khan', 'Constitutional', 'Sindh High Court', 'CP-148/2026', '03 Jun 2026', 'Under Hearing', 'Sara Malik'],
  ['Apex Textiles Pvt Ltd', 'Apex Textiles', 'Corporate', 'SECP Tribunal', 'ADV-22/2026', '12 Jun 2026', 'Drafting', 'Omar Raza'],
  ['Naveed Employment Claim', 'Naveed Ali', 'Labor', 'Labor Court', 'LC-887/2025', '18 Jun 2026', 'Awaiting Order', 'Hina Shah'],
  ['Estate of Rahman', 'Rahman Family', 'Civil', 'District Court', 'CS-310/2024', '25 Jun 2026', 'Filed', 'Bilal Noor'],
  ['State v Imran Ahmad', 'State', 'Criminal', 'Sessions Court', 'SC-440/2025', '05 Jul 2026', 'Investigation', 'Ahmad Khan'],
  ['Zara Retail Pvt Ltd', 'Zara Retail', 'Corporate', 'High Court', 'CP-221/2026', '10 Jul 2026', 'Under Hearing', 'Sara Malik'],
  ['M/s Builders Dispute', 'M/s Builders', 'Civil', 'District Court', 'CS-199/2025', '15 Jul 2026', 'Evidence', 'Omar Raza'],
  ['John Doe v Police', 'John Doe', 'Criminal', 'Sessions Court', 'SC-512/2025', '20 Jul 2026', 'Bail Hearing', 'Hina Shah'],
]

const filters = [
  { label: 'Status', options: ['New', 'Drafting', 'Filed', 'Under Hearing', 'Awaiting Order'] },
  { label: 'Case Type', options: ['Civil', 'Criminal', 'Family', 'Property', 'Corporate', 'Tax'] },
  { label: 'Court', options: ['High Court', 'District Court', 'Tribunal'] },
]

const stats = [
  ['Total Cases', '148', 'All your cases', '12%', 'blue', BriefcaseBusiness],
  ['Active Matters', '62', 'Open and ongoing', '8%', 'teal', Gavel],
  ['Hearings', '11', 'Next 14 days', '5%', 'purple', CalendarDays],
  ['Tasks', '37', 'Pending tasks', '7%', 'orange', ClipboardCheck],
]

const statusTone = {
  'Under Hearing': 'warning',
  Drafting: 'info',
  'Awaiting Order': 'purple',
  Filed: 'success',
  Investigation: 'info',
  Evidence: 'success',
  'Bail Hearing': 'purple',
}

function Cases() {
  const [viewMode, setViewMode] = useState('list')

  return (
    <section className="cases-page" aria-label="Case Management workspace">
      <PageHeader
        backLabel="Back to Dashboard"
        backTo="/dashboard"
        eyebrow="Case workspace"
        title="Case Management"
        description="Track cases, hearings, status, and lawyers."
        action={
          <div className="toolbar-actions">
            <Link className="secondary-button" state={{ source: 'case', preserveListState: true }} to="/communications"><MessageSquareText size={17} />Notes</Link>
            <Link className="secondary-button" to="/approvals"><CheckCheck size={17} />Approvals</Link>
            <Link className="primary-button" to="/cases/new"><Plus size={17} />Add New Case</Link>
          </div>
        }
      />

      <section className="cases-stat-grid" aria-label="Case summary">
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

      <ContentCard title="Case list" description="Search and manage matters.">
        <Tabs tabs={['All', 'My Cases', 'Active', 'Closed']} />
        <Toolbar
          placeholder="Search case, client, court, FIR..."
          filters={filters}
          actions={<ViewToggle onChange={setViewMode} value={viewMode} />}
        />
        <div className="pipeline" aria-label="Case stages">
          {['All', 'Under Hearing', 'Drafting', 'Awaiting Order', 'Filed', 'Closed'].map((stage) => <span key={stage}>{stage}</span>)}
        </div>
        {viewMode === 'list' ? (
          <div className="data-table case-table" aria-label="Case list table">
            <div className="data-row data-head">
              <span>Case Title</span>
              <span>Client</span>
              <span>Type</span>
              <span>Court</span>
              <span>Case No.</span>
              <span>Next Hearing</span>
              <span>Status</span>
              <span>Lawyer</span>
              <span>Action</span>
            </div>
            {cases.map(([title, client, type, court, number, hearing, status, lawyer]) => (
              <div className="data-row" key={title}>
                <strong>{title}</strong>
                <span>{client}</span>
                <span>{type}</span>
                <span>{court}</span>
                <span>{number}</span>
                <span>{hearing}</span>
                <Badge tone={statusTone[status] || 'neutral'}>{status}</Badge>
                <span>{lawyer}</span>
                <ActionMenu items={['Open', 'Edit', 'Archive']} />
              </div>
            ))}
          </div>
        ) : (
          <div className="case-grid-view" aria-label="Case grid">
            {cases.map(([title, client, type, court, number, hearing, status, lawyer]) => (
              <article className="case-grid-card" key={title}>
                <div className="case-grid-card-head">
                  <div>
                    <strong>{title}</strong>
                    <span>{client}</span>
                  </div>
                  <ActionMenu items={['Open', 'Edit', 'Archive']} />
                </div>
                <div className="case-grid-card-meta">
                  <span><b>Type</b>{type}</span>
                  <span><b>Court</b>{court}</span>
                  <span><b>Case No.</b>{number}</span>
                  <span><b>Next Hearing</b>{hearing}</span>
                  <span><b>Lawyer</b>{lawyer}</span>
                  <span><b>Status</b><Badge tone={statusTone[status] || 'neutral'}>{status}</Badge></span>
                </div>
              </article>
            ))}
          </div>
        )}
        <div className="cases-table-footer">
          <span>Showing 1 to 8 of 148 cases</span>
          <div className="cases-pagination" aria-label="Case list pages">
            <button aria-label="Previous page" type="button"><ArrowLeft aria-hidden="true" size={15} /></button>
            <button className="is-active" type="button">1</button>
            <button type="button">2</button>
            <button type="button">3</button>
            <button type="button">...</button>
            <button type="button">18</button>
            <button aria-label="Next page" type="button"><ArrowRight aria-hidden="true" size={15} /></button>
          </div>
        </div>
      </ContentCard>
    </section>
  )
}

export default Cases
