import { useEffect, useReducer } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useLocation } from 'react-router-dom'
import {
  Bell,
  Bot,
  Building2,
  CreditCard,
  FileClock,
  FileText,
  HardDrive,
  LayoutDashboard,
  LifeBuoy,
  MessageSquareText,
  Receipt,
  Settings,
  ShieldCheck,
  UserRound,
  Users,
} from 'lucide-react'
import Sym from './Sym'
import { baseUrl, isLoggedIn, resolveFileUrl } from '../@utils/constants'
import { appRoutes } from '../routes/appRoutes'
import { formatDate } from '../utils/datePreferences'
import { canAccessRoute, getCurrentWorkspace, getSubscriptionDetails, isFirmWorkspace, saveSubscriptionPayload, getStoredSubscriptionState, subscriptionStatusLabel } from '../data/workspaceAccess'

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

// Order from the Figma sidebar. Library, Conflict Check and Team are not in the
// individual-lawyer design but stay reachable for the users who have them.
const navOrder = [
  'dashboard',
  'ask-lex-ai',
  'library',
  'clients',
  'cases',
  'documents',
  'billing',
  'court-deadlines',
  'calendar',
  'conflict-check',
  'team',
]

// Firm pages that used to be opened from the Dashboard's Modules panel.
const firmNavOrder = ['reports', 'approvals', 'client-portal', 'communications', 'accounting', 'audit-trail', 'compliance']

const footerNavOrder = ['settings', 'feedback']

const navIcons = {
  dashboard: 'dashboard',
  'ask-lex-ai': 'auto_awesome',
  library: 'menu_book',
  clients: 'groups',
  cases: 'work',
  documents: 'folder',
  billing: 'receipt_long',
  'court-deadlines': 'calendar_month',
  calendar: 'task_alt',
  'conflict-check': 'verified_user',
  team: 'group',
  reports: 'bar_chart',
  approvals: 'approval',
  'client-portal': 'contacts',
  communications: 'forum',
  accounting: 'account_balance',
  'audit-trail': 'history',
  compliance: 'policy',
  settings: 'settings',
  feedback: 'feedback',
}

const routesFor = (paths) => paths
  .map((path) => appRoutes.find((route) => route.path === path))
  .filter((route) => route && canAccessRoute(route.path))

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

function Sidebar({ isOpen, onClose, onOpen }) {
  const location = useLocation()
  const [, refreshSidebar] = useReducer((version) => version + 1, 0)
  const isSuperAdminArea = location.pathname.startsWith('/super-admin')
  const groups = isSuperAdminArea
    ? [superAdminRoutes.map(([path, label, icon]) => ({ path, label, icon }))]
    : [routesFor(navOrder), isFirmWorkspace() ? routesFor(firmNavOrder) : [], routesFor(footerNavOrder)]
  const currentWorkspace = getCurrentWorkspace()
  const subscriptionDetails = getSubscriptionDetails(currentWorkspace)
  const subscriptionPlan = subscriptionDetails.userType && subscriptionDetails.packageName
    ? `${subscriptionDetails.userType} - ${subscriptionDetails.packageName}`
    : subscriptionDetails.currentPlan || currentWorkspace.plan
  const workspaceType = currentWorkspace.workspaceType === 'law_firm' || isFirmWorkspace()
    ? 'Law Firm'
    : 'Individual Lawyer'
  const profileImage = resolveFileUrl(currentWorkspace.profileImage)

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

  const subscription = getStoredSubscriptionState()
  const planName = subscriptionDetails.packageName ? `${subscriptionDetails.packageName} plan` : subscriptionPlan
  const planDetail = subscription.status && subscription.status !== 'active'
    ? subscriptionStatusLabel(subscription.status)
    : subscription.renewalDate ? `Renews ${formatDate(subscription.renewalDate, subscription.renewalDate)}` : ''

  return (
    <>
      <aside className={`lw-side ${isOpen ? 'is-open' : ''}`}>
        <button aria-label="Open navigation menu" className="lw-icon-btn lw-rail-menu" onClick={onOpen} type="button"><Sym name="menu" /></button>
        <div className="lw-brand">
          <Link aria-label="Go to Legal World home" onClick={onClose} to={isSuperAdminArea ? '/super-admin' : '/dashboard'}>
            <img alt="" className="lw-logo" src="/legal-world-logo.jpg" />
            <span className="lw-side-label">LEGAL WORLD</span>
          </Link>
          <button aria-label="Close navigation menu" className="lw-icon-btn lw-side-close" onClick={onClose} type="button"><Sym name="close" /></button>
        </div>

        <nav aria-label="Primary navigation" className="lw-nav">
          {groups.filter((group) => group.length).map((group) => (
            <div className="lw-nav-group" key={group[0].path}>
              {group.map(({ path, label, icon: Icon }) => {
                const text = sidebarLabels[path] || label
                return (
                  <NavLink
                    className={({ isActive }) => `lw-nav-item ${isActive ? 'is-active' : ''}`}
                    end={path === 'super-admin'}
                    key={path}
                    onClick={onClose}
                    title={text}
                    to={`/${path}`}
                  >
                    {navIcons[path] ? <Sym name={navIcons[path]} /> : <Icon size={22} />}
                    <span className="lw-side-label">{text}</span>
                  </NavLink>
                )
              })}
            </div>
          ))}
        </nav>

        <div className="lw-plan">
          <small>{isSuperAdminArea ? 'Super Admin Workspace' : `${workspaceType} Workspace`}</small>
          <b>{isSuperAdminArea ? 'Platform control' : planName}</b>
          {!isSuperAdminArea && planDetail && <small>{planDetail}</small>}
          <Link className="lw-btn is-tonal" onClick={onClose} to={isSuperAdminArea ? '/super-admin/users' : '/settings?tab=usage'}>
            <Sym name="bolt" size={20} />{isSuperAdminArea ? 'Manage Users' : isFirmWorkspace() ? 'Manage Plan' : 'Upgrade Plan'}
          </Link>
        </div>

        <Link className="lw-side-user" onClick={onClose} to={isSuperAdminArea ? '/super-admin' : '/settings'}>
          <span className="lw-avatar">{isSuperAdminArea ? 'SA' : profileImage ? <img alt="" src={profileImage} /> : currentWorkspace.initials}</span>
          <span className="lw-side-label">
            <b>{isSuperAdminArea ? 'Legal World Admin' : currentWorkspace.userName}</b>
            <small>{isSuperAdminArea ? 'Platform Control' : currentWorkspace.role}</small>
          </span>
          <Sym className="lw-side-label" name="unfold_more" size={20} />
        </Link>
      </aside>
      {isOpen && <button aria-label="Close navigation menu" className="lw-side-backdrop" onClick={onClose} type="button" />}
    </>
  )
}

export default Sidebar
