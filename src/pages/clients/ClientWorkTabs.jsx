import { Link } from 'react-router-dom'
import Sym from '../../components/Sym'
import { displayCaseNumber } from '../../utils/caseNumber'
import { formatHearingDateTime, formatHearingDay } from '../../utils/pakistanTime'
import { fileKind } from '../briefcase/briefcaseData'
import { isOpenCase, joinDots, shortDate } from './clientData'
import { StageChip } from './ClientOverview'
import { EmptyState, Panel, StatusChip } from './ClientParts'

export function ClientCases({ cases, client }) {
  const items = cases.data || []
  const open = items.filter(isOpenCase).length
  const archived = items.filter((item) => item.is_archived).length
  const add = <Link className="lw-btn is-primary" to={`/cases/new?clientId=${client.id}`}><Sym name="add" size={20} />Add Case</Link>
  return (
    <Panel
      action={items.length > 0 && add}
      detail={cases.data && joinDots(`${open} open`, `${items.length - open - archived} closed`, archived > 0 && `${archived} archived`)}
      empty={!items.length && <EmptyState action={add} icon="work" title="No cases yet">Add a case for this client to see it here.</EmptyState>}
      load={cases} title={`Cases for ${client.name}`}
    >
      <div className="cl-scroll"><table className="cl-table">
        <thead><tr><th>Case title</th><th className="cl-wide">Client</th><th>Type</th><th>Court</th><th>Case No.</th><th>Next date</th><th>Status</th></tr></thead>
        <tbody>{items.map((item) => (
          <tr key={item.id}>
            <td><Link to={`/cases/view/${item.id}`}>{item.name || 'Untitled case'}</Link></td>
            <td className="cl-wide">{client.name}</td>
            <td data-label="Type">{item.case_type || '—'}</td>
            <td data-label="Court">{item.court || '—'}</td>
            <td data-label="Case No.">{displayCaseNumber(item)}</td>
            <td data-label="Next date">{item.next_hearing ? formatHearingDay(item.next_hearing.hearing_datetime) : '—'}</td>
            <td data-label="Status">{item.is_archived ? <StatusChip status="Archived" /> : <StageChip status={item.status} />}</td>
          </tr>
        ))}</tbody>
      </table></div>
    </Panel>
  )
}

const more = (list) => (list && list.count > list.items.length ? `Showing ${list.items.length} of ${list.count}` : '')

export function ClientSchedule({ overview }) {
  const { hearings, tasks } = overview.data || {}
  return (
    <div className="cl-halves">
      <Panel detail={more(hearings) || 'Upcoming dates in this client’s cases'} empty={!hearings?.items.length && <EmptyState icon="event" title="No upcoming hearings" />} load={overview} title="Hearings">
        <ul className="lw-files">{hearings?.items.map((item) => <li key={item.id}><span className="lw-file-icon"><Sym name="gavel" size={20} /></span><Link to={`/court-deadlines/${item.id}/details`}><b>{item.case_title || 'Hearing'}</b><small>{joinDots(formatHearingDateTime(item), item.court_forum, item.purpose)}</small></Link></li>)}</ul>
      </Panel>
      <Panel detail={more(tasks) || 'Work still to do for this client'} empty={!tasks?.items.length && <EmptyState icon="task_alt" title="No open tasks" />} load={overview} title="Tasks">
        <ul className="lw-files">{tasks?.items.map((item) => <li key={item.id}><span className="lw-file-icon"><Sym name="task" size={20} /></span><Link to={`/calendar/new?task=${item.id}&mode=view`}><b>{item.title || 'Untitled task'}</b><small className={item.is_overdue ? 'is-alert' : undefined}>{joinDots(`${item.is_overdue ? 'Overdue ·' : 'Due'} ${shortDate(item.due_date)}`, item.priority, item.case_name)}</small></Link></li>)}</ul>
      </Panel>
    </div>
  )
}

export function ClientDocuments({ overview, client }) {
  const documents = overview.data?.documents
  const upload = <Link className="lw-btn is-primary" to={`/documents/upload?clientId=${client.id}`}><Sym name="upload_file" size={20} />Upload document</Link>
  return (
    <Panel action={documents?.items.length > 0 && upload} detail={more(documents) || 'Briefcase files linked to this client and their cases'} empty={!documents?.items.length && <EmptyState action={upload} icon="folder_open" title="No documents yet">Upload a file for this client to see it here.</EmptyState>} load={overview} title="Documents">
      <ul className="lw-files">{documents?.items.map((item) => <li key={item.id}><span className="lw-file-icon"><Sym name={fileKind(item.name).icon} size={20} /></span><Link to={`/documents/${item.folder_id}/${item.id}`}><b>{item.name}</b><small>{joinDots(item.case_name || item.folder_name, shortDate(item.created_at))}</small></Link><Link aria-label={`View ${item.name}`} className="lw-btn is-text" to={`/documents/${item.folder_id}/${item.id}`}><Sym name="visibility" size={20} />View</Link></li>)}</ul>
    </Panel>
  )
}
