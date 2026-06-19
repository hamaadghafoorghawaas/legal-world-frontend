import { AlarmClock, CalendarDays, ClipboardCheck, Gavel, Plus, TrendingUp } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import { ActionMenu, Badge, Tabs, Toolbar, ViewToggle } from '../../components/UI'

const hearings = [
  ['10:30', 'Sindh High Court', 'Khan v Federation', 'Arguments', 'Sara Malik', 'Awaiting call'],
  ['12:15', 'District Court', 'Estate of Rahman', 'Evidence', 'Bilal Noor', 'Documents ready'],
  ['14:00', 'Labor Court', 'Naveed Employment Claim', 'Order', 'Hina Shah', 'Follow up'],
  ['09:00', 'Sessions Court', 'John Doe v Police', 'Bail', 'Hina Shah', 'Ready'],
  ['11:45', 'Banking Court', 'Apex Textiles', 'Notice', 'Omar Raza', 'Pending'],
  ['13:30', 'Family Court', 'Rahman Family', 'Reconciliation', 'Sara Malik', 'Listed'],
]

const deadlines = [
  ['Appeal limitation', 'Khan v Federation', '07 Jun 2026', '8 days left', 'High'],
  ['Reply filing', 'Apex Textiles', '11 Jun 2026', '12 days left', 'Medium'],
  ['Evidence submission', 'Estate of Rahman', '03 Jun 2026', '4 days left', 'High'],
  ['Certified copy follow-up', 'John Doe v Police', '15 Jun 2026', '16 days left', 'Low'],
]

const stats = [
  ['Hearings Today', '7', 'Across 4 courts', '12%', 'blue', Gavel],
  ['Limitation Risks', '3', 'Due soon', '8%', 'teal', AlarmClock],
  ['Checklists', '11', 'Awaiting review', '5%', 'purple', ClipboardCheck],
  ['Deadlines', '19', 'Upcoming', '7%', 'orange', CalendarDays],
]

function CourtDeadlines() {
  const [viewMode, setViewMode] = useState('list')

  return (
    <section className="hearings-page" aria-label="Hearings and Calendar workspace">
      <PageHeader
        backLabel="Back to Dashboard"
        backTo="/dashboard"
        eyebrow="Hearings & Calendar"
        title="Hearings & Calendar"
        description="Manage court dates, cause list, deadlines, and filing checklists."
        action={
          <div className="toolbar-actions">
            <Link className="secondary-button" to="/court-deadlines/checklist"><ClipboardCheck size={17} />Checklist</Link>
            <Link className="secondary-button" to="/court-deadlines/deadline"><AlarmClock size={17} />Add Deadline</Link>
            <Link className="primary-button" to="/court-deadlines/new"><Plus size={17} />Add Hearing</Link>
          </div>
        }
      />

      <section className="cases-stat-grid" aria-label="Hearing summary">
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

      <ContentCard title="Cause List" description="Today's court appearances.">
        <Tabs tabs={['Today', 'This Week', 'Court Wise', 'Lawyer Wise', 'Outcomes']} />
        <Toolbar
          placeholder="Search court, judge, case, lawyer..."
          filters={[
            { label: 'Court', options: ['High Court', 'District Court', 'Sessions Court', 'Family Court', 'Banking Court'] },
            { label: 'Lawyer', options: ['Sara Malik', 'Hina Shah', 'Bilal Noor', 'Omar Raza'] },
            { label: 'Status', options: ['Awaiting call', 'Ready', 'Pending', 'Listed'] },
          ]}
          actions={<ViewToggle onChange={setViewMode} value={viewMode} />}
        />
        {viewMode === 'list' ? (
          <div className="data-table hearing-table" aria-label="Cause list table">
            <div className="data-row data-head"><span>Time</span><span>Court</span><span>Case</span><span>Purpose</span><span>Lawyer</span><span>Status</span><span>Action</span></div>
            {hearings.map(([time, court, matter, purpose, lawyer, status]) => (
              <div className="data-row" key={`${time}-${matter}`}>
                <strong>{time}</strong><span>{court}</span><span>{matter}</span><span>{purpose}</span><span>{lawyer}</span>
                <Badge tone="info">{status}</Badge>
                <ActionMenu items={['Open', 'Add Outcome', 'Set Next Date', 'Upload Order', 'Create Task']} />
              </div>
            ))}
          </div>
        ) : (
          <div className="module-grid-view" aria-label="Cause list grid">
            {hearings.map(([time, court, matter, purpose, lawyer, status]) => (
              <article className="module-grid-card" key={`${time}-${matter}`}>
                <div className="module-grid-card-head"><strong>{matter}</strong><ActionMenu items={['Open', 'Add Outcome', 'Set Next Date', 'Upload Order', 'Create Task']} /></div>
                <div className="module-grid-card-meta">
                  <span><b>Time</b>{time}</span><span><b>Court</b>{court}</span><span><b>Purpose</b>{purpose}</span><span><b>Lawyer</b>{lawyer}</span>
                  <span><b>Status</b><Badge tone="info">{status}</Badge></span>
                </div>
              </article>
            ))}
          </div>
        )}
      </ContentCard>

      <section className="hearings-lower-grid">
        <ContentCard title="Deadlines" description="Limitation, replies, evidence, and filing dates.">
          <div className="data-table deadline-table" aria-label="Deadline table">
            <div className="data-row data-head"><span>Deadline</span><span>Case</span><span>Date</span><span>Remaining</span><span>Risk</span><span>Action</span></div>
            {deadlines.map(([name, matter, date, remaining, risk]) => (
              <div className="data-row" key={name}>
                <strong>{name}</strong>
                <span>{matter}</span>
                <span>{date}</span>
                <span>{remaining}</span>
                <Badge tone={risk === 'High' ? 'danger' : risk === 'Low' ? 'success' : 'warning'}>{risk}</Badge>
                <ActionMenu items={['Open', 'Add Reminder', 'Assign Task', 'Mark Filed']} />
              </div>
            ))}
          </div>
        </ContentCard>

        <ContentCard title="Filing Checklist" description="Common Pakistan court filing items.">
          <div className="hearing-checklist-preview">
            {['Petition / application', 'Vakalatnama', 'Affidavit', 'Annexures', 'Court fee', 'Copies set'].map((item) => (
              <span key={item}>{item}</span>
            ))}
          </div>
          <Link className="primary-button" to="/court-deadlines/checklist">Open Checklist</Link>
        </ContentCard>
      </section>
    </section>
  )
}

export default CourtDeadlines
