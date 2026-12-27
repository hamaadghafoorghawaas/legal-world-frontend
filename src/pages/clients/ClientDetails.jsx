import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import Sym from '../../components/Sym'
import { canAccessRoute } from '../../data/workspaceAccess'
import { fetchClient, fetchClientActivity, fetchClientCases, fetchClientOverview } from '../../services/clientService'
import { displayClientNumber } from '../../utils/clientNumber'
import { nationalDigits, displayPhone } from '../../utils/phoneNumber'
import RecordPaymentModal from '../billing/RecordPaymentModal'
import ArchiveDialog from './ArchiveDialog'
import ClientActivity from './ClientActivity'
import ClientBilling from './ClientBilling'
import { currenciesOf, initials, isArchived, isCompany, isPayable, joinDots, loadBilling, loadCommunications, maskIdentity, money, shortDate, useLoad } from './clientData'
import ClientIdentity from './ClientIdentity'
import ClientLog, { LogDialog } from './ClientLog'
import ClientOverview from './ClientOverview'
import { Breadcrumb, EmptyState, MoreMenu, StatusChip, Tabs } from './ClientParts'
import { ClientCases, ClientDocuments, ClientSchedule } from './ClientWorkTabs'
import { CompanyDocuments } from './CompanyParts'

const totalOf = (invoices, currency) => invoices.filter((item) => isPayable(item) && item.currency === currency).reduce((sum, item) => sum + Number(item.balance_amount), 0)

