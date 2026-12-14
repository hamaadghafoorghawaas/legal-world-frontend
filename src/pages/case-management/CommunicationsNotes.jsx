import { MessageSquareText, Mic, NotebookPen, PhoneCall } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import StatCard from '../../components/StatCard'
import { Tabs, Toolbar } from '../../components/UI'
import { fetchCaseNotes } from '../../services/caseCollaborationService'
import { formatDate } from '../../utils/datePreferences'

function CommunicationsNotes() {
  const location = useLocation()
  const source = location.state?.source ?? 'case'
  const navigation = {
    case: ['Back to Case', '/cases'],
    client: ['Back to Client', '/clients'],
    dashboard: ['Back to Dashboard', '/dashboard'],
  }
  const [backLabel, backTo] = navigation[source] ?? navigation.case
  const [notes, setNotes] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    fetchCaseNotes()
      .then((items) => { if (active) setNotes(items) })
      .catch((requestError) => { if (active) setError(requestError.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const internalCount = useMemo(() => notes.filter((note) => note.visibility === 'internal' || note.visibility === 'partner').length, [notes])
  const followUpCount = useMemo(() => notes.filter((note) => note.follow_up_required).length, [notes])

  return (
    <>
      <PageHeader
        backLabel={backLabel}
        backTo={backTo}
        eyebrow="Client communication"
        title="Communication Logs & Internal Notes"
        description="Record calls, meetings, emails, WhatsApp notes, client instructions, follow-ups, partner notes, legal strategy, and research notes."
        action={<Link className="primary-button" state={{ source, preserveListState: true }} to="/communications/new"><NotebookPen size={17} />Add note</Link>}
      />
      <section className="stats-grid">
        <StatCard label="Client Touchpoints" value={String(notes.filter((note) => note.visibility === 'client').length)} detail="Recorded notes" icon={PhoneCall} />
        <StatCard label="Follow-ups Due" value={String(followUpCount)} detail="Need response" icon={MessageSquareText} />
        <StatCard label="Internal Notes" value={String(internalCount)} detail="Strategy and research" icon={NotebookPen} />
        <StatCard label="Voice Notes" value="0" detail="Voice uploads coming soon" icon={Mic} />
      </section>

      <ContentCard title="Communication register" description="Every client interaction should be linked to a client, case, lawyer, and next action.">
        <Tabs tabs={['All', 'Calls', 'Meetings', 'Email Notes', 'WhatsApp Notes', 'Client Instructions', 'Internal Notes']} />
        <Toolbar placeholder="Search client, case, instruction, note, or follow-up..." filters={[{ label: 'Type', options: ['Call', 'Meeting', 'Email', 'WhatsApp', 'Internal'] }]} />
        <div className="data-table comms-table">
          <div className="data-row data-head"><span>Type</span><span>Case</span><span>Owner</span><span>Note</span><span>Visibility</span><span>Follow-up</span><span>Recorded</span></div>
          {loading && <p className="empty-table-message">Loading communication notes...</p>}
          {error && <p className="empty-table-message" role="alert">{error}</p>}
          {!loading && !error && notes.length === 0 && <p className="empty-table-message">No communication notes have been recorded yet. Add a note to start the register.</p>}
          {!loading && notes.map((note) => (
            <div className="data-row" key={note.id}>
              <span>{note.note_type}</span><span>{note.case_name}</span><span>{note.author_name || '—'}</span><strong>{note.subject}</strong><span>{note.visibility}</span><span>{note.follow_up_required ? 'Required' : '—'}</span><span>{formatDate(note.communication_at)}</span>
            </div>
          ))}
        </div>
      </ContentCard>

      <section className="workspace-grid">
        <ContentCard title="Internal legal notes" description="Separate client-visible updates from private firm thinking.">
          <div className="option-grid">
            {['Private partner note', 'Case strategy note', 'Risk note', 'Research note', 'Client instruction', 'Follow-up required'].map((item) => (
              <label key={item}><input type="checkbox" defaultChecked />{item}</label>
            ))}
          </div>
        </ContentCard>
        <ContentCard title="AI communication summary" description="Summarize long histories without losing the legal trail.">
          <div className="ai-note"><MessageSquareText size={20} /><p>AI can summarize client instructions, unresolved questions, promised next steps, and contradictions across calls, emails, and WhatsApp notes.</p></div>
        </ContentCard>
      </section>
    </>
  )
}

export default CommunicationsNotes
