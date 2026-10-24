import { Edit3, Eye, FileText, ReceiptText, CheckSquare, Gavel, Users } from 'lucide-react'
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
  const overview = [['Case number', caseItem.case_no], ['Case type', caseItem.case_type || '—'], ['Client', caseItem.client_name || '—'], ['Client email', caseItem.client_email || '—'], ['Client phone', caseItem.client_phone || '—'], ['Status', caseItem.status], ['Priority', caseItem.priority], ['Matter status', caseItem.matter_status], ['Court', caseItem.court || '—'], ['City', caseItem.city || '—'], ['FIR / Diary', caseItem.fir_diary || '—'], ['Judge / Bench', caseItem.judge_bench_officer || '—'], ['Opening date', caseItem.start_date || '—'], ['End date', caseItem.end_date || 'Ongoing'], ['Opposing party', caseItem.opposing_party || '—'], ['Opposing counsel', caseItem.opposing_counsel || '—']]

  return <section className="add-case-page add-case-page--clean add-case-entry-page case-details-page" aria-label="Case details">
    <PageHeader backLabel="Back to Cases" backTo="/cases" eyebrow="Case details" title={caseItem.name} description="Read-only case record, documents, tasks, and billing information." action={<Link className="primary-button" to={`/cases/edit/${caseItem.id}`}><Edit3 size={17} />Edit Case</Link>} />
    <ContentCard title="Case information" description="Complete read-only matter record."><div className="briefcase-simple-review">{overview.map(([label, value]) => <div key={label}><strong>{label}</strong><span>{value}</span></div>)}</div>{caseItem.description && <p className="case-details-description">{caseItem.description}</p>}</ContentCard>
    <section className="workspace-grid">
      <ContentCard title="Documents" description="Files linked to this case."><div className="simple-list">{caseItem.documents?.length ? caseItem.documents.map((document) => <div className="case-uploaded-file" key={document.id}><FileText size={16} /><span>{document.description || document.file}</span>{document.file && <a aria-label={`View ${document.description || 'document'}`} href={resolveFileUrl(document.file)} rel="noreferrer" target="_blank"><Eye size={15} />View</a>}</div>) : <p>No documents linked.</p>}</div></ContentCard>
      <ContentCard title="Tasks" description="Case tasks and assignments."><div className="simple-list">{caseItem.tasks?.length ? caseItem.tasks.map((task) => <div key={task.id}><CheckSquare size={16} /><span>{task.description || 'Untitled task'}{task.assigned ? ` · Assigned to ${task.assigned}` : ''}</span></div>) : <p>No tasks linked.</p>}</div></ContentCard>
      <ContentCard title="Billing" description="Fee arrangement for this matter."><div className="simple-list"><div><ReceiptText size={16} /><span>{caseItem.fee_arrangement || 'No fee arrangement'}{caseItem.advance_retainer ? ` · PKR ${caseItem.advance_retainer}` : ''}</span></div></div></ContentCard>
      <ContentCard title="Hearings" description="Scheduled hearings for this case."><div className="simple-list">{hearings.length ? hearings.map((hearing) => <div key={hearing.id}><Gavel size={16} /><span>{new Date(hearing.hearing_datetime).toLocaleString()} · {hearing.court_forum || 'Court not specified'} · {hearing.purpose || 'Hearing'}</span></div>) : <p>No hearings linked.</p>}</div></ContentCard>
      <ContentCard title="Team" description="Current internal case assignments."><div className="simple-list">{[['Responsible lawyer', caseItem.responsible_lawyer], ['Partner', caseItem.partner], ['Associate', caseItem.associate], ['Paralegal', caseItem.paralegal], ['Clerk', caseItem.clerk]].filter(([, member]) => member).length ? [['Responsible lawyer', caseItem.responsible_lawyer], ['Partner', caseItem.partner], ['Associate', caseItem.associate], ['Paralegal', caseItem.paralegal], ['Clerk', caseItem.clerk]].filter(([, member]) => member).map(([role, member]) => <div key={role}><Users size={16} /><span>{role}: {member}</span></div>) : <p>No team members assigned.</p>}</div></ContentCard>
    </section>
  </section>
}

export default CaseDetails
