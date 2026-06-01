import { ArrowLeft, Building2, ShieldCheck, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import ContentCard from '../components/ContentCard'

const authCopy = {
  '/login': ['Login', 'Access your Legal World workspace.', 'Sign In'],
  '/signup/individual': ['Individual Lawyer Signup', 'Create a personal legal workspace.', 'Create Individual Account'],
  '/signup/law-firm': ['Law Firm Signup', 'Register a firm workspace with users and permissions.', 'Create Law Firm'],
  '/super-admin/login': ['Super Admin Login', 'Access platform administration securely.', 'Open Super Admin'],
}

function AuthFlow({ mode = '/login' }) {
  const [title, description, action] = authCopy[mode] || authCopy['/login']
  const isFirm = mode === '/signup/law-firm'
  const isAdmin = mode === '/super-admin/login'

  return (
    <section className="add-case-page auth-flow-page" aria-label={`${title} screen`}>
      <header className="add-case-header">
        <div>
          <Link className="add-case-back" to="/dashboard"><ArrowLeft size={14} />Back to Dashboard</Link>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        <div className="add-case-header-actions">
          <Link className="secondary-button" to="/login">Login</Link>
          <Link className="primary-button" to={isAdmin ? '/super-admin' : '/dashboard'}>{action}</Link>
        </div>
      </header>

      <section className="auth-flow-grid">
        <ContentCard title="Account Details" description="Required fields are marked.">
          <form className="settings-form-grid" onSubmit={(event) => event.preventDefault()}>
            <label><span>Email *</span><input type="email" placeholder="name@example.com" /></label>
            <label><span>Password *</span><input type="password" placeholder="Enter password" /></label>
            {mode !== '/login' && <label><span>Full Name *</span><input placeholder="Adv. Ahmad Khan" /></label>}
            {isFirm && <label><span>Law Firm Name *</span><input placeholder="Ahmad & Associates" /></label>}
            {isAdmin && <label><span>Security Code *</span><input placeholder="Admin verification code" /></label>}
            <div className="settings-footer">
              <Link className="primary-button" to={isAdmin ? '/super-admin' : '/dashboard'}>{action}</Link>
            </div>
          </form>
        </ContentCard>

        <ContentCard title="Workspace Type" description="Choose the correct access model.">
          <div className="settings-defaults">
            <div><UserRound size={18} /><span>Individual Lawyer</span><strong>Private tenant</strong></div>
            <div><Building2 size={18} /><span>Law Firm</span><strong>Firm users and roles</strong></div>
            <div><ShieldCheck size={18} /><span>Super Admin</span><strong>Platform only</strong></div>
          </div>
        </ContentCard>
      </section>
    </section>
  )
}

export default AuthFlow
