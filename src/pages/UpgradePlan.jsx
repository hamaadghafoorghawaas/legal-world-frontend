import { ArrowLeft, ArrowRight, BadgeCheck, Bot, Database, Landmark, ShieldCheck, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import ContentCard from '../components/ContentCard'
import { currentWorkspace, isFirmWorkspace } from '../data/workspaceAccess'

const plans = [
  ['Individual Pro', 'For solo lawyers', '1 user', '25 GB', '500k AI tokens', 'PKR 4,999 / month'],
  ['Firm Growth', 'For growing firms', '20 users', '500 GB', '5M AI tokens', 'PKR 29,999 / month'],
  ['Enterprise', 'For large firms', 'Custom users', 'Custom storage', 'Custom AI tokens', 'Contact sales'],
]

function UpgradePlan() {
  return (
    <section className="add-case-page upgrade-plan-page" aria-label="Upgrade plan workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back" to="/settings"><ArrowLeft size={14} />Back to Settings</Link>
          <h1>Upgrade Plan</h1>
          <p>Choose more storage, users, and AI capacity for your workspace.</p>
        </div>
        <div className="add-case-header-actions">
          <Link className="secondary-button" to="/settings">Cancel</Link>
          <button className="primary-button" type="button">Continue <ArrowRight size={16} /></button>
        </div>
      </header>

      <section className="upgrade-current-card" aria-label="Current subscription">
        <ContentCard title="Current Workspace" description="Your active subscription.">
          <div className="workspace-access-summary">
            <div><span>Workspace</span><strong>{currentWorkspace.workspaceName}</strong></div>
            <div><span>Type</span><strong>{isFirmWorkspace() ? 'Law Firm' : 'Individual Lawyer'}</strong></div>
            <div><span>Current Plan</span><strong>{currentWorkspace.plan}</strong></div>
            <div><span>Status</span><strong>Active</strong></div>
          </div>
        </ContentCard>
      </section>

      <section className="upgrade-plan-grid" aria-label="Available plans">
        {plans.map(([name, detail, users, storage, tokens, price], index) => (
          <article className={`upgrade-plan-card ${index === 1 ? 'is-featured' : ''}`} key={name}>
            <div className="upgrade-plan-head">
              <BadgeCheck size={22} />
              <div>
                <h2>{name}</h2>
                <p>{detail}</p>
              </div>
            </div>
            <div className="upgrade-plan-price">{price}</div>
            <div className="upgrade-plan-features">
              <div><Users size={17} /><span>{users}</span></div>
              <div><Database size={17} /><span>{storage}</span></div>
              <div><Bot size={17} /><span>{tokens}</span></div>
              <div><ShieldCheck size={17} /><span>Tenant isolation</span></div>
              <div><Landmark size={17} /><span>Pakistan legal workspace</span></div>
            </div>
            <button className={index === 1 ? 'primary-button' : 'secondary-button'} type="button">
              {price === 'Contact sales' ? 'Contact Sales' : 'Select Plan'}
            </button>
          </article>
        ))}
      </section>
    </section>
  )
}

export default UpgradePlan
