import { formatDate, isPastDay } from '../utils/datePreferences'

export const ACCOUNT_TYPES = {
  individualBasic: 'individual_basic',
  individualPro: 'individual_pro',
  lawFirmBasic: 'law_firm_basic',
  lawFirmPro: 'law_firm_pro',
  enterprise: 'enterprise',
  superAdmin: 'super_admin',
}

export const WORKSPACE_TYPES = {
  individual: 'individual',
  lawFirm: 'law_firm',
  enterprise: 'enterprise',
  platform: 'platform',
}

export const ROLES = {
  owner: 'owner',
  admin: 'admin',
  lawyer: 'lawyer',
  staff: 'staff',
  viewer: 'viewer',
  superAdmin: 'super_admin',
}

export const MODULES = {
  dashboard: 'dashboard',
  askLexAI: 'ask_lex_ai',
  library: 'library',
  cases: 'cases',
  clients: 'clients',
  documents: 'documents',
  tasks: 'tasks',
  calendar: 'calendar',
  conflictCheck: 'conflict_check',
  billing: 'billing',
  approvals: 'approvals',
  teamManagement: 'team_management',
  firmReports: 'firm_reports',
  clientPortal: 'client_portal',
  communications: 'communications',
  accounting: 'accounting',
  auditTrail: 'audit_trail',
  compliance: 'compliance',
  settings: 'settings',
  feedback: 'feedback',
  subscriptionUsage: 'subscription_usage',
  superAdmin: 'super_admin',
  drafting: 'drafting',
  intake: 'intake',
}

const SUBSCRIPTION_STORAGE_KEY = 'legal-world-subscription'
const SIGNUP_WORKSPACE_STORAGE_KEY = 'legal-world-signup-workspace'

function getStoredJson(key, fallback = null) {
  if (typeof window === 'undefined') return fallback

  try {
    return JSON.parse(window.localStorage.getItem(key) || 'null') || fallback
  } catch {
    return fallback
  }
}

const sharedPackageFeatures = [
  'Ask Lex AI',
  'AI Drafting Assistant',
  'Legal Research Workspace',
  'AI Document Review',
  'AI Case Summaries',
  'Clients & Cases Management',
  'Secure Legal Document Vault',
  'Task & Reminder Management',
  'Calendar & Hearing Tracking',
  'Billing & Invoices',
  'Technical Support',
]
const firmPackageFeatures = [...sharedPackageFeatures.slice(0, -1), 'Conflict Check', 'Team & Role Permissions', 'Technical Support']

// Modules every role can be given. Individual plans get these minus Conflict
// Check, which screens a firm's shared client base and is a law-firm feature.
const sharedModules = [
  MODULES.dashboard,
  MODULES.askLexAI,
  MODULES.library,
  MODULES.cases,
  MODULES.clients,
  MODULES.documents,
  MODULES.tasks,
  MODULES.calendar,
  MODULES.conflictCheck,
  MODULES.billing,
  MODULES.settings,
  MODULES.feedback,
  MODULES.subscriptionUsage,
  MODULES.drafting,
  MODULES.intake,
]

const individualModules = sharedModules.filter((module) => module !== MODULES.conflictCheck)

const firmModules = [
  ...sharedModules,
  MODULES.approvals,
  MODULES.teamManagement,
  MODULES.firmReports,
  MODULES.clientPortal,
  MODULES.communications,
  MODULES.accounting,
  MODULES.auditTrail,
  MODULES.compliance,
]

