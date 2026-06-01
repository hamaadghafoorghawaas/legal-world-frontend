import { ClipboardCheck, FileSignature, HandCoins, ScanSearch, UserPlus } from 'lucide-react'
import ContentCard from '../components/ContentCard'
import PageHeader from '../components/PageHeader'
import StatCard from '../components/StatCard'
import { ActionMenu, Badge, Tabs, Toolbar } from '../components/UI'

const inquiries = [
  ['INQ-1042', 'Horizon Builders', 'Property dispute', 'Website', 'Consultation booked', 'Conflict pending'],
  ['INQ-1043', 'Mariam Ahmed', 'Family matter', 'Referral', 'Awaiting documents', 'Clear'],
  ['INQ-1044', 'Northstar Trading', 'Tax notice', 'Existing client', 'Retainer requested', 'Partner review'],
]

function IntakeEngagement() {
  return (
    <>
      <PageHeader
        backLabel="Back to Clients"
        backTo="/clients"
        eyebrow="Client intake"
        title="Intake, Engagement & Retainers"
        description="Move a prospective client from inquiry to conflict check, consultation, engagement letter, retainer, and approved matter opening."
        action={<button className="primary-button" type="button"><UserPlus size={17} />New inquiry</button>}
      />
      <section className="stats-grid">
        <StatCard label="New Inquiries" value="18" detail="This month" icon={UserPlus} />
        <StatCard label="Conflict Pending" value="6" detail="Before acceptance" icon={ScanSearch} />
        <StatCard label="Engagement Letters" value="9" detail="Awaiting signature" icon={FileSignature} />
        <StatCard label="Retainers Due" value="PKR 1.7M" detail="Before work starts" icon={HandCoins} />
      </section>

      <ContentCard title="Intake pipeline" description="Inquiry -> conflict check -> consultation -> engagement -> retainer -> matter opening.">
        <Tabs tabs={['Inquiries', 'Conflict Check', 'Consultations', 'Engagement Letters', 'Retainers', 'Matter Opening']} />
        <Toolbar placeholder="Search inquiry, client, phone, matter, source, or status..." filters={[{ label: 'Stage', options: ['Inquiry', 'Consultation', 'Engagement', 'Retainer', 'Accepted', 'Rejected'] }]} />
        <div className="data-table intake-table">
          <div className="data-row data-head"><span>ID</span><span>Prospect</span><span>Matter</span><span>Source</span><span>Stage</span><span>Conflict</span><span>Action</span></div>
          {inquiries.map(([id, prospect, matter, source, stage, conflict]) => (
            <div className="data-row" key={id}>
              <strong>{id}</strong><span>{prospect}</span><span>{matter}</span><span>{source}</span><span>{stage}</span>
              <Badge tone={conflict === 'Clear' ? 'success' : conflict.includes('review') ? 'warning' : 'info'}>{conflict}</Badge>
              <ActionMenu items={['Book Consultation', 'Run Conflict Check', 'Generate Engagement Letter', 'Request Retainer', 'Convert to Case', 'Reject Inquiry']} />
            </div>
          ))}
        </div>
      </ContentCard>

      <section className="workspace-grid">
        <ContentCard title="Engagement checklist" description="Professional firms document scope and acceptance before legal work starts.">
          <div className="procedure-steps">
            {['Conflict cleared', 'Scope of work confirmed', 'Fee arrangement selected', 'Engagement letter signed', 'Retainer received', 'Matter opened by partner'].map((item, index) => (
              <div className="procedure-step" key={item}><span>{index + 1}</span><div><strong>{item}</strong><p>Required before the matter becomes active.</p></div></div>
            ))}
          </div>
        </ContentCard>
        <ContentCard title="Matter opening approval" description="Partner approval prevents informal work from becoming unmanaged risk.">
          <div className="ai-note"><ClipboardCheck size={20} /><p>Once engagement and retainer are complete, Legal World opens the case workspace, assigns the responsible lawyer, and creates the first tasks, folder, ledger, and audit entries.</p></div>
        </ContentCard>
      </section>
    </>
  )
}

export default IntakeEngagement
