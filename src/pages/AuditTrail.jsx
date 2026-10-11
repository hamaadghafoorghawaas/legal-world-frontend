import { Download, Eye, FileClock, KeyRound, ShieldCheck } from 'lucide-react'
import ContentCard from '../components/ContentCard'
import PageHeader from '../components/PageHeader'
import StatCard from '../components/StatCard'
import { ActionMenu, Badge, Toolbar } from '../components/UI'

const logs = [
  // ['10:42', 'Sara Malik', 'Viewed case workspace', 'Khan v Federation', 'Low', '192.168.1.24'],
  // ['10:31', 'Omar Raza', 'Downloaded evidence bundle', 'Naveed Employment Claim', 'Medium', '192.168.1.41'],
  // ['09:55', 'Admin', 'Changed billing permission', 'Bilal Noor', 'High', '192.168.1.10'],
  // ['09:22', 'Lex AI', 'Generated case summary', 'Estate of Rahman', 'Low', 'System'],
]

function AuditTrail() {
  return (
    <>
      <PageHeader
        backLabel="Back to Settings"
        backTo="/settings"
        eyebrow="Governance"
        title="Audit Trail"
        description="Track who accessed, changed, downloaded, exported, deleted, approved, or generated sensitive legal work."
        action={<button className="primary-button" type="button"><Download size={17} />Export logs</button>}
      />
      <section className="stats-grid">
        <StatCard label="Events Today" value="486" detail="Across firm workspace" icon={FileClock} />
        <StatCard label="Sensitive Events" value="12" detail="Downloads and permission changes" icon={Eye} />
        <StatCard label="Permission Changes" value="3" detail="Require admin review" icon={KeyRound} />
        <StatCard label="Retention Policy" value="7 yrs" detail="Configurable by firm" icon={ShieldCheck} />
      </section>

      <ContentCard title="Activity log" description="Matter, document, billing, AI, team, and client portal events in one place.">
        <Toolbar placeholder="Search user, matter, event, IP, or module..." filters={[{ label: 'Risk', options: ['Low', 'Medium', 'High'] }, { label: 'Module', options: ['Cases', 'Documents', 'Billing', 'AI', 'Team', 'Portal'] }]} />
        <div className="data-table audit-table">
          <div className="data-row data-head"><span>Time</span><span>User</span><span>Event</span><span>Target</span><span>Risk</span><span>IP / Source</span><span>Action</span></div>
          {logs.map(([time, user, event, target, risk, source]) => (
            <div className="data-row" key={`${time}-${event}`}>
              <strong>{time}</strong><span>{user}</span><span>{event}</span><span>{target}</span>
              <Badge tone={risk === 'High' ? 'danger' : risk === 'Medium' ? 'warning' : 'success'}>{risk}</Badge>
              <span>{source}</span>
              <ActionMenu items={['View Details', 'Mark Reviewed', 'Export Entry', 'Create Security Task']} />
            </div>
          ))}
        </div>
      </ContentCard>
    </>
  )
}

export default AuditTrail
