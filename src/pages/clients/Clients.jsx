import { ArrowLeft, ArrowRight, BadgeDollarSign, BriefcaseBusiness, Plus, ShieldCheck, TrendingUp, UserRoundCheck, UsersRound } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import { ActionMenu, Badge, Tabs, Toolbar, ViewToggle } from '../../components/UI'

const clients = [
  ['Ahmed Khan', 'ahmed@khan.co', '+92 300 1111111', '3', 'PKR 420,000', 'Today', 'Active', 'Civil'],
  ['Apex Textiles', 'legal@apextextiles.pk', '+92 21 3560000', '5', 'PKR 1,250,000', 'Yesterday', 'Active', 'Corporate'],
  ['Rahman Family', 'family@rahman.pk', '+92 333 2222222', '2', 'PKR 180,000', '12 May', 'Review', 'Property'],
  ['Naveed Ali', 'naveed@email.com', '+92 301 4545454', '1', 'PKR 0', '8 May', 'Active', 'Labor'],
  ['Zara Retail Pvt Ltd', 'legal@zararetail.pk', '+92 42 3570000', '4', 'PKR 780,000', 'Today', 'Active', 'Corporate'],
  ['M/s Builders', 'admin@builders.pk', '+92 51 2200000', '2', 'PKR 350,000', '18 May', 'Active', 'Property'],
  ['John Doe', 'john@email.com', '+92 302 8888888', '1', 'PKR 90,000', '15 May', 'KYC Due', 'Criminal'],
  ['State Department', 'legal@gov.pk', '+92 51 1110000', '6', 'PKR 0', '10 May', 'Review', 'Service'],
]

const clientStats = [
  ['Total Clients', '214', 'Individuals & companies', '10%', 'blue', UsersRound],
  ['Active Clients', '88', 'With open work', '6%', 'teal', UserRoundCheck],
  ['Open Cases', '126', 'Linked matters', '9%', 'purple', BriefcaseBusiness],
  ['Outstanding', 'PKR 8.1M', '31 clients', '4%', 'orange', BadgeDollarSign],
]

const statusTone = {
  Active: 'success',
  Review: 'warning',
  'KYC Due': 'purple',
}

function Clients() {
  const [viewMode, setViewMode] = useState('list')

  return (
    <section className="clients-page" aria-label="Clients workspace">
      <PageHeader
        backLabel="Back to Dashboard"
        backTo="/dashboard"
        eyebrow="Legal CRM"
        title="Clients"
        description="Manage clients, cases, KYC, billing, and documents."
        action={
          <div className="toolbar-actions">
            <Link className="secondary-button" to="/client-portal"><ShieldCheck size={17} />Portal Access</Link>
            <Link className="primary-button" to="/clients/new"><Plus size={17} />Add New Client</Link>
          </div>
        }
      />
      <section className="cases-stat-grid clients-stat-grid" aria-label="Client summary">
        {clientStats.map(([label, value, detail, trend, tone, Icon]) => (
          <article className={`cases-stat cases-stat-${tone}`} key={label}>
            <div className="cases-stat-icon"><Icon aria-hidden="true" size={25} /></div>
            <span className="cases-stat-trend"><TrendingUp aria-hidden="true" size={14} />{trend}</span>
            <p>{label}</p>
            <strong>{value}</strong>
            <small>{detail}</small>
            <Icon aria-hidden="true" className="cases-stat-watermark" size={92} strokeWidth={1.1} />
          </article>
        ))}
      </section>

      <ContentCard title="Client List" description="Search and manage client records.">
        <Tabs tabs={['All', 'Individuals', 'Companies', 'KYC Due']} />
        <Toolbar
          placeholder="Search name, phone, CNIC, NTN, case..."
          filters={[
            { label: 'Client Type', options: ['Individual', 'Company', 'Government', 'Firm'] },
            { label: 'Practice Tag', options: ['Civil', 'Criminal', 'Family', 'Property', 'Corporate', 'Tax'] },
            { label: 'Status', options: ['Active', 'Review', 'KYC Due'] },
          ]}
          actions={<ViewToggle onChange={setViewMode} value={viewMode} />}
        />
        <div className="pipeline" aria-label="Client stages">
          {['All', 'Active', 'KYC Due', 'Review', 'High Value', 'Archived'].map((stage) => <span key={stage}>{stage}</span>)}
        </div>
        {viewMode === 'list' ? (
          <div className="data-table clients-table" aria-label="Client list table">
            <div className="data-row data-head">
              <span>Client</span><span>Email</span><span>Phone</span><span>Cases</span><span>Balance</span><span>Last Activity</span><span>Status</span><span>Type</span><span>Action</span>
            </div>
            {clients.map(([name, email, phone, cases, balance, activity, status, tag]) => (
              <div className="data-row" key={email}>
                <strong className="client-cell"><span className="avatar">{name.split(' ').map((p) => p[0]).join('').slice(0, 2)}</span>{name}<Badge>{tag}</Badge></strong>
                <span>{email}</span>
                <span>{phone}</span>
                <span>{cases}</span>
                <span>{balance}</span>
                <span>{activity}</span>
                <Badge tone={statusTone[status] || 'neutral'}>{status}</Badge>
                <span>{tag}</span>
                <ActionMenu items={['Open', 'Edit', 'Invoice', 'Archive']} />
              </div>
            ))}
          </div>
        ) : (
          <div className="client-grid-view" aria-label="Client grid">
            {clients.map(([name, email, phone, cases, balance, activity, status, tag]) => (
              <article className="client-grid-card" key={email}>
                <div className="client-grid-card-head">
                  <div className="client-grid-identity">
                    <span className="avatar">{name.split(' ').map((p) => p[0]).join('').slice(0, 2)}</span>
                    <div>
                      <strong>{name}</strong>
                      <span>{email}</span>
                    </div>
                  </div>
                  <ActionMenu items={['Open', 'Edit', 'Invoice', 'Archive']} />
                </div>
                <div className="client-grid-card-meta">
                  <span><b>Phone</b>{phone}</span>
                  <span><b>Cases</b>{cases}</span>
                  <span><b>Balance</b>{balance}</span>
                  <span><b>Last Activity</b>{activity}</span>
                  <span><b>Status</b><Badge tone={statusTone[status] || 'neutral'}>{status}</Badge></span>
                  <span><b>Type</b><Badge>{tag}</Badge></span>
                </div>
              </article>
            ))}
          </div>
        )}
        <div className="cases-table-footer">
          <span>Showing 1 to 8 of 214 clients</span>
          <div className="cases-pagination" aria-label="Client list pages">
            <button aria-label="Previous page" type="button"><ArrowLeft aria-hidden="true" size={15} /></button>
            <button className="is-active" type="button">1</button>
            <button type="button">2</button>
            <button type="button">3</button>
            <button type="button">...</button>
            <button type="button">27</button>
            <button aria-label="Next page" type="button"><ArrowRight aria-hidden="true" size={15} /></button>
          </div>
        </div>
      </ContentCard>
    </section>
  )
}

export default Clients