export const PLAN_CONFIG = {
  [ACCOUNT_TYPES.individualBasic]: {
    label: 'Individual Basic',
    userType: 'Individual Lawyer',
    packageName: 'Basic',
    workspaceType: WORKSPACE_TYPES.individual,
    seats: 1,
    seatsLabel: '1 User',
    storageGb: 5,
    storageLabel: '5 GB Storage',
    aiTokens: 100000,
    aiTokensLabel: '100K AI Tokens / Month',
    activeCases: 25,
    monthlyPrice: 1500,
    yearlyPrice: 15000,
    features: ['solo_workspace', 'personal_billing', 'ask_lex_ai', 'ai_drafting', 'legal_research', 'document_review', 'case_summaries', 'case_management', 'client_crm', 'documents', 'tasks', 'calendar', 'billing', 'technical_support'],
    featureLabels: sharedPackageFeatures,
    modules: individualModules,
  },
  [ACCOUNT_TYPES.individualPro]: {
    label: 'Individual Pro',
    userType: 'Individual Lawyer',
    packageName: 'Pro',
    workspaceType: WORKSPACE_TYPES.individual,
    seats: 1,
    seatsLabel: '1 User',
    storageGb: 25,
    storageLabel: '25 GB Storage',
    aiTokens: 500000,
    aiTokensLabel: '500K AI Tokens / Month',
    activeCases: 100,
    monthlyPrice: 3000,
    yearlyPrice: 30000,
    features: ['solo_workspace', 'personal_billing', 'ask_lex_ai', 'ai_drafting', 'legal_research', 'document_review', 'case_summaries', 'case_management', 'client_crm', 'documents', 'tasks', 'calendar', 'billing', 'technical_support'],
    featureLabels: sharedPackageFeatures,
    modules: individualModules,
  },
  [ACCOUNT_TYPES.lawFirmBasic]: {
    label: 'Firm Starter',
    userType: 'Law Firm',
    packageName: 'Starter',
    workspaceType: WORKSPACE_TYPES.lawFirm,
    seats: 5,
    seatsLabel: 'Up to 5 Users',
    storageGb: 100,
    storageLabel: '100 GB Storage',
    aiTokens: 1000000,
    aiTokensLabel: '1M AI Tokens / Month',
    activeCases: 'Unlimited',
    monthlyPrice: 15000,
    yearlyPrice: 150000,
    features: ['firm_workspace', 'team_collaboration', 'role_permissions', 'approval_workflows', 'firm_reports', 'client_portal', 'ask_lex_ai', 'ai_drafting', 'legal_research', 'document_review', 'case_summaries', 'case_management', 'client_crm', 'documents', 'tasks', 'calendar', 'billing', 'technical_support'],
    featureLabels: firmPackageFeatures,
    modules: firmModules,
  },
  [ACCOUNT_TYPES.lawFirmPro]: {
    label: 'Firm Growth',
    userType: 'Law Firm',
    packageName: 'Growth',
    workspaceType: WORKSPACE_TYPES.lawFirm,
    seats: 20,
    seatsLabel: 'Up to 20 Users',
    storageGb: 500,
    storageLabel: '500 GB Storage',
    aiTokens: 5000000,
    aiTokensLabel: '5M AI Tokens / Month',
    activeCases: 'Unlimited',
    monthlyPrice: 30000,
    yearlyPrice: 300000,
    features: ['firm_workspace', 'team_collaboration', 'advanced_permissions', 'approval_workflows', 'firm_reports', 'audit_logs', 'client_portal', 'ask_lex_ai', 'ai_drafting', 'legal_research', 'document_review', 'case_summaries', 'case_management', 'client_crm', 'documents', 'tasks', 'calendar', 'billing', 'technical_support'],
    featureLabels: firmPackageFeatures,
    modules: firmModules,
  },
  [ACCOUNT_TYPES.enterprise]: {
    label: 'Enterprise',
    userType: 'Law Firm',
    packageName: 'Enterprise',
    workspaceType: WORKSPACE_TYPES.enterprise,
    seats: 'Custom',
    seatsLabel: 'Custom Users',
    storageGb: 'Custom',
    storageLabel: 'Custom Storage',
    aiTokens: 'Custom',
    aiTokensLabel: 'Custom AI Tokens / Month',
    activeCases: 'Unlimited',
    monthlyPrice: 'Custom',
    yearlyPrice: 'Custom',
    features: ['enterprise_workspace', 'departments', 'branches', 'custom_limits', 'advanced_security', 'audit_logs', 'dedicated_support', 'ask_lex_ai', 'ai_drafting', 'legal_research', 'document_review', 'case_summaries', 'case_management', 'client_crm', 'documents', 'tasks', 'calendar', 'billing', 'technical_support'],
    featureLabels: firmPackageFeatures,
    modules: firmModules,
  },
  [ACCOUNT_TYPES.superAdmin]: {
    label: 'Platform Admin',
    workspaceType: WORKSPACE_TYPES.platform,
    seats: 'Platform',
    storageGb: 'Platform',
    aiTokens: 'Platform',
    activeCases: 'Platform',
    features: ['platform_admin'],
    modules: [MODULES.superAdmin],
  },
}

export const ROLE_PERMISSIONS = {
  [ROLES.owner]: {
    modules: ['*'],
    actions: ['*'],
    dataScope: 'workspace',
  },
  [ROLES.admin]: {
    modules: ['*'],
    actions: ['view', 'create', 'update', 'upload', 'generate', 'send', 'approve', 'assign', 'archive', 'permission'],
    dataScope: 'workspace',
  },
  [ROLES.lawyer]: {
    modules: sharedModules,
    actions: ['view', 'create', 'update', 'upload', 'generate', 'send'],
    dataScope: 'assigned_or_created',
  },
  [ROLES.staff]: {
    modules: [MODULES.dashboard, MODULES.cases, MODULES.clients, MODULES.documents, MODULES.tasks, MODULES.calendar, MODULES.billing, MODULES.feedback],
    actions: ['view', 'create', 'update', 'upload', 'send'],
    dataScope: 'assigned',
  },
  [ROLES.viewer]: {
    modules: [MODULES.dashboard, MODULES.cases, MODULES.clients, MODULES.documents, MODULES.tasks, MODULES.calendar],
    actions: ['view'],
    dataScope: 'assigned',
  },
  [ROLES.superAdmin]: {
    modules: [MODULES.superAdmin],
    actions: ['*'],
    dataScope: 'platform',
  },
}

