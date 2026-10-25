import { CalendarDays, Edit3, Eye, FileText, ReceiptText, CheckSquare, Gavel, Landmark, MapPin, Phone, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { baseUrl, isLoggedIn, resolveFileUrl } from '../../@utils/constants'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import { fetchHearings } from '../../services/hearingService'

function CaseDetails() {
  const { id } = useParams()
  const [caseItem, setCaseItem] = useState(null)
  const [hearings, setHearings] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    fetch(`${baseUrl}/case-management/cases/${id}/`, { headers: { Authorization: `Bearer ${isLoggedIn()}` } })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(data.detail || 'Unable to load case details.')
        setCaseItem(data)
      })
      .catch((requestError) => setError(requestError.message))
  }, [id])

  useEffect(() => {
    if (!caseItem?.name) return
    fetchHearings({ case: caseItem.name }).then(setHearings).catch(() => setHearings([]))
  }, [caseItem?.name])

  if (error) return <p role="alert">{error}</p>
  if (!caseItem) return <p>Loading case details...</p>
  const matterDetails = [
    ['Case number', caseItem.case_no || '—'], ['Case type', caseItem.case_type || '—'], ['Matter status', caseItem.matter_status || '—'],
    ['FIR / Diary', caseItem.fir_diary || '—'], ['Judge / Bench', caseItem.judge_bench_officer || '—'], ['End date', caseItem.end_date || 'Ongoing'],
  ]
  const teamAssignments = [['Responsible lawyer', caseItem.responsible_lawyer], ['Partner', caseItem.partner], ['Associate', caseItem.associate], ['Paralegal', caseItem.paralegal], ['Clerk', caseItem.clerk]].filter(([, member]) => member)
  const formatDate = (value) => value ? new Date(value).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
  const statusTone = String(caseItem.status || '').toLowerCase().replace(/\s+/g, '-')

  return <section className="add-case-page add-case-page--clean add-case-entry-page case-details-page" aria-label="Case details">
    <PageHeader backLabel="Back to Cases" backTo="/cases" eyebrow="Case details" title={caseItem.name} description="Read-only case record, documents, tasks, and billing information." action={<Link className="primary-button" to={`/cases/edit/${caseItem.id}`}><Edit3 size={17} />Edit Case</Link>} />
    <section className="case-details-hero">
      <div className="case-details-hero-main">
        <div className="case-details-label">Matter overview</div>
        <div className="case-details-badges"><span className={`case-details-status is-${statusTone}`}>{caseItem.status || 'Open'}</span>{caseItem.priority && <span className="case-details-priority">{caseItem.priority} priority</span>}</div>
        <p>{caseItem.description || 'No matter summary has been added yet.'}</p>
      </div>
      <div className="case-details-hero-meta">
        <div><Landmark size={18} /><span>Court</span><strong>{caseItem.court || 'Not assigned'}</strong></div>
        <div><MapPin size={18} /><span>City</span><strong>{caseItem.city || 'Not specified'}</strong></div>
        <div><CalendarDays size={18} /><span>Opened</span><strong>{formatDate(caseItem.start_date)}</strong></div>
      </div>
    </section>

    <section className="case-details-layout">
      <div className="case-details-main-column">
        <ContentCard title="Matter details" description="Core court and case information."><div className="case-details-data-grid">{matterDetails.map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div></ContentCard>
        <ContentCard title="Case activity" description="Documents, hearings, and tasks connected to this matter.">
          <div className="case-details-activity-grid">
            <div className="case-details-activity"><span className="case-details-activity-icon"><FileText size={18} /></span><div><strong>Documents</strong><small>{caseItem.documents?.length || 0} linked file{caseItem.documents?.length === 1 ? '' : 's'}</small></div></div>
            <div className="case-details-activity"><span className="case-details-activity-icon"><Gavel size={18} /></span><div><strong>Hearings</strong><small>{hearings.length} scheduled</small></div></div>
            <div className="case-details-activity"><span className="case-details-activity-icon"><CheckSquare size={18} /></span><div><strong>Tasks</strong><small>{caseItem.tasks?.length || 0} assigned</small></div></div>
          </div>
        </ContentCard>
        <ContentCard title="Documents" description="Files linked to this case."><div className="case-details-list">{caseItem.documents?.length ? caseItem.documents.map((document) => <div className="case-uploaded-file" key={document.id}><FileText size={16} /><span>{document.description || document.file}</span>{document.file && <a aria-label={`View ${document.description || 'document'}`} href={resolveFileUrl(document.file)} rel="noreferrer" target="_blank"><Eye size={15} />View</a>}</div>) : <p>No documents linked to this matter.</p>}</div></ContentCard>
        <ContentCard title="Hearings" description="Scheduled court dates for this case."><div className="case-details-list">{hearings.length ? hearings.map((hearing) => <div key={hearing.id}><Gavel size={16} /><span><strong>{formatDate(hearing.hearing_datetime)}</strong>{hearing.court_forum || 'Court not specified'} · {hearing.purpose || 'Hearing'}</span></div>) : <p>No hearings scheduled for this matter.</p>}</div></ContentCard>
      </div>
      <aside className="case-details-side-column">
        <ContentCard title="Client" description="Primary client contact."><div className="case-details-contact"><span>{caseItem.client_name?.charAt(0) || 'C'}</span><div><strong>{caseItem.client_name || 'No client assigned'}</strong><small>{caseItem.client_email || 'No email recorded'}</small></div></div>{caseItem.client_phone && <div className="case-details-contact-line"><Phone size={15} />{caseItem.client_phone}</div>}</ContentCard>
        <ContentCard title="Opposition" description="Other side of the matter."><div className="case-details-stack"><div><span>Party</span><strong>{caseItem.opposing_party || 'Not recorded'}</strong></div><div><span>Counsel</span><strong>{caseItem.opposing_counsel || 'Not recorded'}</strong></div></div></ContentCard>
        <ContentCard title="Team" description="Internal case assignments."><div className="case-details-list case-details-team-list">{teamAssignments.length ? teamAssignments.map(([role, member]) => <div key={role}><Users size={16} /><span><small>{role}</small><strong>{member}</strong></span></div>) : <p>No team members assigned.</p>}</div></ContentCard>
        <ContentCard title="Billing" description="Fee arrangement for this matter."><div className="case-details-billing"><ReceiptText size={18} /><div><strong>{caseItem.fee_arrangement || 'No fee arrangement'}</strong><small>{caseItem.advance_retainer ? `Advance retainer: PKR ${caseItem.advance_retainer}` : 'No retainer recorded'}</small></div></div></ContentCard>
        <ContentCard title="Tasks" description="Current tasks and assignments."><div className="case-details-list">{caseItem.tasks?.length ? caseItem.tasks.map((task) => <div key={task.id}><CheckSquare size={16} /><span><strong>{task.description || 'Untitled task'}</strong>{task.assigned && <small>Assigned to {task.assigned}</small>}</span></div>) : <p>No tasks linked to this matter.</p>}</div></ContentCard>
      </aside>
    </section>
  </section>
}

export default CaseDetails
