import { useEffect, useReducer } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useLocation } from 'react-router-dom'
import {
  Bell,
  Bot,
  Building2,
  CreditCard,
  Crown,
  FileClock,
  FileText,
  HardDrive,
  LayoutDashboard,
  LifeBuoy,
  MessageSquareText,
  Receipt,
  Settings,
  ShieldCheck,
  Sparkles,
  UserRound,
  Users,
  X,
} from 'lucide-react'
import { baseUrl, baseUrlNoApi, isLoggedIn } from '../@utils/constants'
import { appRoutes } from '../routes/appRoutes'
import { canAccessRoute, getCurrentWorkspace, getSubscriptionDetails, isFirmWorkspace, saveSubscriptionPayload } from '../data/workspaceAccess'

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

const superAdminRoutes = [
  ['super-admin', 'Dashboard', LayoutDashboard],
  ['super-admin/users', 'Users', Users],
  ['super-admin/law-firms', 'Law Firms', Building2],
  ['super-admin/individual-lawyers', 'Individual Lawyers', UserRound],
  ['super-admin/subscriptions', 'Subscriptions', CreditCard],
  ['super-admin/billing-payments', 'Billing & Payments', Receipt],
  ['super-admin/ai-tokens', 'AI Tokens', Bot],
  ['super-admin/storage', 'Storage', HardDrive],
  ['super-admin/support-tickets', 'Support Tickets', LifeBuoy],
  ['super-admin/feedback', 'Feedback', MessageSquareText],
  ['super-admin/notifications', 'Notifications', Bell],
  ['super-admin/roles-permissions', 'Roles & Permissions', ShieldCheck],
  ['super-admin/content-templates', 'Content & Templates', FileText],
  ['super-admin/audit-logs', 'Audit Logs', FileClock],
  ['super-admin/system-settings', 'System Settings', Settings],
]

const resolveProfileImage = (value) => {
  const imageUrl = String(value || '').trim()
  if (!imageUrl) return ''
  if (/^(https?:|data:|blob:)/i.test(imageUrl)) return imageUrl
  return `${baseUrlNoApi.replace(/\/$/, '')}/${imageUrl.replace(/^\//, '')}`
}

function Sidebar({ isOpen, onClose }) {
  const location = useLocation()
  const [, refreshSidebar] = useReducer((version) => version + 1, 0)
  const isSuperAdminArea = location.pathname.startsWith('/super-admin')
  const navigationRoutes = navOrder
    .map((path) => appRoutes.find((route) => route.path === path))
    .filter((route) => route && canAccessRoute(route.path))
    .filter(Boolean)
  const routes = isSuperAdminArea ? superAdminRoutes : navigationRoutes
  const currentWorkspace = getCurrentWorkspace()
  const subscriptionDetails = getSubscriptionDetails(currentWorkspace)
  const subscriptionPlan = subscriptionDetails.userType && subscriptionDetails.packageName
    ? `${subscriptionDetails.userType} - ${subscriptionDetails.packageName}`
    : subscriptionDetails.currentPlan || currentWorkspace.plan
  const workspaceType = currentWorkspace.workspaceType === 'law_firm' || isFirmWorkspace()
    ? 'Law Firm'
    : 'Individual Lawyer'
  const profileImage = resolveProfileImage(currentWorkspace.profileImage)

  useEffect(() => {
    const refresh = () => refreshSidebar()
    const handleStorageChange = (event) => {
      if (['user_data', 'legal-world-subscription', 'legal-world-workspace'].includes(event.key)) refresh()
    }

    window.addEventListener('legal-world-profile-change', refresh)
    window.addEventListener('legal-world-subscription-change', refresh)
    window.addEventListener('storage', handleStorageChange)

    const token = isLoggedIn()
    if (token) {
      fetch(`${baseUrl}/account/me/`, { headers: { Authorization: `Bearer ${token}` } })
        .then((response) => response.ok ? response.json() : null)
        .then((user) => {
          if (!user) return
          const storedUserData = JSON.parse(window.localStorage.getItem('user_data') || '{}')
          window.localStorage.setItem('user_data', JSON.stringify({ ...storedUserData, user }))
          const subscription = user.workspace?.subscription
          if (subscription) {
            saveSubscriptionPayload({
              ...subscription,
              account_type: user.workspace?.account_type || subscription.account_type,
              plan_type: subscription.plan_type || user.workspace?.account_type,
              workspace_id: user.workspace?.workspace_id || subscription.workspace_id,
            })
          }
          refresh()
        })
        .catch(() => {})
    }

    return () => {
      window.removeEventListener('legal-world-profile-change', refresh)
      window.removeEventListener('legal-world-subscription-change', refresh)
      window.removeEventListener('storage', handleStorageChange)
    }
  }, [])

  return (
    <>
      <aside className={`sidebar ${isOpen ? 'is-open' : ''}`}>
        <div className="brand">
          <Link className="brand-home-link" onClick={onClose} to={isSuperAdminArea ? '/super-admin' : '/dashboard'} aria-label="Go to Legal World home">
            <div className="brand-mark">
              <img src="/legal-world-logo.jpg" alt="Legal World" />
            </div>
            <div>
              <p className="brand-name">LEGAL WORLD</p>
            </div>
          </Link>
          <button aria-label="Close navigation menu" className="icon-button mobile-close" onClick={onClose} type="button">
            <X size={18} />
          </button>
        </div>

        <nav className="nav-list" aria-label="Primary navigation">
          {routes.map((route) => {
            const path = Array.isArray(route) ? route[0] : route.path
            const label = Array.isArray(route) ? route[1] : route.label
            const Icon = Array.isArray(route) ? route[2] : route.icon

            return (
            <NavLink
              className={({ isActive }) =>
                `nav-item ${isActive ? 'is-active' : ''}`
              }
              end={path === 'super-admin'}
              key={`${path}-${label}`}
              onClick={onClose}
              to={`/${path}`}
            >
              <Icon size={18} />
              <span>{sidebarLabels[path] || label}</span>
            </NavLink>
            )
          })}
        </nav>

        <div className="sidebar-card">
          <div className="sidebar-card-title">
            <Crown size={17} />
            <p>{isSuperAdminArea ? 'Super Admin Workspace' : `${workspaceType} Workspace`}</p>
            <Sparkles size={15} />
          </div>
          <span>{isSuperAdminArea ? 'Platform control for users, tenants, billing, usage, support, and security.' : `Active plan: ${subscriptionPlan}`}</span>
          <Link className="sidebar-plan-button" onClick={onClose} to={isSuperAdminArea ? '/super-admin/users' : '/settings?tab=usage'}>{isSuperAdminArea ? 'Manage Users' : isFirmWorkspace() ? 'Manage Plan' : 'Upgrade Plan'}</Link>
        </div>

        <Link className="sidebar-profile" onClick={onClose} to={isSuperAdminArea ? '/super-admin' : '/settings'}>
          <div className="sidebar-avatar">{isSuperAdminArea ? 'SA' : profileImage ? <img alt="" src={profileImage} /> : currentWorkspace.initials}</div>
          <div>
            <strong>{isSuperAdminArea ? 'Legal World Admin' : currentWorkspace.userName}</strong>
            <span>{isSuperAdminArea ? 'Platform Control' : subscriptionPlan}</span>
          </div>
        </Link>
      </aside>
      {isOpen && <button aria-label="Close navigation menu" className="sidebar-backdrop" onClick={onClose} type="button" />}
    </>
  )
}

export default Sidebar
