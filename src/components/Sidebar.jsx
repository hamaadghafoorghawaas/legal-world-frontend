import { Link, NavLink } from 'react-router-dom'
import { Crown, Sparkles, X } from 'lucide-react'
import { appRoutes } from '../routes/appRoutes'
import { canAccessRoute, currentWorkspace, isFirmWorkspace } from '../data/workspaceAccess'

const sidebarLabels = {
  'ask-lex-ai': 'Ask Lex AI',
  cases: 'Case Management',
  clients: 'Clients',
  documents: 'My Briefcase',
  'conflict-check': 'Conflict Check',
  calendar: 'Tasks & Reminders',
  'court-deadlines': 'Hearings & Calendar',
  billing: 'Billing & Invoices',
  reports: 'Firm Reports',
  team: 'Team & Users',
  settings: 'Settings',
  feedback: 'Feedback',
}

const navOrder = [
  'dashboard',
  'ask-lex-ai',
  'cases',
  'clients',
  'documents',
  'calendar',
  'court-deadlines',
  'conflict-check',
  'billing',
  'reports',
  'team',
  'settings',
  'feedback',
]

const navigationRoutes = navOrder
  .map((path) => appRoutes.find((route) => route.path === path))
  .filter((route) => route && canAccessRoute(route.path))
  .filter(Boolean)

function Sidebar({ isOpen, onClose }) {
  return (
    <>
      <aside className={`sidebar ${isOpen ? 'is-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">
            <img src="/legal-world-logo.jpg" alt="Legal World" />
          </div>
          <div>
            <p className="brand-name">LEGAL WORLD</p>
          </div>
          <button className="icon-button mobile-close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <nav className="nav-list" aria-label="Primary navigation">
          {navigationRoutes.map(({ path, label, icon: Icon }) => (
            <NavLink
              className={({ isActive }) =>
                `nav-item ${isActive ? 'is-active' : ''}`
              }
              key={path}
              onClick={onClose}
              to={`/${path}`}
            >
              <Icon size={18} />
              <span>{sidebarLabels[path] || label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-card">
          <div className="sidebar-card-title">
            <Crown size={17} />
            <p>{isFirmWorkspace() ? 'Law Firm Workspace' : 'Individual Workspace'}</p>
            <Sparkles size={15} />
          </div>
          <span>Tenant: {currentWorkspace.tenantId}. Data is isolated by workspace.</span>
          <Link className="sidebar-plan-button" onClick={onClose} to="/settings?tab=usage">{isFirmWorkspace() ? 'Manage Plan' : 'Upgrade Plan'}</Link>
        </div>

        <Link className="sidebar-profile" onClick={onClose} to="/settings">
          <div className="sidebar-avatar">{currentWorkspace.initials}</div>
          <div>
            <strong>{currentWorkspace.workspaceName}</strong>
            <span>{currentWorkspace.plan}</span>
          </div>
        </Link>
      </aside>
      {isOpen && <button className="sidebar-backdrop" onClick={onClose} />}
    </>
  )
}

export default Sidebar