export const workspaceProfiles = {
  individual: {
    tenantId: 'tenant_individual_demo',
    workspaceId: 'ws_individual_demo',
    accountType: ACCOUNT_TYPES.individualBasic,
    subscriptionType: ACCOUNT_TYPES.individualBasic,
    workspaceType: WORKSPACE_TYPES.individual,
    workspaceName: 'Legal World Workspace',
    userName: 'Account',
    role: 'Individual Lawyer',
    roleKey: ROLES.owner,
    initials: 'LW',
    plan: PLAN_CONFIG[ACCOUNT_TYPES.individualBasic].label,
  },
  individualPro: {
    tenantId: 'tenant_individual_pro_demo',
    workspaceId: 'ws_individual_pro_demo',
    accountType: ACCOUNT_TYPES.individualPro,
    subscriptionType: ACCOUNT_TYPES.individualPro,
    workspaceType: WORKSPACE_TYPES.individual,
    workspaceName: 'Legal World Workspace',
    userName: 'Account',
    role: 'Individual Lawyer',
    roleKey: ROLES.owner,
    initials: 'LW',
    plan: PLAN_CONFIG[ACCOUNT_TYPES.individualPro].label,
  },
  lawFirm: {
    tenantId: 'tenant_firm_demo',
    workspaceId: 'ws_firm_demo',
    accountType: ACCOUNT_TYPES.lawFirmBasic,
    subscriptionType: ACCOUNT_TYPES.lawFirmBasic,
    workspaceType: WORKSPACE_TYPES.lawFirm,
    workspaceName: 'Legal World Workspace',
    userName: 'Account',
    role: 'Firm Administrator',
    roleKey: ROLES.owner,
    initials: 'LW',
    plan: PLAN_CONFIG[ACCOUNT_TYPES.lawFirmBasic].label,
  },
  lawFirmPro: {
    tenantId: 'tenant_firm_pro_demo',
    workspaceId: 'ws_firm_pro_demo',
    accountType: ACCOUNT_TYPES.lawFirmPro,
    subscriptionType: ACCOUNT_TYPES.lawFirmPro,
    workspaceType: WORKSPACE_TYPES.lawFirm,
    workspaceName: 'Legal World Workspace',
    userName: 'Account',
    role: 'Firm Administrator',
    roleKey: ROLES.owner,
    initials: 'LW',
    plan: PLAN_CONFIG[ACCOUNT_TYPES.lawFirmPro].label,
  },
  enterprise: {
    tenantId: 'tenant_enterprise_demo',
    workspaceId: 'ws_enterprise_demo',
    accountType: ACCOUNT_TYPES.enterprise,
    subscriptionType: ACCOUNT_TYPES.enterprise,
    workspaceType: WORKSPACE_TYPES.enterprise,
    workspaceName: 'Enterprise Legal Workspace',
    userName: 'Enterprise Admin',
    role: 'Enterprise Administrator',
    roleKey: ROLES.owner,
    initials: 'EA',
    plan: PLAN_CONFIG[ACCOUNT_TYPES.enterprise].label,
  },
  superAdmin: {
    tenantId: 'platform',
    workspaceId: 'platform_admin',
    accountType: ACCOUNT_TYPES.superAdmin,
    subscriptionType: ACCOUNT_TYPES.superAdmin,
    workspaceType: WORKSPACE_TYPES.platform,
    workspaceName: 'Legal World Platform',
    userName: 'Legal World Admin',
    role: 'Super Admin',
    roleKey: ROLES.superAdmin,
    initials: 'SA',
    plan: PLAN_CONFIG[ACCOUNT_TYPES.superAdmin].label,
  },
}

const workspaceKeyMap = {
  individual: 'individual',
  individual_lawyer: 'individual',
  individual_basic: 'individual',
  individual_pro: 'individualPro',
  individualPro: 'individualPro',
  lawFirm: 'lawFirm',
  lawFirmPro: 'lawFirmPro',
  law_firm: 'lawFirm',
  law_firm_basic: 'lawFirm',
  law_firm_starter: 'lawFirm',
  law_firm_pro: 'lawFirmPro',
  law_firm_growth: 'lawFirmPro',
  enterprise: 'enterprise',
  superAdmin: 'superAdmin',
  super_admin: 'superAdmin',
}

const planAliasMap = {
  individual: ACCOUNT_TYPES.individualBasic,
  individual_lawyer: ACCOUNT_TYPES.individualBasic,
  individual_basic: ACCOUNT_TYPES.individualBasic,
  individual_pro: ACCOUNT_TYPES.individualPro,
  law_firm_basic: ACCOUNT_TYPES.lawFirmBasic,
  law_firm_starter: ACCOUNT_TYPES.lawFirmBasic,
  law_firm_pro: ACCOUNT_TYPES.lawFirmPro,
  law_firm_growth: ACCOUNT_TYPES.lawFirmPro,
  enterprise: ACCOUNT_TYPES.enterprise,
  super_admin: ACCOUNT_TYPES.superAdmin,
  // The admin sign-in stores this key; admin access comes from the role, not the plan.
  superAdmin: ACCOUNT_TYPES.lawFirmBasic,
}

const roleLabels = {
  [ROLES.owner]: 'Firm owner',
  [ROLES.admin]: 'Firm manager',
  [ROLES.lawyer]: 'Lawyer',
  [ROLES.staff]: 'Staff member',
  [ROLES.viewer]: 'View-only member',
  [ROLES.superAdmin]: 'Platform administrator',
}

