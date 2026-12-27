import { Link } from 'react-router-dom'
import Sym from '../../components/Sym'
import { displayCaseNumber } from '../../utils/caseNumber'
import { formatDateTime } from '../../utils/datePreferences'
import { formatHearingDay, pakistanToday } from '../../utils/pakistanTime'
import { stageIcons, stageTone } from '../dashboard/dashboardData'
import { billingFigures, currenciesOf, identityKinds, isOpenCase, isPayable, joinDots, money, plural, shortDate, yearOf } from './clientData'
import { EmptyState, Panel, StatusChip, Timeline } from './ClientParts'
import { CompanyContacts, CompanyDetails } from './CompanyParts'

export function StageChip({ status }) {
  return <span className={`lw-chip tone-${stageTone(status)}`}><Sym fill={status === 'Awaiting Order'} name={stageIcons[status] || 'work'} size={16} />{status || 'Active'}</span>
}

function BillingSummary({ billing, onOpen }) {
  const invoices = billing.data || []
  const year = yearOf(pakistanToday())
  return (
    <Panel action={<button className="lw-link" onClick={onOpen} type="button">Open ledger<Sym name="chevron_right" size={18} /></button>} load={billing} title="Billing summary">
      {currenciesOf(invoices).map((currency) => {
        const figures = billingFigures(invoices, currency, year)
        const owed = invoices.filter((item) => item.currency === currency && isPayable(item)).reduce((sum, item) => sum + Number(item.balance_amount), 0)
        return (
          <div className="cl-money" key={currency}>
            <small>Outstanding balance</small><strong>{money(owed, currency)}</strong>
            <dl><div><dt>Billed in {year}</dt><dd>{money(figures.billed, currency)}</dd></div><div><dt>Paid in {year}</dt><dd>{money(figures.paid, currency)}</dd></div><div><dt>Last payment</dt><dd>{figures.lastPayment ? shortDate(figures.lastPayment.date) : '—'}</dd></div></dl>
          </div>
        )
      })}
    </Panel>
  )
}

function KycCard({ client, company, onOpen }) {
  const files = client.kyc_documents || []
  const kinds = identityKinds(company)
  const others = files.filter((file) => !kinds.some((kind) => kind.match.test(file.name))).length
  const detail = client.kyc_status === 'Verified'
    ? joinDots(client.kyc_verified_at ? `Verified on ${shortDate(client.kyc_verified_at)}` : 'Verified', client.kyc_verified_by_name)
    : 'Not verified yet'
  return (
    <Panel action={<StatusChip status={client.kyc_status || 'Pending'} />} detail={detail} title="KYC & verification">
      <ul className="cl-checks">
        {kinds.map(({ name, match }) => {
          const done = files.some((file) => match.test(file.name))
          return <li className={done ? 'is-done' : ''} key={name}><Sym name={done ? 'check_circle' : 'radio_button_unchecked'} size={20} /><span><b>{name}</b><small>{done ? 'On file' : 'Not added yet'}</small></span></li>
        })}
        {others > 0 && <li className="is-done"><Sym name="check_circle" size={20} /><span><b>Other documents</b><small>{plural(others, 'file')} on file</small></span></li>}
      </ul>
      <button className="lw-link cl-card-foot" onClick={onOpen} type="button">Open KYC<Sym name="chevron_right" size={18} /></button>
    </Panel>
  )
}

function ClientOverview({ client, company, cases, billing, activity, can, onOpen }) {
  const open = (cases.data || []).filter(isOpenCase)
  const next = open.map((item) => item.next_hearing).filter(Boolean).sort((a, b) => new Date(a.hearing_datetime) - new Date(b.hearing_datetime))[0]
  const events = (activity.data?.results || []).slice(0, 5)
  return (
    <div className="lw-grid cl-overview">
      <div className="lw-side-cards">
        {can.cases && <Panel
          action={<button className="lw-link" onClick={() => onOpen('cases')} type="button">View all<Sym name="chevron_right" size={18} /></button>}
          detail={cases.data && joinDots(`${open.length} open`, next && `next hearing ${formatHearingDay(next.hearing_datetime)}`)}
          empty={!open.length && <EmptyState action={<Link className="lw-btn is-tonal" to={`/cases/new?clientId=${client.id}`}><Sym name="add" size={20} />Add Case</Link>} icon="work" title="No open cases" />}
          load={cases} title="Open cases"
        >
          <ul className="cl-rows">{open.slice(0, 5).map((item) => (
            <li key={item.id}>
              <span><Link to={`/cases/view/${item.id}`}>{item.name || 'Untitled case'}</Link><small>{joinDots(displayCaseNumber(item, 'No case number'), item.case_type)}</small></span>
              <span><b>{item.court || 'Court not set'}</b><small>{item.next_hearing ? formatHearingDay(item.next_hearing.hearing_datetime) : 'No hearing scheduled'}</small></span>
              <StageChip status={item.status} />
            </li>
          ))}</ul>
        </Panel>}
        {company && <><CompanyDetails client={client} /><CompanyContacts client={client} /></>}
        <Panel action={<button className="lw-link" onClick={() => onOpen('activity')} type="button">View all<Sym name="chevron_right" size={18} /></button>} empty={!events.length && <EmptyState icon="history" title="No activity yet" />} load={activity} title="Recent activity">
          <Timeline items={events.map((event) => ({ key: event.id, icon: 'history', title: event.title, meta: joinDots(formatDateTime(event.created_at), event.actor_name) }))} />
        </Panel>
      </div>
      <aside className="lw-side-cards">
        {can.bill && <BillingSummary billing={billing} onOpen={() => onOpen('billing')} />}
        <KycCard client={client} company={company} onOpen={() => onOpen('identity')} />
      </aside>
    </div>
  )
}

export default ClientOverview