function ClientPage({ id }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [saved, setSaved] = useState(location.state?.savedClient || '')
  const [tab, setTab] = useState('overview')
  const [showIdentity, setShowIdentity] = useState(false)
  const [dialog, setDialog] = useState(null)
  const can = { bill: canAccessRoute('billing'), cases: canAccessRoute('cases'), log: canAccessRoute('communications') }

  const profile = useLoad(() => fetchClient(id))
  const [edited, setEdited] = useState(null)
  const client = edited || profile.data
  const overview = useLoad(() => fetchClientOverview(id))
  const cases = useLoad(() => fetchClientCases(id), can.cases)
  const log = useLoad(() => loadCommunications(cases.data), can.log && Boolean(cases.data))
  // The overview knows the currency of recent invoices, but billing works without it.
  const billing = useLoad(() => loadBilling({ client: id }, overview.data), can.bill && !overview.loading)
  const activity = useLoad(() => fetchClientActivity(id, 1))

  // The "saved" message shows once, not again when the page is reloaded.
  useEffect(() => {
    if (location.state?.savedClient) navigate(location.pathname, { replace: true, state: null })
  }, [location, navigate])

  const refresh = () => { setEdited(null); [profile, overview, billing, activity].forEach((item) => item.reload()) }

  if (!client) {
    return (
      <section aria-label="Client details" className="lw-dash cl-page">
        <Breadcrumb parent="Clients" to="/clients">Client</Breadcrumb>
        <section className="lw-card">{profile.error
          ? <EmptyState action={<button className="lw-btn is-tonal" onClick={profile.reload} type="button"><Sym name="refresh" size={20} />Try again</button>} icon="cloud_off" title="We couldn’t load this client">Check your internet connection and try again.</EmptyState>
          : <div aria-label="Loading client" className="lw-skeleton-rows" role="status">{[1, 2, 3, 4, 5].map((row) => <div key={row}><i /><span><b /><b /></span></div>)}</div>}</section>
      </section>
    )
  }

  const company = isCompany(client)
  const invoices = billing.data || []
  const documents = overview.data?.documents
  const schedule = overview.data ? overview.data.hearings.count + overview.data.tasks.count : null
  const tabs = [
    ['overview', 'Overview'],
    can.cases && ['cases', 'Cases', cases.data?.length],
    ['schedule', 'Hearings & Tasks', schedule],
    ['documents', 'Documents', documents?.count],
    can.bill && ['billing', 'Billing & Ledger'],
    can.cases && can.log && ['log', 'Communication log', log.data?.length],
    ['identity', 'KYC & Identity'],
    ['activity', 'Activity'],
  ].filter(Boolean)

  const digits = nationalDigits(client.whatsapp || client.phone)
  const whatsapp = /^3\d{9}$/.test(digits) ? `https://wa.me/92${digits}` : ''
  const identity = company ? client.registration_number || client.ntn_number : client.cnic_number || client.passport_number
  const owed = currenciesOf(invoices).map((currency) => [currency, totalOf(invoices, currency)]).filter(([, amount]) => amount)
  const pay = (invoice, trigger) => setDialog({ type: 'payment', invoiceId: invoice?.id || '', trigger })
  const close = () => setDialog(null)
  const openLog = () => setDialog({ type: 'log' })

  return (
    <section aria-label="Client details" className="lw-dash cl-page">
      <Breadcrumb parent="Clients" to="/clients">{client.name}</Breadcrumb>

      <header className="lw-card cl-hero">
        <div className="cl-hero-top">
          <span className="cl-avatar is-large">{initials(client.name)}</span>
          <div className="cl-hero-name">
            <h1>{client.name || 'Client'}</h1>
            <p>{joinDots(client.client_type, displayClientNumber(client), client.created_at && `Client since ${shortDate(client.created_at)}`, client.source)}</p>
            <div className="cl-chips"><StatusChip status={isArchived(client) ? 'Archived' : client.status || 'Active'} /><StatusChip label={`KYC ${(client.kyc_status || 'Pending').toLowerCase()}`} status={client.kyc_status || 'Pending'} /></div>
          </div>
          <div className="cl-actions">
            {(whatsapp || client.email) && <MoreMenu icon="chat" text="Send message" items={[
              { label: 'WhatsApp', icon: 'chat', href: whatsapp, hidden: !whatsapp },
              { label: 'Email', icon: 'mail', href: `mailto:${client.email}`, hidden: !client.email },
            ]} />}
            {can.bill && <Link className="lw-btn is-tonal" to={`/billing/new?clientId=${id}`}><Sym name="receipt_long" size={20} />Create Invoice</Link>}
            {can.cases && <Link className="lw-btn is-primary" to={`/cases/new?clientId=${id}`}><Sym name="add" size={20} />Add Case</Link>}
            <MoreMenu items={[
              { label: 'Edit client', icon: 'edit', to: `/clients/new?clientId=${id}` },
              { label: 'Upload document', icon: 'upload_file', to: `/documents/upload?clientId=${id}` },
              { label: 'Log communication', icon: 'chat', onClick: openLog, hidden: !can.log || !cases.data?.length },
              { label: isArchived(client) ? 'Restore' : 'Archive', icon: isArchived(client) ? 'unarchive' : 'archive', onClick: () => setDialog({ type: 'archive' }) },
            ]} />
          </div>
        </div>
        <dl className="cl-facts">
          <div><dt>{company ? 'Office number' : 'Mobile'}</dt><dd>{displayPhone(client.phone) || '—'}</dd>{client.phone && <dd className="cl-reach"><a href={`tel:+92${nationalDigits(client.phone)}`}>Call</a>{whatsapp && <a href={whatsapp} rel="noreferrer" target="_blank">WhatsApp</a>}</dd>}</div>
          <div><dt>Email</dt><dd>{client.email || '—'}</dd>{client.email && <dd className="cl-reach"><a href={`mailto:${client.email}`}>Write email</a></dd>}</div>
          <div><dt>{company ? 'Registration / NTN' : 'CNIC / Passport'}</dt><dd>{company ? identity || '—' : (showIdentity ? identity : maskIdentity(identity)) || '—'}</dd>{!company && identity && <dd className="cl-reach"><button onClick={() => setShowIdentity(!showIdentity)} type="button">{showIdentity ? 'Hide' : 'Show'}</button></dd>}</div>
          <div><dt>Address</dt><dd>{client.address || client.city || '—'}</dd></div>
          {can.bill && <div><dt>Outstanding</dt><dd className={owed.length ? 'is-strong' : ''}>{!billing.data ? '—' : owed.length ? owed.map(([currency, amount]) => money(amount, currency)).join(' + ') : money(0)}</dd></div>}
        </dl>
      </header>

      <Tabs className="cl-detail-tabs" label="Client sections" onChange={setTab} tabs={tabs} value={tab} />

      {tab === 'overview' && <ClientOverview activity={activity} billing={billing} can={can} cases={cases} client={client} company={company} onOpen={setTab} />}
      {tab === 'cases' && <ClientCases cases={cases} client={client} />}
      {tab === 'schedule' && <ClientSchedule overview={overview} />}
      {tab === 'documents' && <><ClientDocuments client={client} overview={overview} />{company && <CompanyDocuments clientId={id} />}</>}
      {tab === 'billing' && <ClientBilling billing={billing} client={client} onPay={pay} onStatement={() => navigate(`/billing/ledger?client=${id}`)} />}
      {tab === 'log' && <ClientLog cases={cases} client={client} log={log} onLog={openLog} />}
      {tab === 'identity' && <ClientIdentity client={client} onChange={(next) => { setEdited(next); activity.reload() }} />}
      {tab === 'activity' && <ClientActivity clientId={id} />}

      {dialog?.type === 'archive' && <ArchiveDialog client={client} onClose={close} onDone={() => { close(); refresh() }} />}
      {dialog?.type === 'log' && <LogDialog cases={cases.data} onClose={close} onSaved={() => { close(); setTab('log'); log.reload() }} />}
      {dialog?.type === 'payment' && <RecordPaymentModal invoiceId={dialog.invoiceId} onClose={close} onSuccess={() => { billing.reload(); overview.reload() }} />}

      {saved && <div className="lw-snack" role="status"><span>{saved === 'created' ? `Client saved. ${client.name} is ready for cases and invoices.` : 'Client details updated.'}</span>{saved === 'created' && can.cases && <button onClick={() => navigate(`/cases/new?clientId=${id}`)} type="button">Add case</button>}<button aria-label="Dismiss" onClick={() => setSaved('')} type="button"><Sym name="close" size={20} /></button></div>}
    </section>
  )
}

/** Each client gets a fresh page, so nothing of the last one is ever shown. */
function ClientDetails() {
  const { id } = useParams()
  return <ClientPage id={id} key={id} />
}

export default ClientDetails
