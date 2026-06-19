import { BadgeDollarSign, BriefcaseBusiness, CalendarDays, ChartNoAxesCombined, ClipboardCheck, TrendingUp, UsersRound } from 'lucide-react'
import { useState } from 'react'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import { Badge, Tabs, Toolbar, ViewToggle } from '../../components/UI'

const stats = [
  ['Revenue', 'PKR 9.8M', 'This month', '14%', 'blue', BadgeDollarSign],
  ['Open Cases', '148', '62 active', '12%', 'teal', BriefcaseBusiness],
  ['Hearings', '41', 'Next 30 days', '5%', 'purple', CalendarDays],
  ['New Clients', '18', 'This month', '9%', 'orange', UsersRound],
]

const rows = [
  ['Case Work', '148 matters', '62 active', 'Stable'],
  ['Billing', 'PKR 8.1M due', '12 overdue', 'Needs follow-up'],
  ['Tasks', '37 pending', '9 urgent', 'Attention'],
  ['Clients', '18 new', '4 corporate', 'Good'],
  ['Hearings', '41 upcoming', '7 today', 'Ready'],
  ['Documents', '1,019 indexed', '11 pending', 'Review'],
]

const toneMap = {
  Stable: 'success',
  Good: 'success',
  Ready: 'success',
  Review: 'info',
  'Needs follow-up': 'warning',
  Attention: 'warning',
}

function PartnerReports() {
  const [viewMode, setViewMode] = useState('list')

  return (
    <section className="firm-reports-page" aria-label="Firm Reports workspace">
      <PageHeader
        backLabel="Back to Dashboard"
        backTo="/dashboard"
        eyebrow="Firm Reports"
        title="Firm Reports"
        description="One simple view of cases, clients, billing, hearings, tasks, and documents."
        action={<button className="primary-button" type="button"><ChartNoAxesCombined size={17} />Export Report</button>}
      />

      <section className="cases-stat-grid" aria-label="Firm report summary">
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

      <ContentCard title="Firm Overview" description="High-level health of the practice.">
        <Tabs tabs={['Overview', 'Cases', 'Billing', 'Clients', 'Team']} />
        <Toolbar
          placeholder="Search report, module, client, lawyer..."
          filters={[
            { label: 'Period', options: ['This month', 'Quarter', 'Year'] },
            { label: 'Office', options: ['All offices', 'Karachi', 'Lahore', 'Islamabad'] },
          ]}
          actions={<ViewToggle onChange={setViewMode} value={viewMode} />}
        />
        {viewMode === 'list' ? (
          <div className="data-table firm-report-table" aria-label="Firm overview table">
            <div className="data-row data-head"><span>Area</span><span>Main Figure</span><span>Needs Attention</span><span>Status</span></div>
            {rows.map(([area, main, attention, status]) => (
              <div className="data-row" key={area}>
                <strong>{area}</strong><span>{main}</span><span>{attention}</span><Badge tone={toneMap[status]}>{status}</Badge>
              </div>
            ))}
          </div>
        ) : (
          <div className="module-grid-view" aria-label="Firm overview grid">
            {rows.map(([area, main, attention, status]) => (
              <article className="module-grid-card" key={area}>
                <div className="module-grid-card-head"><strong>{area}</strong><Badge tone={toneMap[status]}>{status}</Badge></div>
                <div className="module-grid-card-meta">
                  <span><b>Main Figure</b>{main}</span><span><b>Needs Attention</b>{attention}</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </ContentCard>

      <section className="firm-report-grid">
        <ContentCard title="Workload" description="Quick team balance.">
          <div className="firm-mini-list">
            <div><ClipboardCheck size={17} /><span>Sara Malik</span><strong>22 active items</strong></div>
            <div><ClipboardCheck size={17} /><span>Omar Raza</span><strong>18 active items</strong></div>
            <div><ClipboardCheck size={17} /><span>Hina Shah</span><strong>16 active items</strong></div>
          </div>
        </ContentCard>
        <ContentCard title="Cash Position" description="Billing collection summary.">
          <div className="firm-mini-list">
            <div><BadgeDollarSign size={17} /><span>Collected</span><strong>PKR 3.4M</strong></div>
            <div><BadgeDollarSign size={17} /><span>Outstanding</span><strong>PKR 8.1M</strong></div>
            <div><BadgeDollarSign size={17} /><span>Overdue</span><strong>PKR 2.8M</strong></div>
          </div>
        </ContentCard>
      </section>
    </section>
  )
}

export default PartnerReports