/** The role as a customer would say it: an individual lawyer is simply the account holder. */
export function roleDisplayName(roleKey, workspace = getCurrentWorkspace()) {
  const key = String(roleKey || workspace?.roleKey || workspace?.role_key || '').toLowerCase()
  if (key === ROLES.superAdmin) return roleLabels[ROLES.superAdmin]
  if (!isFirmWorkspace(workspace)) return 'Account holder'
  return roleLabels[key] || 'Team member'
}

export const firmOnlyRoutes = new Set([
  'conflict-check',
  'approvals',
  'reports',
  'team',
  'team/new',
  'team/permissions',
  'team/assign-work',
  'client-portal',
  'client-portal/invite',
  'client-portal/view',
  'client-portal/access',
  'client-portal/reset-2fa',
  'client-portal/suspend',
  'audit-trail',
  'compliance',
  'accounting',
  'accounting/expense',
  'communications',
  'communications/new',
])

const publicRoutePrefixes = [
  'invoice/view',
  'website',
  'home',
  'blog',
  'watch-guides',
  'login',
  'verify-otp',
  'signup/individual',
  'signup/law-firm',
  'pricing',
  'payment/success',
  'payment/cancel',
  'super-admin/login',
]

const CUSTOMER_WORKSPACE_TYPES = [WORKSPACE_TYPES.individual, WORKSPACE_TYPES.lawFirm, WORKSPACE_TYPES.enterprise]

