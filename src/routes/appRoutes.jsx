import { lazy } from 'react'
import {
  BadgeDollarSign,
  Bell,
  Bot,
  BriefcaseBusiness,
  CalendarCheck,
  ChartNoAxesCombined,
  CheckCheck,
  ClipboardCheck,
  FileClock,
  FileText,
  FileSignature,
  MessageSquareText,
  FilePenLine,
  Files,
  FolderKanban,
  Gavel,
  HardDrive,
  LayoutDashboard,
  LifeBuoy,
  LockKeyhole,
  ReceiptText,
  ScanSearch,
  Settings,
  ShieldCheck,
  UserRoundCog,
  Users,
  UsersRound,
} from 'lucide-react'
const AskLexAI = lazy(() => import('../pages/AskLexAI'))
const AccountingExpenses = lazy(() => import('../pages/AccountingExpenses'))
const AuthFlow = lazy(() => import('../pages/AuthFlow'))
const AddCase = lazy(() => import('../pages/AddCase'))
const AddClient = lazy(() => import('../pages/AddClient'))
const AddCommunicationNote = lazy(() => import('../pages/AddCommunicationNote'))
const AddDeadline = lazy(() => import('../pages/AddDeadline'))
const AddExpense = lazy(() => import('../pages/AddExpense'))
const AddHearing = lazy(() => import('../pages/AddHearing'))
const AddMember = lazy(() => import('../pages/AddMember'))
const AddTask = lazy(() => import('../pages/AddTask'))
const ApprovalsWorkflow = lazy(() => import('../pages/ApprovalsWorkflow'))
const AssignWork = lazy(() => import('../pages/AssignWork'))
const AuditTrail = lazy(() => import('../pages/AuditTrail'))
const Billing = lazy(() => import('../pages/Billing'))
const Clients = lazy(() => import('../pages/Clients'))
const ClientPortal = lazy(() => import('../pages/ClientPortal'))
const ClientPortalAction = lazy(() => import('../pages/ClientPortalAction'))
const ClientLedger = lazy(() => import('../pages/ClientLedger'))
const CommunicationsNotes = lazy(() => import('../pages/CommunicationsNotes'))
const Compliance = lazy(() => import('../pages/Compliance'))
const ConflictCheck = lazy(() => import('../pages/ConflictCheck'))
const CourtDeadlines = lazy(() => import('../pages/CourtDeadlines'))
const CreateInvoice = lazy(() => import('../pages/CreateInvoice'))
const CreateFolder = lazy(() => import('../pages/CreateFolder'))
const Cases = lazy(() => import('../pages/Cases'))
const CaseDraftSaved = lazy(() => import('../pages/CaseDraftSaved'))
const CaseOpened = lazy(() => import('../pages/CaseOpened'))
const Dashboard = lazy(() => import('../pages/Dashboard'))
const Documents = lazy(() => import('../pages/Documents'))
const Drafting = lazy(() => import('../pages/Drafting'))
const Feedback = lazy(() => import('../pages/Feedback'))
const FilingChecklist = lazy(() => import('../pages/FilingChecklist'))
const IntakeEngagement = lazy(() => import('../pages/IntakeEngagement'))
const PartnerReports = lazy(() => import('../pages/PartnerReports'))
const PaymentReminder = lazy(() => import('../pages/PaymentReminder'))
import PublicWebsite from '../pages/PublicWebsite'
const RecordPayment = lazy(() => import('../pages/RecordPayment'))
const RunConflictCheck = lazy(() => import('../pages/RunConflictCheck'))
const SettingsPage = lazy(() => import('../pages/Settings'))
const SuperAdminAuditLogs = lazy(() => import('../pages/SuperAdminAuditLogs'))
const SuperAdminAnalyticsSettings = lazy(() => import('../pages/SuperAdminAnalyticsSettings'))
const SuperAdminBillingPayments = lazy(() => import('../pages/SuperAdminBillingPayments'))
const SuperAdminAITokens = lazy(() => import('../pages/SuperAdminAITokens'))
const SuperAdminIndividualLawyers = lazy(() => import('../pages/SuperAdminIndividualLawyers'))
const SuperAdmin = lazy(() => import('../pages/SuperAdmin'))
const SuperAdminContentTemplates = lazy(() => import('../pages/SuperAdminContentTemplates'))
const SuperAdminFeedback = lazy(() => import('../pages/SuperAdminFeedback'))
const SuperAdminLawFirms = lazy(() => import('../pages/SuperAdminLawFirms'))
const SuperAdminNotifications = lazy(() => import('../pages/SuperAdminNotifications'))
const SuperAdminRolesPermissions = lazy(() => import('../pages/SuperAdminRolesPermissions'))
const SuperAdminStorage = lazy(() => import('../pages/SuperAdminStorage'))
const SuperAdminSubscriptions = lazy(() => import('../pages/SuperAdminSubscriptions'))
const SuperAdminSupportTickets = lazy(() => import('../pages/SuperAdminSupportTickets'))
const SuperAdminSystemSettings = lazy(() => import('../pages/SuperAdminSystemSettings'))
const SuperAdminUsers = lazy(() => import('../pages/SuperAdminUsers'))
const Tasks = lazy(() => import('../pages/Tasks'))
const Team = lazy(() => import('../pages/Team'))
const TeamPermissions = lazy(() => import('../pages/TeamPermissions'))
const UpgradePlan = lazy(() => import('../pages/UpgradePlan'))
const UploadDocuments = lazy(() => import('../pages/UploadDocuments'))

