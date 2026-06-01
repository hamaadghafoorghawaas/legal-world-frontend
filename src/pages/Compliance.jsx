import { DatabaseBackup, Fingerprint, KeyRound, LockKeyhole, ShieldCheck } from 'lucide-react'
import ContentCard from '../components/ContentCard'
import PageHeader from '../components/PageHeader'
import StatCard from '../components/StatCard'
import { Badge, Tabs } from '../components/UI'

const controls = [
  ['Two-factor authentication', 'Required for admins and partners', 'Enabled'],
  ['Session timeout', 'Auto-lock after inactivity', '15 minutes'],
  ['Document encryption', 'At rest and in transit', 'Planned backend'],
  ['Access review', 'Quarterly permission review', 'Due in 18 days'],
  ['Backup policy', 'Daily encrypted backups', 'Healthy'],
  ['Data export', 'Client and matter export readiness', 'Admin only'],
]

function Compliance() {
  return (
    <>
      <PageHeader
        backLabel="Back to Settings"
        backTo="/settings"
        eyebrow="Trust center"
        title="Security & Compliance"
        description="Make enterprise trust visible with authentication, access controls, privacy settings, backups, retention, and legal data governance."
      />
      <section className="stats-grid">
        <StatCard label="Security Score" value="86%" detail="UI readiness baseline" icon={ShieldCheck} />
        <StatCard label="2FA Coverage" value="91%" detail="Partners and admins enforced" icon={Fingerprint} />
        <StatCard label="Open Reviews" value="4" detail="Permissions and exports" icon={KeyRound} />
        <StatCard label="Backup Status" value="Healthy" detail="Last backup 02:00" icon={DatabaseBackup} />
      </section>

      <ContentCard title="Compliance controls" description="Present firm-grade controls even before deeper backend enforcement is wired.">
        <Tabs tabs={['Security', 'Privacy', 'Retention', 'Backups', 'Access Reviews', 'Data Export']} />
        <div className="control-grid">
          {controls.map(([title, detail, status]) => (
            <article className="control-card" key={title}>
              <LockKeyhole size={18} />
              <div>
                <strong>{title}</strong>
                <p>{detail}</p>
              </div>
              <Badge tone={status.includes('Enabled') || status.includes('Healthy') ? 'success' : status.includes('Planned') ? 'info' : 'warning'}>{status}</Badge>
            </article>
          ))}
        </div>
      </ContentCard>
    </>
  )
}

export default Compliance