function normalizeKey(value) {
  return String(value ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_')
}

export function normalizeWorkspaceKey(value) {
  return workspaceKeyMap[value] ?? workspaceKeyMap[normalizeKey(value)] ?? workspaceKeyMap[normalizePlanType(value)]
}

/**
 * Maps a plan key to one of the app's plan configs. Plan keys are typed by an
 * admin, so they do not reliably say who a plan is for (an individual plan can
 * be called `law_firm_pro`). `workspaceType`, as returned by the server, always
 * decides between individual and firm; the key only decides the tier. Without
 * it, only a key that names a law firm opens the firm workspace.
 */
export function normalizePlanType(value, workspaceType) {
  const key = normalizeKey(value)
  const known = planAliasMap[value] ?? planAliasMap[key]
  const type = CUSTOMER_WORKSPACE_TYPES.includes(workspaceType) ? workspaceType : ''
  const isFirm = type ? type !== WORKSPACE_TYPES.individual : /^law_?firm/.test(key)

  if (known && (!type || (PLAN_CONFIG[known].workspaceType !== WORKSPACE_TYPES.individual) === isFirm)) return known
  if (type === WORKSPACE_TYPES.enterprise) return ACCOUNT_TYPES.enterprise
  if (isFirm) return ACCOUNT_TYPES.lawFirmBasic
  return /(^|_)pro$/.test(key) ? ACCOUNT_TYPES.individualPro : ACCOUNT_TYPES.individualBasic
}

export function formatNumber(value) {
  if (typeof value !== 'number') return value

  return value.toLocaleString()
}

export function formatTokens(value) {
  if (typeof value !== 'number') return value
  if (value >= 1000000) return `${Number((value / 1000000).toFixed(1)).toLocaleString()}M`
  if (value >= 1000) return `${Number((value / 1000).toFixed(0)).toLocaleString()}K`

  return String(value)
}

export function formatStorage(value) {
  if (typeof value !== 'number') return value

  return `${Number(value.toFixed(1)).toLocaleString()} GB`
}

function formatStatus(value) {
  const statusMap = {
    active: 'Active',
    paid: 'Paid',
    payment_pending: 'Payment Pending',
    sales_requested: 'Sales Requested',
    sales_review: 'Sales Review',
    trial_active: 'Trial Active',
  }

  if (!value) return 'Active'

  return statusMap[String(value).toLowerCase()] ?? value
}

function getBillingPrice(plan, billingCycle) {
  if (!plan || plan.monthlyPrice === 'Custom') return 'Custom'

  return billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice
}

function getBillingPeriod(billingCycle) {
  return billingCycle === 'yearly' ? 'Yearly' : 'Monthly'
}

function getStoredSignupPayload() {
  if (typeof window === 'undefined') return null

  try {
    return JSON.parse(window.localStorage.getItem(SIGNUP_WORKSPACE_STORAGE_KEY) || 'null')
  } catch {
    return null
  }
}

function getStoredSubscriptionPayload() {
  if (typeof window === 'undefined') return null

  try {
    return JSON.parse(window.localStorage.getItem(SUBSCRIPTION_STORAGE_KEY) || 'null')
  } catch {
    return null
  }
}

/** The signed-in workspace's type as the server last returned it, or ''. */
function getStoredWorkspaceType() {
  const authPayload = getStoredJson('user_data', null)
  const workspace = authPayload?.workspace || authPayload?.user?.workspace
  return workspace?.workspace_type || (getStoredSubscriptionPayload() || getStoredSignupPayload())?.workspace_type || ''
}

/**
 * The signed-in workspace's plan and status as last returned by /account/me/
 * ("active", "trial_active", "trial_expired", ...), for labels that must agree
 * with Settings > Plan & usage.
 */
export function getStoredSubscriptionState() {
  const subscription = getStoredSubscriptionPayload()
  if (!subscription) return { billingCycle: '', planType: '', status: '', renewalDate: '', paidThrough: '' }
  return {
    billingCycle: subscription.billing_cycle || '',
    planType: normalizePlanType(subscription.plan_type || subscription.account_type, getStoredWorkspaceType()),
    status: String(subscription.subscription_status || '').trim().toLowerCase().replace(/\s+/g, '_'),
    renewalDate: subscription.renewal_date || '',
    paidThrough: subscription.paid_through || '',
    cancelledAt: subscription.cancelled_at || '',
  }
}

export function subscriptionStatusLabel(status) {
  if (status === 'trial_active') return 'Free trial'
  if (status === 'trial_expired') return 'Trial expired'
  if (status === 'sales_review') return 'Sales review'
  if (status === 'expired') return 'Plan expired'
  if (status === 'cancelled') return 'Plan ended'
  return 'Active plan'
}

function getStoredSubscriptionType() {
  const subscription = getStoredSubscriptionPayload() || getStoredSignupPayload()
  const storedWorkspace = typeof window === 'undefined' ? null : window.localStorage.getItem('legal-world-workspace')

  return normalizePlanType(subscription?.plan_type || subscription?.subscription_type || subscription?.account_type || storedWorkspace, getStoredWorkspaceType())
}

export function getStoredWorkspaceKey() {
  if (typeof window === 'undefined') return 'individual'

  return normalizeWorkspaceKey(window.localStorage.getItem('legal-world-workspace'))
}

export function getCurrentWorkspace() {
  const subscriptionType = getStoredSubscriptionType()
  const storedKey = getStoredWorkspaceKey()
  const workspace = workspaceProfiles[storedKey === 'superAdmin' ? storedKey : normalizeWorkspaceKey(subscriptionType)]
  const plan = PLAN_CONFIG[subscriptionType] ?? PLAN_CONFIG[workspace.subscriptionType]
  const subscriptionPayload = getStoredSubscriptionPayload() || getStoredSignupPayload()
  const authPayload = typeof window === 'undefined' ? null : getStoredJson('user_data', null)
  const authUser = authPayload?.user || authPayload
  const authWorkspace = authPayload?.workspace || authUser?.workspace
  const storedProfileImage = authUser?.profile_image || authUser?.image || ''
  const profileImage = /Profile\/default\.jpeg(?:\?.*)?$/i.test(storedProfileImage) ? '' : storedProfileImage
  const mergedWorkspace = {
    ...workspace,
    accountType: subscriptionType,
    subscriptionType,
    workspaceType: plan.workspaceType,
    tenantId: authWorkspace?.tenant_id || authPayload?.tenant_id || workspace.tenantId,
    workspaceId: authWorkspace?.workspace_id || authPayload?.workspace_id || workspace.workspaceId,
    workspaceName: authWorkspace?.workspace_name || authPayload?.workspace_name || workspace.workspaceName,
    userName: authUser?.full_name || authUser?.name || workspace.userName,
    profileImage,
    // Every workspace owner has role_key "owner", so firm role labels only apply outside individual workspaces.
    role: plan.workspaceType === WORKSPACE_TYPES.individual
      ? workspace.role
      : roleLabels[authWorkspace?.role_key] ?? workspace.role,
    roleKey: authWorkspace?.role_key || workspace.roleKey,
    initials: (authUser?.full_name || authUser?.name || workspace.userName)
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || workspace.initials,
    plan: plan.label,
    subscription: {
      accountType: subscriptionPayload?.account_type || plan.userType,
      billingCycle: subscriptionPayload?.billing_cycle === 'yearly' ? 'yearly' : subscriptionPayload?.billing_cycle === 'enterprise' ? 'enterprise' : 'monthly',
      paymentStatus: subscriptionPayload?.payment_status || (subscriptionType === ACCOUNT_TYPES.enterprise ? 'sales_requested' : 'paid'),
      price: subscriptionPayload?.selected_price ?? getBillingPrice(plan, subscriptionPayload?.billing_cycle),
      renewalDate: subscriptionPayload?.renewal_date || '05 Jul 2026',
      status: formatStatus(subscriptionPayload?.subscription_status || (subscriptionType === ACCOUNT_TYPES.enterprise ? 'Sales Review' : 'Active')),
      subscriptionPeriod: subscriptionPayload?.subscription_period || (subscriptionPayload?.billing_cycle === 'yearly' ? 'year' : 'month'),
      workspaceId: subscriptionPayload?.workspace_id || workspace.workspaceId,
    },
  }

  if (typeof window === 'undefined' || mergedWorkspace.workspaceType === WORKSPACE_TYPES.individual) {
    return mergedWorkspace
  }

  const storedRole = window.localStorage.getItem('legal-world-role')

  if (!storedRole || !ROLE_PERMISSIONS[storedRole]) {
    return mergedWorkspace
  }

  return {
    ...mergedWorkspace,
    roleKey: storedRole,
    role: roleLabels[storedRole] ?? mergedWorkspace.role,
  }
}

export const currentWorkspace = getCurrentWorkspace()

function normalizePermissionKey(value = '') {
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

function getStoredBackendPermissions() {
  const authPayload = typeof window === 'undefined' ? null : getStoredJson('user_data', null)
  const authUser = authPayload?.user || authPayload
  const permissions = Array.isArray(authUser?.permissions) ? authUser.permissions : []
  if (!permissions.length) return null

  const modules = Array.from(new Set(permissions.map((permission) => normalizePermissionKey(permission.module || permission.name)).filter(Boolean)))
  const actions = Array.from(new Set(permissions.map((permission) => normalizePermissionKey(permission.action || 'view')).filter(Boolean)))

  return {
    modules: modules.includes(MODULES.dashboard) ? modules : [MODULES.dashboard, ...modules],
    actions: actions.length ? actions : ['view'],
  }
}

export function setCurrentWorkspace(accountType, roleKey, workspaceType) {
  if (typeof window === 'undefined') return

  const subscriptionType = normalizePlanType(accountType, workspaceType)
  const key = normalizeWorkspaceKey(workspaceType ? subscriptionType : accountType)
  const plan = PLAN_CONFIG[subscriptionType]

  window.localStorage.setItem('legal-world-workspace', key)
  window.localStorage.setItem(SUBSCRIPTION_STORAGE_KEY, JSON.stringify({
    account_type: plan.userType,
    plan_type: subscriptionType,
    workspace_type: workspaceType || '',
    billing_cycle: subscriptionType === ACCOUNT_TYPES.enterprise ? 'enterprise' : 'monthly',
    selected_price: getBillingPrice(plan, 'monthly'),
    subscription_period: subscriptionType === ACCOUNT_TYPES.enterprise ? 'custom' : 'month',
    user_limit: plan.seats,
    storage_limit: plan.storageGb,
    ai_token_limit: plan.aiTokens,
    payment_status: subscriptionType === ACCOUNT_TYPES.enterprise ? 'sales_requested' : 'paid',
    subscription_status: subscriptionType === ACCOUNT_TYPES.enterprise ? 'Sales Review' : 'Active',
    renewal_date: '05 Jul 2026',
  }))

  if (roleKey) {
    window.localStorage.setItem('legal-world-role', roleKey)
  }

  window.dispatchEvent(new Event('legal-world-subscription-change'))
}

export function saveSubscriptionPayload(payload) {
  if (typeof window === 'undefined') return

  const planType = normalizePlanType(payload.plan_type || payload.account_type, payload.workspace_type)
  const plan = PLAN_CONFIG[planType]
  const billingCycle = payload.billing_cycle === 'yearly' ? 'yearly' : payload.billing_cycle === 'enterprise' ? 'enterprise' : 'monthly'
  const normalizedPayload = {
    ...payload,
    account_type: payload.account_type || plan.userType,
    plan_type: planType,
    billing_cycle: billingCycle,
    selected_price: payload.selected_price ?? getBillingPrice(plan, billingCycle),
    subscription_period: payload.subscription_period || (billingCycle === 'yearly' ? 'year' : billingCycle === 'enterprise' ? 'custom' : 'month'),
    user_limit: payload.user_limit ?? plan.seats,
    storage_limit: payload.storage_limit ?? plan.storageGb,
    ai_token_limit: payload.ai_token_limit ?? plan.aiTokens,
    workspace_id: payload.workspace_id,
    payment_status: payload.payment_status || (billingCycle === 'enterprise' ? 'sales_requested' : 'paid'),
    subscription_status: payload.subscription_status || (billingCycle === 'enterprise' ? 'Sales Review' : 'Active'),
    renewal_date: payload.renewal_date || '',
    paid_through: payload.paid_through || '',
    trial_end: payload.trial_end || '',
    trial_start: payload.trial_start || '',
    trial_days_remaining: payload.trial_days_remaining ?? 0,
    cancelled_at: payload.cancelled_at || '',
    pending_plan_change: payload.pending_plan_change || null,
  }

  window.localStorage.setItem(SUBSCRIPTION_STORAGE_KEY, JSON.stringify(normalizedPayload))
  window.localStorage.setItem(SIGNUP_WORKSPACE_STORAGE_KEY, JSON.stringify(normalizedPayload))
  window.localStorage.setItem('legal-world-workspace', normalizeWorkspaceKey(planType))
  window.dispatchEvent(new Event('legal-world-subscription-change'))
}

/** Persist the authoritative account/subscription state returned by the API. */
export function syncAccountPayload(payload) {
  if (typeof window === 'undefined' || !payload) return null

  const existing = getStoredJson('user_data', {}) || {}
  const user = payload.user || payload
  const workspace = payload.workspace || user.workspace || existing.workspace || existing.user?.workspace
  const subscription = payload.subscription || workspace?.subscription || user.subscription
  const paymentCompleted = payload.is_payment_completed
    ?? payload.payment_made
    ?? user.is_payment_completed
    ?? user.payment_made

  const merged = payload.user
    ? { ...existing, ...payload, user: { ...(existing.user || {}), ...payload.user } }
    : { ...existing, user: { ...(existing.user || existing), ...user } }

  if (workspace) merged.workspace = workspace
  if (subscription) merged.subscription = subscription
  window.localStorage.setItem('user_data', JSON.stringify(merged))

  if (paymentCompleted !== undefined) {
    const value = paymentCompleted === true || paymentCompleted === 'true' ? 'true' : 'false'
    window.localStorage.setItem('is_payment_completed', value)
    window.localStorage.setItem('payment_made', value)
  }

  if (subscription) {
    saveSubscriptionPayload({
      ...subscription,
      account_type: workspace?.account_type || subscription.account_type,
      plan_type: subscription.plan_type || workspace?.account_type,
      workspace_type: workspace?.workspace_type || subscription.workspace_type,
      workspace_id: workspace?.workspace_id || subscription.workspace_id,
    })
  }

  return { paymentCompleted, subscription, workspace }
}

export function clearAccountSession() {
  if (typeof window === 'undefined') return

  [
    'access_token',
    'token',
    'refresh_token',
    'user_data',
    'legal-world-auth-session',
    'legal-world-role',
  ].forEach((key) => window.localStorage.removeItem(key))
}

export function getWorkspaceType(workspace = getCurrentWorkspace()) {
  return workspace.workspaceType
}

export function getPlanConfig(workspace = getCurrentWorkspace()) {
  return PLAN_CONFIG[workspace.subscriptionType] ?? PLAN_CONFIG[ACCOUNT_TYPES.lawFirmBasic]
}

export function getSubscriptionDetails(workspace = getCurrentWorkspace()) {
  const plan = getPlanConfig(workspace)
  const billingCycle = workspace.subscription?.billingCycle ?? 'monthly'
  const price = workspace.subscription?.price ?? getBillingPrice(plan, billingCycle)
  const priceLabel = price === 'Custom' ? 'Custom Pricing' : `PKR ${Number(price).toLocaleString()} / ${billingCycle === 'yearly' ? 'Year' : 'Month'}`

  return {
    currentPlan: plan.label,
    userType: plan.userType,
    billingType: billingCycle === 'enterprise' ? 'Custom' : getBillingPeriod(billingCycle),
    packageName: plan.packageName,
    price,
    priceLabel,
    renewalDate: workspace.subscription?.renewalDate ?? '05 Jul 2026',
    status: formatStatus(workspace.subscription?.status ?? 'Active'),
    paymentStatus: formatStatus(workspace.subscription?.paymentStatus ?? 'paid'),
    limits: {
      users: plan.seats,
      usersLabel: plan.seatsLabel,
      storage: plan.storageGb,
      storageLabel: plan.storageLabel,
      aiTokens: plan.aiTokens,
      aiTokensLabel: plan.aiTokensLabel,
      activeCases: plan.activeCases,
    },
    features: plan.featureLabels ?? [],
  }
}

/** "Renews 12 Jan 2027". The server moves the date on only when a payment is
 *  recorded, so a date that has passed is never shown as a coming renewal. */
export function renewalLabel(date) {
  if (!date) return ''
  return `${isPastDay(date) ? 'Renewal was due' : 'Renews'} ${formatDate(date, date)}`
}

export function getWorkspaceUsage() {
  // Usage must come from a live backend usage endpoint. Do not display demo values.
  return null
}

export function getUsageLimitRows() {
  // Preserve the dashboard card layout without displaying fabricated usage values.
  return [
    { key: 'storage', label: 'Storage', used: '', limit: '', percent: '', usedValue: null, limitValue: null },
    { key: 'aiTokens', label: 'AI Tokens', used: '', limit: '', percent: '', usedValue: null, limitValue: null },
    { key: 'users', label: 'Users', used: '', limit: '', percent: '', usedValue: null, limitValue: null },
    { key: 'cases', label: 'Cases', used: '', limit: '', percent: '', usedValue: null, limitValue: null },
  ]
}

export function isUsageLimitReached(limitKey, workspace = getCurrentWorkspace()) {
  const row = getUsageLimitRows(workspace).find((item) => item.key === limitKey)

  if (!row || typeof row.limitValue !== 'number') return false

  return row.usedValue >= row.limitValue
}

export function getLimitReachedMessage() {
  return 'You have reached your package limit. Please upgrade your plan to continue using this feature.'
}

export function isIndividualWorkspace(workspace = getCurrentWorkspace()) {
  return getWorkspaceType(workspace) === WORKSPACE_TYPES.individual
}

export function isFirmWorkspace(workspace = getCurrentWorkspace()) {
  return getWorkspaceType(workspace) === WORKSPACE_TYPES.lawFirm || getWorkspaceType(workspace) === WORKSPACE_TYPES.enterprise
}

export function isEnterpriseWorkspace(workspace = getCurrentWorkspace()) {
  return getWorkspaceType(workspace) === WORKSPACE_TYPES.enterprise
}

export function isSuperAdminWorkspace(workspace = getCurrentWorkspace()) {
  return getWorkspaceType(workspace) === WORKSPACE_TYPES.platform || workspace.roleKey === ROLES.superAdmin
}

export function hasPlanFeature(feature, workspace = getCurrentWorkspace()) {
  return getPlanConfig(workspace).features.includes(feature)
}

export function inferModuleFromRoute(path = '') {
  if (path.startsWith('super-admin')) return MODULES.superAdmin
  if (path.startsWith('ask-lex-ai')) return MODULES.askLexAI
  if (path.startsWith('library')) return MODULES.library
  if (path.startsWith('cases')) return MODULES.cases
  if (path.startsWith('clients')) return MODULES.clients
  if (path.startsWith('documents') || path.startsWith('briefcase')) return MODULES.documents
  if (path.startsWith('calendar')) return MODULES.tasks
  if (path.startsWith('court-deadlines')) return MODULES.calendar
  if (path.startsWith('conflict-check')) return MODULES.conflictCheck
  if (path.startsWith('billing')) return MODULES.billing
  if (path.startsWith('approvals')) return MODULES.approvals
  if (path.startsWith('reports')) return MODULES.firmReports
  if (path.startsWith('team')) return MODULES.teamManagement
  if (path.startsWith('client-portal')) return MODULES.clientPortal
  if (path.startsWith('communications')) return MODULES.communications
  if (path.startsWith('accounting')) return MODULES.accounting
  if (path.startsWith('audit-trail')) return MODULES.auditTrail
  if (path.startsWith('compliance')) return MODULES.compliance
  if (path.startsWith('settings')) return MODULES.settings
  if (path.startsWith('feedback')) return MODULES.feedback
  if (path.startsWith('drafting')) return MODULES.drafting
  if (path.startsWith('intake')) return MODULES.intake
  if (path.startsWith('dashboard')) return MODULES.dashboard

  return MODULES.dashboard
}

// The only modules the backend permission payload can ever mention. A firm
// owner builds a role by ticking account/law_firm_permissions.py's
// LAW_FIRM_PERMISSION_OPTIONS, and that list covers these eight and nothing
// else, so no role can hold a permission row for any other module.
//
// Reading the payload as "not listed means denied" therefore hid every module
// outside this list from anyone who holds a role -- Library, Conflict Check,
// Settings, Feedback and Team Management all vanished on live while working
// locally, where the test users have no role at all and the payload comes back
// empty. Keep the backend authoritative over what it actually governs, and let
// the plan and the role decide the rest.
const BACKEND_MANAGED_MODULES = [
  MODULES.dashboard,
  MODULES.askLexAI,
  MODULES.cases,
  MODULES.clients,
  MODULES.documents,
  MODULES.tasks,
  MODULES.calendar,
  MODULES.billing,
]

export function canAccessModule(module, workspace = getCurrentWorkspace()) {
  const backendPermissions = getStoredBackendPermissions()
  const rolePermissions = ROLE_PERMISSIONS[workspace.roleKey] ?? ROLE_PERMISSIONS[ROLES.viewer]
  const planModules = getPlanConfig(workspace).modules
  const normalizedModule = normalizePermissionKey(module)

  if (backendPermissions && BACKEND_MANAGED_MODULES.includes(module)) {
    return planModules.includes(module) && backendPermissions.modules.includes(normalizedModule)
  }

  if (rolePermissions.modules.includes('*')) {
    return planModules.includes(module) || module === MODULES.superAdmin
  }

  return planModules.includes(module) && rolePermissions.modules.includes(module)
}

export function canPerformAction(action, module, workspace = getCurrentWorkspace()) {
  if (!canAccessModule(module, workspace)) return false

  const backendPermissions = getStoredBackendPermissions()
  if (backendPermissions) {
    return backendPermissions.actions.includes(normalizePermissionKey(action))
  }

  const rolePermissions = ROLE_PERMISSIONS[workspace.roleKey] ?? ROLE_PERMISSIONS[ROLES.viewer]

  return rolePermissions.actions.includes('*') || rolePermissions.actions.includes(action)
}

export function canAccessRoute(path, workspace = getCurrentWorkspace()) {
  if (publicRoutePrefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) {
    return true
  }

  // These Case Management actions are intentionally surfaced from the firm
  // case workspace. Do not let an incomplete cached permission payload send a
  // firm user back to Dashboard after they click the visible action.
  if (isFirmWorkspace(workspace) && (path === 'approvals' || path.startsWith('communications'))) {
    return true
  }

  const module = inferModuleFromRoute(path)

  if (module === MODULES.superAdmin) {
    return isSuperAdminWorkspace(workspace)
  }

  if (isSuperAdminWorkspace(workspace)) {
    return module === MODULES.superAdmin
  }

  return canAccessModule(module, workspace)
}

export function getVisibleRoutes(routes, workspace = getCurrentWorkspace()) {
  return routes.filter((route) => canAccessRoute(route.path, workspace))
}

export function getWorkspaceHeaderLabel(workspace = getCurrentWorkspace()) {
  if (isSuperAdminWorkspace(workspace)) return 'Super Admin Workspace'
  if (isEnterpriseWorkspace(workspace)) return 'Enterprise Workspace'
  if (isFirmWorkspace(workspace)) return 'Law Firm Workspace'
  return 'Individual Lawyer Workspace'
}

export function getWorkspaceDataScope(workspace = getCurrentWorkspace()) {
  const rolePermissions = ROLE_PERMISSIONS[workspace.roleKey] ?? ROLE_PERMISSIONS[ROLES.viewer]

  return rolePermissions.dataScope
}
