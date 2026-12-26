import { Link, useSearchParams } from 'react-router-dom'
import Sym from '../components/Sym'
import { canAccessRoute } from '../data/workspaceAccess'
import { displayCaseNumber } from '../utils/caseNumber'
import { caseClient, fetchCase, typeLabel } from './case-management/caseData'
import { useLoad } from './clients/clientData'
import { StageChip } from './clients/ClientOverview'
import { Breadcrumb, EmptyState } from './clients/ClientParts'

/** Shown after a case is created. It loads the case, so it never confirms one that does not exist. */
function CaseOpened() {
  const [params] = useSearchParams()
  const id = params.get('case')
  const load = useLoad(() => fetchCase(id), Boolean(id))
  const item = load.data
  const actions = item ? [
    ['court-deadlines', `/cases/view/${id}?tab=Hearings&add=1`, 'event', 'Add hearing', 'Set the next court date'],
    ['calendar', `/cases/view/${id}?tab=Tasks&add=1`, 'add_task', 'Add task', 'Plan the first step'],
    ['documents', `/cases/view/${id}?tab=Documents`, 'upload_file', 'Add documents', 'Link or upload files'],
    ['billing', `/billing/new?${new URLSearchParams({ clientId: item.client || '', caseReference: item.case_no || item.case_number || item.name })}`, 'receipt_long', 'Create invoice', 'Bill your client'],
  ].filter(([route]) => canAccessRoute(route)) : []

  return (
    <section aria-label="Case created" className="lw-dash cl-page">
      <header className="cl-head"><div><Breadcrumb parent="Cases" to="/cases">Case created</Breadcrumb><h1>{item ? 'Case created' : 'Your new case'}</h1>{item && <p>{item.name} is ready for hearings, tasks, documents and billing.</p>}</div></header>
      <section className="lw-card cs-result">
        {!id || (load.error && !item) ? <EmptyState action={id ? <button className="lw-btn is-tonal" onClick={load.reload} type="button"><Sym name="refresh" size={20} />Try again</button> : <Link className="lw-btn is-primary" to="/cases/new"><Sym name="add" size={20} />Add New Case</Link>} icon={id ? 'cloud_off' : 'folder_open'} title={id ? 'We couldn’t load this case' : 'No case created yet'}>{id ? 'Check your internet connection and try again, or open it from Cases.' : ''}</EmptyState>
          : !item ? <div aria-label="Loading case" className="lw-skeleton-rows" role="status">{[1, 2, 3].map((row) => <div key={row}><i /><span><b /><b /></span></div>)}</div> : <>
            <header><span className="lw-file-icon is-good"><Sym name="check_circle" size={20} /></span><div><h2>{item.name}</h2><p>{displayCaseNumber(item, 'Not filed yet')}</p></div><StageChip status={item.status} /></header>
            <dl className="cl-facts is-plain">{[['Client', caseClient(item)], ['Case type', typeLabel(item.case_type)], ['Court / Forum', item.court]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd className={value ? undefined : 'is-blank'}>{value || 'Not added'}</dd></div>)}</dl>
            <ul className="cs-actions">{actions.map(([key, to, icon, label, text]) => <li key={key}><Link to={to}><span className="lw-file-icon"><Sym name={icon} size={20} /></span><span><b>{label}</b><small>{text}</small></span></Link></li>)}</ul>
            <footer className="cl-actions"><Link className="lw-btn is-primary" to={`/cases/view/${id}`}>Open case<Sym name="arrow_forward" size={20} /></Link><Link className="lw-btn is-outline" to="/cases">Go to Cases</Link></footer>
          </>}
      </section>
    </section>
  )
}

export default CaseOpened
