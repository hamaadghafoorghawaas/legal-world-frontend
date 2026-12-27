import { Navigate } from 'react-router-dom'
import {
  BadgeDollarSign,
  Bell,
  BookOpen,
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
import AskLexAI from '../pages/lex-ai/AskLexAI'
import Library from '../pages/library/Library'
import LibraryRecord from '../pages/library/LibraryRecord'
import AccountingExpenses from '../pages/billing/AccountingExpenses'
import AuthFlow from '../pages/AuthFlow'
import AddCase from '../pages/case-management/AddCase'
import AddClient from '../pages/clients/AddClient'
import AddCommunicationNote from '../pages/case-management/AddCommunicationNote'
import AddDeadline from '../pages/hearing/AddDeadline'
import AddExpense from '../pages/billing/AddExpense'
import AddHearing from '../pages/hearing/AddHearing'
import HearingDetails from '../pages/hearing/HearingDetails'
import AddMember from '../pages/team/AddMember'
import AddTask from '../pages/task-reminder/AddTask'
import ApprovalsWorkflow from '../pages/case-management/ApprovalsWorkflow'
import AssignWork from '../pages/team/AssignWork'
import AuditTrail from '../pages/AuditTrail'
import Billing from '../pages/billing/Billing'
import Clients from '../pages/clients/Clients'
import ClientDetails from '../pages/clients/ClientDetails'
import ClientPortal from '../pages/clients/ClientPortal'
import ClientPortalAction from '../pages/clients/ClientPortalAction'
import ClientLedger from '../pages/billing/ClientLedger'
import CommunicationsNotes from '../pages/case-management/CommunicationsNotes'
import Compliance from '../pages/Compliance'
import ConflictCheck from '../pages/conflict-check/ConflictCheck'
import ConflictCheckDetails from '../pages/conflict-check/ConflictCheckDetails'
import ConflictCheckErrorBoundary from '../pages/conflict-check/ConflictCheckErrorBoundary'
import CourtDeadlines from '../pages/hearing/CourtDeadlines'
import CreateInvoice from '../pages/billing/CreateInvoice'
import CreateFolder from '../pages/briefcase/CreateFolder'
import Cases from '../pages/case-management/Cases'
import CaseDetails from '../pages/case-management/CaseDetails'
import CaseDraftSaved from '../pages/case-management/CaseDraftSaved'
import CaseOpened from '../pages/CaseOpened'
import Dashboard from '../pages/dashboard/Dashboard'
import Documents from '../pages/briefcase/Documents'
import FolderDocuments from '../pages/briefcase/FolderDocuments'
import RecycleBin from '../pages/briefcase/RecycleBin'
import Drafting from '../pages/Drafting'
import Feedback from '../pages/feedback/Feedback'
import FilingChecklist from '../pages/hearing/FilingChecklist'
import IntakeEngagement from '../pages/IntakeEngagement'
import PartnerReports from '../pages/reports/PartnerReports'
import OtpVerification from '../pages/OtpVerification'
import PublicWebsite from '../pages/PublicWebsite'
import InvoiceDetails from '../pages/billing/InvoiceDetails'
import BillingReports from '../pages/billing/BillingReports'
import RunConflictCheck from '../pages/conflict-check/RunConflictCheck'
import SettingsPage from '../pages/settings/Settings'
import SuperAdminAuditLogs from '../pages/SuperAdminAuditLogs'
import SuperAdminAnalyticsSettings from '../pages/SuperAdminAnalyticsSettings'
import SuperAdminBillingPayments from '../pages/SuperAdminBillingPayments'
import SuperAdminAITokens from '../pages/SuperAdminAITokens'
import SuperAdminIndividualLawyers from '../pages/SuperAdminIndividualLawyers'
import SuperAdmin from '../pages/SuperAdmin'
import SuperAdminContentTemplates from '../pages/SuperAdminContentTemplates'
import SuperAdminFeedback from '../pages/SuperAdminFeedback'
import SuperAdminLawFirms from '../pages/SuperAdminLawFirms'
import SuperAdminNotifications from '../pages/SuperAdminNotifications'
import SuperAdminRolesPermissions from '../pages/SuperAdminRolesPermissions'
import SuperAdminStorage from '../pages/SuperAdminStorage'
import SuperAdminSubscriptions from '../pages/SuperAdminSubscriptions'
import SuperAdminSupportTickets from '../pages/SuperAdminSupportTickets'
import SuperAdminSystemSettings from '../pages/SuperAdminSystemSettings'
import SuperAdminUsers from '../pages/SuperAdminUsers'
import Tasks from '../pages/task-reminder/Tasks'
import Team from '../pages/team/Team'
import TeamPermissions from '../pages/team/TeamPermissions'
import UpgradePlan from '../pages/UpgradePlan'
import UploadDocuments from '../pages/briefcase/UploadDocuments'
import SubscriptionPaymentResult from '../pages/SubscriptionPaymentResult'

// Visitors see the public pricing page; signed-in users keep the upgrade screen.
function PricingEntry() {
  return window.localStorage.getItem('access_token') ? <UpgradePlan /> : <PublicWebsite page="pricing" />
}

export const appRoutes = [
  {
    path: 'product',
    label: 'Product',
    icon: FileText,
    hidden: true,
    element: <PublicWebsite page="product" />,
  },
  {
    path: 'solutions',
    label: 'Solutions',
    icon: FileText,
    hidden: true,
    element: <PublicWebsite page="solutions" />,
  },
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
    path: 'verify-otp',
    label: 'Verify OTP',
    icon: LockKeyhole,
    hidden: true,
    element: <OtpVerification />,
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
    element: <PricingEntry />,
  },
  {
    path: 'payment/success/:paymentId?',
    label: 'Payment Confirmation',
    icon: BadgeDollarSign,
    hidden: true,
    element: <SubscriptionPaymentResult />,
  },
  {
    path: 'payment/cancel/:paymentId?',
    label: 'Payment Cancelled',
    icon: BadgeDollarSign,
    hidden: true,
    element: <SubscriptionPaymentResult cancelled />,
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
    path: 'library',
    label: 'Library',
    icon: BookOpen,
    element: <Library />,
  },
  {
    // A record opens on its own page so it can be linked to and shared.
    path: 'library/:documentId',
    label: 'Library Record',
    icon: BookOpen,
    hidden: true,
    element: <LibraryRecord />,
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
    path: 'cases/view/:id',
    label: 'Case Details',
    icon: FolderKanban,
    hidden: true,
    element: <CaseDetails />,
  },
  {
    path: 'cases/edit/:id',
    label: 'Edit Case',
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
    path: 'clients/:id',
    label: 'Client Details',
    icon: UsersRound,
    hidden: true,
    element: <ClientDetails />,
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
    path: 'conflict-check/:id/edit',
    label: 'Edit Conflict Check',
    icon: ScanSearch,
    hidden: true,
    element: <RunConflictCheck />,
  },
  {
    path: 'conflict-check/:id',
    label: 'Conflict Check Details',
    icon: ScanSearch,
    hidden: true,
    element: <ConflictCheckErrorBoundary><ConflictCheckDetails /></ConflictCheckErrorBoundary>,
  },
  {
    path: 'court-deadlines',
    label: 'Hearings & Calendar',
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
    path: 'court-deadlines/:id/details',
    label: 'Hearing Details',
    icon: Gavel,
    hidden: true,
    element: <HearingDetails />,
  },
  {
    path: 'court-deadlines/:id',
    label: 'Open Hearing',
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
    path: 'court-deadlines/deadline/:id',
    label: 'Edit Deadline',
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
    path: 'documents/recycle-bin',
    label: 'Recycle Bin',
    icon: Files,
    hidden: true,
    element: <RecycleBin />,
  },
  {
    path: 'documents/:folderId/:fileId',
    label: 'Document Details',
    icon: FileText,
    hidden: true,
    element: <FolderDocuments />,
  },
  {
    path: 'documents/:folderId',
    label: 'Folder Documents',
    icon: Files,
    hidden: true,
    element: <FolderDocuments />,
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
    path: 'billing/detail',
    label: 'Invoice Details',
    icon: BadgeDollarSign,
    hidden: true,
    element: <InvoiceDetails />,
  },
  {
    path: 'billing/payment',
    label: 'Record Payment',
    icon: BadgeDollarSign,
    hidden: true,
    element: <Navigate replace to="/billing?payment=1" />,
  },
  {
    path: 'billing/ledger',
    label: 'Client Ledger',
    icon: BadgeDollarSign,
    hidden: true,
    element: <ClientLedger />,
  },
  {
    path: 'billing/archived',
    label: 'Archived Invoices',
    icon: BadgeDollarSign,
    hidden: true,
    element: <Billing archived />,
  },
  {
    path: 'billing/reports',
    label: 'Billing Reports',
    icon: BadgeDollarSign,
    hidden: true,
    element: <BillingReports />,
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
    label: 'Settings',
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