export const appRoutes = [
  {
    path: 'website',
    label: 'Legal World Website',
    icon: LayoutDashboard,
    hidden: true,
    element: <PublicWebsite page="home" />,
  },
  {
    path: 'home',
    label: 'Home',
    icon: LayoutDashboard,
    hidden: true,
    element: <PublicWebsite page="home" />,
  },
  {
    path: 'blog',
    label: 'Blog',
    icon: FileText,
    hidden: true,
    element: <PublicWebsite page="blog" />,
  },
  {
    path: 'blog/:slug',
    label: 'Blog Article',
    icon: FileText,
    hidden: true,
    element: <PublicWebsite page="blogArticle" />,
  },
  {
    path: 'watch-guides',
    label: 'Watch Guides',
    icon: MessageSquareText,
    hidden: true,
    element: <PublicWebsite page="watchGuides" />,
  },
  {
    path: 'watch-guides/:slug',
    label: 'Watch Guide Detail',
    icon: MessageSquareText,
    hidden: true,
    element: <PublicWebsite page="watchGuideDetail" />,
  },
  {
    path: 'website/features',
    label: 'Features',
    icon: FileText,
    hidden: true,
    element: <PublicWebsite page="features" />,
  },
  {
    path: 'website/individual-lawyers',
    label: 'Individual Lawyers',
    icon: UserRoundCog,
    hidden: true,
    element: <PublicWebsite page="individual" />,
  },
  {
    path: 'website/law-firms',
    label: 'Law Firms',
    icon: Users,
    hidden: true,
    element: <PublicWebsite page="firm" />,
  },
  {
    path: 'website/ask-lex-ai',
    label: 'Ask Lex AI Website',
    icon: Bot,
    hidden: true,
    element: <PublicWebsite page="askLex" />,
  },
  {
    path: 'website/security',
    label: 'Security',
    icon: ShieldCheck,
    hidden: true,
    element: <PublicWebsite page="security" />,
  },
  {
    path: 'website/about',
    label: 'About Us',
    icon: FileText,
    hidden: true,
    element: <PublicWebsite page="about" />,
  },
  {
    path: 'website/contact',
    label: 'Contact Us',
    icon: MessageSquareText,
    hidden: true,
    element: <PublicWebsite page="contact" />,
  },
  {
    path: 'website/faq',
    label: 'FAQ',
    icon: MessageSquareText,
    hidden: true,
    element: <PublicWebsite page="faq" />,
  },
  {
    path: 'website/blog',
    label: 'Blog',
    icon: FileText,
    hidden: true,
    element: <PublicWebsite page="blog" />,
  },
  {
    path: 'website/blog/legal-ai-for-pakistani-lawyers',
    label: 'Legal AI Blog',
    icon: FileText,
    hidden: true,
    element: <PublicWebsite page="blogLegalAi" />,
  },
  {
    path: 'website/blog/connected-law-firm-workspace',
    label: 'Law Firm Workspace Blog',
    icon: FileText,
    hidden: true,
    element: <PublicWebsite page="blogWorkspace" />,
  },
  {
    path: 'website/blog/secure-client-data',
    label: 'Client Data Security Blog',
    icon: FileText,
    hidden: true,
    element: <PublicWebsite page="blogSecurity" />,
  },
  {
    path: 'website/blog/:slug',
    label: 'Blog Article',
    icon: FileText,
    hidden: true,
    element: <PublicWebsite page="blogArticle" />,
  },
  {
    path: 'website/watch-guides',
    label: 'Watch Guides',
    icon: MessageSquareText,
    hidden: true,
    element: <PublicWebsite page="watchGuides" />,
  },
  {
    path: 'website/watch-guides/getting-started',
    label: 'Getting Started Guide',
    icon: MessageSquareText,
    hidden: true,
    element: <PublicWebsite page="guideGettingStarted" />,
  },
  {
    path: 'website/watch-guides/cases-and-clients',
    label: 'Cases and Clients Guide',
    icon: MessageSquareText,
    hidden: true,
    element: <PublicWebsite page="guideCasesClients" />,
  },
  {
    path: 'website/watch-guides/ask-lex-ai',
    label: 'Ask Lex AI Guide',
    icon: MessageSquareText,
    hidden: true,
    element: <PublicWebsite page="guideAskLex" />,
  },
  {
    path: 'website/watch-guides/billing-payments',
    label: 'Billing Payments Guide',
    icon: MessageSquareText,
    hidden: true,
    element: <PublicWebsite page="guideBilling" />,
  },
  {
    path: 'website/watch-guides/:slug',
    label: 'Watch Guide Detail',
    icon: MessageSquareText,
    hidden: true,
    element: <PublicWebsite page="watchGuideDetail" />,
  },
  {
    path: 'website/get-started',
    label: 'Get Started',
    icon: BadgeDollarSign,
    hidden: true,
    element: <PublicWebsite page="getStarted" />,
  },
  {
    path: 'website/privacy-policy',
    label: 'Privacy Policy',
    icon: ShieldCheck,
    hidden: true,
    element: <PublicWebsite page="privacyPolicy" />,
  },
  {
    path: 'website/terms-of-services',
    label: 'Terms of Services',
    icon: FileText,
    hidden: true,
    element: <PublicWebsite page="termsOfServices" />,
  },
  {
    path: 'website/disclaimer',
    label: 'Disclaimer',
    icon: FileText,
    hidden: true,
    element: <PublicWebsite page="disclaimer" />,
  },
  {
    path: 'website/refund-policy',
    label: 'Refund Policy',
    icon: FileText,
    hidden: true,
    element: <PublicWebsite page="refundPolicy" />,
  },
  {
    path: 'website/cookies-policy',
    label: 'Cookies Policy',
    icon: FileText,
    hidden: true,
    element: <PublicWebsite page="cookiesPolicy" />,
  },
  {
    path: 'login',
    label: 'Login',
    icon: UserRoundCog,
    hidden: true,
    element: <AuthFlow mode="/login" />,
  },
  {
    path: 'signup/individual',
    label: 'Individual Lawyer Signup',
    icon: UserRoundCog,
    hidden: true,
    element: <AuthFlow mode="/signup/individual" />,
  },
  {
    path: 'signup/law-firm',
    label: 'Law Firm Signup',
    icon: Users,
    hidden: true,
    element: <AuthFlow mode="/signup/law-firm" />,
  },
  {
    path: 'super-admin/login',
    label: 'Super Admin Login',
    icon: LockKeyhole,
    hidden: true,
    element: <AuthFlow mode="/super-admin/login" />,
  },
  {
    path: 'pricing',
    label: 'Pricing',
    icon: BadgeDollarSign,
    hidden: true,
    element: <UpgradePlan />,
  },
  {
    path: 'super-admin',
    label: 'Super Admin',
    icon: LockKeyhole,
    hidden: true,
    element: <SuperAdmin />,
  },
  {
    path: 'super-admin/users',
    label: 'Super Admin Users',
    icon: Users,
    hidden: true,
    element: <SuperAdminUsers />,
  },
  {
    path: 'super-admin/law-firms',
    label: 'Super Admin Law Firms',
    icon: Users,
    hidden: true,
    element: <SuperAdminLawFirms />,
  },
  {
    path: 'super-admin/individual-lawyers',
    label: 'Super Admin Individual Lawyers',
    icon: Users,
    hidden: true,
    element: <SuperAdminIndividualLawyers />,
  },
  {
    path: 'super-admin/subscriptions',
    label: 'Super Admin Subscriptions',
    icon: Users,
    hidden: true,
    element: <SuperAdminSubscriptions />,
  },
  {
    path: 'super-admin/billing-payments',
    label: 'Super Admin Billing Payments',
    icon: BadgeDollarSign,
    hidden: true,
    element: <SuperAdminBillingPayments />,
  },
  {
    path: 'super-admin/ai-tokens',
    label: 'Super Admin AI Tokens',
    icon: Bot,
    hidden: true,
    element: <SuperAdminAITokens />,
  },
  {
    path: 'super-admin/storage',
    label: 'Super Admin Storage',
    icon: HardDrive,
    hidden: true,
    element: <SuperAdminStorage />,
  },
  {
    path: 'super-admin/support-tickets',
    label: 'Super Admin Support Tickets',
    icon: LifeBuoy,
    hidden: true,
    element: <SuperAdminSupportTickets />,
  },
  {
    path: 'super-admin/feedback',
    label: 'Super Admin Feedback',
    icon: MessageSquareText,
    hidden: true,
    element: <SuperAdminFeedback />,
  },
  {
    path: 'super-admin/notifications',
    label: 'Super Admin Notifications',
    icon: Bell,
    hidden: true,
    element: <SuperAdminNotifications />,
  },
  {
    path: 'super-admin/roles-permissions',
    label: 'Super Admin Roles & Permissions',
    icon: ShieldCheck,
    hidden: true,
    element: <SuperAdminRolesPermissions />,
  },
  {
    path: 'super-admin/content-templates',
    label: 'Super Admin Content & Templates',
    icon: FileText,
    hidden: true,
    element: <SuperAdminContentTemplates />,
  },
  {
    path: 'super-admin/audit-logs',
    label: 'Super Admin Audit Logs',
    icon: FileClock,
    hidden: true,
    element: <SuperAdminAuditLogs />,
  },
  {
    path: 'super-admin/system-settings',
    label: 'Super Admin System Settings',
    icon: Settings,
    hidden: true,
    element: <SuperAdminSystemSettings />,
  },
  {
    path: 'super-admin/analytics-settings',
    label: 'Super Admin Analytics Settings',
    icon: ChartNoAxesCombined,
    hidden: true,
    element: <SuperAdminAnalyticsSettings />,
  },
  {
    path: 'dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    element: <Dashboard />,
  },
  {
    path: 'ask-lex-ai',
    label: 'Ask Lex AI',
    icon: Bot,
    element: <AskLexAI />,
  },
  {
    path: 'cases',
    label: 'Case Management',
    icon: FolderKanban,
    group: 'LEGAL WORK',
    element: <Cases />,
  },
  {
    path: 'cases/new',
    label: 'Add Case',
    icon: FolderKanban,
    hidden: true,
    element: <AddCase />,
  },
  {
    path: 'cases/draft-saved',
    label: 'Case Draft Saved',
    icon: FolderKanban,
    hidden: true,
    element: <CaseDraftSaved />,
  },
  {
    path: 'cases/opened',
    label: 'Case Opened',
    icon: FolderKanban,
    hidden: true,
    element: <CaseOpened />,
  },
  {
    path: 'clients',
    label: 'Clients',
    icon: UsersRound,
    group: 'LEGAL WORK',
    element: <Clients />,
  },
  {
    path: 'clients/new',
    label: 'Add Client',
    icon: UsersRound,
    hidden: true,
    element: <AddClient />,
  },
  {
    path: 'intake',
    label: 'Intake & Retainers',
    icon: FileSignature,
    group: 'LEGAL WORK',
    element: <IntakeEngagement />,
  },
  {
    path: 'conflict-check',
    label: 'Conflict Check',
    icon: ScanSearch,
    group: 'LEGAL WORK',
    element: <ConflictCheck />,
  },
  {
    path: 'conflict-check/run',
    label: 'Run Conflict Check',
    icon: ScanSearch,
    hidden: true,
    element: <RunConflictCheck />,
  },
  {
    path: 'court-deadlines',
    label: 'Court & Deadlines',
    icon: Gavel,
    group: 'LEGAL WORK',
    element: <CourtDeadlines />,
  },
  {
    path: 'court-deadlines/new',
    label: 'Add Hearing',
    icon: Gavel,
    hidden: true,
    element: <AddHearing />,
  },
  {
    path: 'court-deadlines/deadline',
    label: 'Add Deadline',
    icon: Gavel,
    hidden: true,
    element: <AddDeadline />,
  },
  {
    path: 'court-deadlines/checklist',
    label: 'Filing Checklist',
    icon: Gavel,
    hidden: true,
    element: <FilingChecklist />,
  },
  {
    path: 'documents',
    label: 'My Briefcase',
    icon: Files,
    group: 'LEGAL WORK',
    element: <Documents />,
  },
  {
    path: 'documents/create-folder',
    label: 'Create Folder',
    icon: Files,
    hidden: true,
    element: <CreateFolder />,
  },
  {
    path: 'documents/upload',
    label: 'Upload Documents',
    icon: Files,
    hidden: true,
    element: <UploadDocuments />,
  },
  {
    path: 'drafting',
    label: 'Drafting',
    icon: FilePenLine,
    element: <Drafting />,
  },
  {
    path: 'calendar',
    label: 'Tasks & Reminders',
    icon: CalendarCheck,
    group: 'LEGAL WORK',
    element: <Tasks />,
  },
  {
    path: 'calendar/new',
    label: 'Add Task',
    icon: CalendarCheck,
    hidden: true,
    element: <AddTask />,
  },
  {
    path: 'approvals',
    label: 'Approvals',
    icon: CheckCheck,
    group: 'LEGAL WORK',
    element: <ApprovalsWorkflow />,
  },
  {
    path: 'billing',
    label: 'Billing & Invoices',
    icon: BadgeDollarSign,
    group: 'PRACTICE MANAGEMENT',
    element: <Billing />,
  },
  {
    path: 'billing/new',
    label: 'Create Invoice',
    icon: BadgeDollarSign,
    hidden: true,
    element: <CreateInvoice />,
  },
  {
    path: 'billing/payment',
    label: 'Record Payment',
    icon: BadgeDollarSign,
    hidden: true,
    element: <RecordPayment />,
  },
  {
    path: 'billing/reminder',
    label: 'Payment Reminder',
    icon: BadgeDollarSign,
    hidden: true,
    element: <PaymentReminder />,
  },
  {
    path: 'billing/ledger',
    label: 'Client Ledger',
    icon: BadgeDollarSign,
    hidden: true,
    element: <ClientLedger />,
  },
  {
    path: 'accounting',
    label: 'Trust & Expenses',
    icon: ReceiptText,
    group: 'PRACTICE MANAGEMENT',
    element: <AccountingExpenses />,
  },
  {
    path: 'accounting/expense',
    label: 'Add Expense',
    icon: ReceiptText,
    hidden: true,
    element: <AddExpense />,
  },
  {
    path: 'communications',
    label: 'Communications',
    icon: MessageSquareText,
    group: 'PRACTICE MANAGEMENT',
    element: <CommunicationsNotes />,
  },
  {
    path: 'communications/new',
    label: 'Add Communication Note',
    icon: MessageSquareText,
    hidden: true,
    element: <AddCommunicationNote />,
  },
  {
    path: 'reports',
    label: 'Firm Reports',
    icon: ChartNoAxesCombined,
    group: 'PRACTICE MANAGEMENT',
    element: <PartnerReports />,
  },
  {
    path: 'team',
    label: 'Team Management',
    icon: Users,
    group: 'PRACTICE MANAGEMENT',
    element: <Team />,
  },
  {
    path: 'team/new',
    label: 'Add Member',
    icon: Users,
    hidden: true,
    element: <AddMember />,
  },
  {
    path: 'team/permissions',
    label: 'Permissions',
    icon: Users,
    hidden: true,
    element: <TeamPermissions />,
  },
  {
    path: 'team/assign-work',
    label: 'Assign Work',
    icon: Users,
    hidden: true,
    element: <AssignWork />,
  },
  {
    path: 'client-portal',
    label: 'Client Portal',
    icon: ClipboardCheck,
    group: 'PRACTICE MANAGEMENT',
    element: <ClientPortal />,
  },
  {
    path: 'client-portal/invite',
    label: 'Invite Client',
    icon: ClipboardCheck,
    hidden: true,
    element: <ClientPortalAction mode="invite" />,
  },
  {
    path: 'client-portal/view',
    label: 'Portal View',
    icon: ClipboardCheck,
    hidden: true,
    element: <ClientPortalAction mode="view" />,
  },
  {
    path: 'client-portal/access',
    label: 'Edit Portal Access',
    icon: ClipboardCheck,
    hidden: true,
    element: <ClientPortalAction mode="access" />,
  },
  {
    path: 'client-portal/reset-2fa',
    label: 'Reset Client 2FA',
    icon: ClipboardCheck,
    hidden: true,
    element: <ClientPortalAction mode="reset" />,
  },
  {
    path: 'client-portal/suspend',
    label: 'Suspend Portal Access',
    icon: ClipboardCheck,
    hidden: true,
    element: <ClientPortalAction mode="suspend" />,
  },
  {
    path: 'audit-trail',
    label: 'Audit Trail',
    icon: FileClock,
    group: 'SYSTEM',
    element: <AuditTrail />,
  },
  {
    path: 'compliance',
    label: 'Security & Compliance',
    icon: LockKeyhole,
    group: 'SYSTEM',
    element: <Compliance />,
  },
  {
    path: 'feedback',
    label: 'Feedback',
    icon: MessageSquareText,
    group: 'SYSTEM',
    element: <Feedback />,
  },
  {
    path: 'settings',
    label: 'Profile Settings',
    icon: UserRoundCog,
    group: 'SYSTEM',
    element: <SettingsPage />,
  },
  {
    path: 'settings/upgrade',
    label: 'Upgrade Plan',
    icon: UserRoundCog,
    hidden: true,
    element: <UpgradePlan />,
  },
  {
    path: 'briefcase',
    label: 'Briefcase',
    icon: BriefcaseBusiness,
    hidden: true,
    element: <Documents />,
  },
]
