import { useEffect, useState } from 'react'
import {
  ArrowUp,
  ArrowRight,
  BadgeDollarSign,
  Bot,
  BriefcaseBusiness,
  CalendarCheck,
  Clock3,
  BookOpenText,
  CheckCircle2,
  ChevronDown,
  Cloud,
  FileCheck2,
  FileText,
  FolderKanban,
  Gavel,
  Info,
  LayoutGrid,
  LockKeyhole,
  Mail,
  Menu,
  MessageSquareText,
  Phone,
  PlayCircle,
  Search,
  ShieldCheck,
  Star,
  Tags,
  UserRound,
  UsersRound,
  X,
  Zap,
} from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { baseUrl } from '../@utils/constants'
import { sendContactEmail } from '../services/publicWebsiteService'
import { trackConversion, trackEvent } from '../utils/analytics'
import PricingTerms from '../components/PricingTerms'
import Site from '../website/Site'

const features = [
  ['Ask Lex AI', Bot, 'Legal research, drafting, review, and matter intelligence in one assistant.'],
  ['AI Legal Research', Gavel, 'Find relevant statutes, case law, precedents, and legal principles faster.'],
  ['AI Drafting Assistant', FileText, 'Prepare notices, petitions, contracts, replies, agreements, and applications.'],
  ['Case Management', FolderKanban, 'Track matters, parties, courts, hearings, documents, notes, and status.'],
  ['Client CRM', UserRound, 'Manage clients, KYC, portal access, communication, billing, and follow-ups.'],
  ['Document Review', FileCheck2, 'Review files, identify risks, summarize content, and extract key clauses.'],
  ['My Briefcase', BriefcaseBusiness, 'Store case files, evidence, orders, drafts, and client documents securely.'],
  ['Billing & Invoicing', BadgeDollarSign, 'Create invoices, record payments, manage reminders, and track ledgers.'],
  ['Tasks & Reminders', CalendarCheck, 'Manage deadlines, court preparation, team work, and filing tasks.'],
  ['Calendar', CalendarCheck, 'Organize hearings, cause lists, dates, deadlines, and reminders.'],
  ['Communication Logs', MessageSquareText, 'Record calls, meetings, WhatsApp notes, instructions, and strategy notes.'],
  ['Team Collaboration', UsersRound, 'Assign work, share matters, and collaborate across firm members.'],
  ['Role Permissions', ShieldCheck, 'Control access for partners, associates, paralegals, accounts, and staff.'],
  ['Security & Audit Logs', LockKeyhole, 'Protect data with access control, audit trails, and secure storage.'],
  ['Client Portal', UsersRound, 'Share updates, documents, invoices, payments, messages, and approvals with clients.'],
  ['Firm Reports', BadgeDollarSign, 'Track performance, billing, matters, team activity, and firm-wide insights.'],
]

const individualFeatures = [
  'Ask Lex AI',
  'Case Management',
  'Client CRM',
  'Legal Drafting',
  'Document Review',
  'My Briefcase',
  'Billing & Invoicing',
  'Court Reminders',
]

const firmFeatures = [
  'Multi-user access',
  'Role-based permissions',
  'Team collaboration',
  'Shared case management',
  'Central document repository',
  'Billing & invoices',
  'Audit logs',
  'Admin dashboard',
  'Performance tracking',
]

const socialLinks = [
  ['Facebook'],
  ['X'],
  ['LinkedIn'],
  ['Instagram'],
  ['TikTok'],
  ['YouTube'],
]

const blogPosts = [
  {
    slug: 'legal-ai-for-pakistani-lawyers',
    category: 'Legal AI',
    type: 'Blog',
    date: 'May 28, 2026',
    readTime: '5 min read',
    icon: FileText,
    title: 'How Legal AI Helps Pakistani Lawyers Save Time',
    description: 'Practical ways lawyers can use Ask Lex AI for research, drafting, document review, and daily legal work.',
    points: ['Legal research support for statutes, case law, and precedents.', 'Drafting support for notices, petitions, replies, contracts, and applications.', 'Document review support for summaries, risks, clauses, and key facts.'],
    sections: [
      ['Why this matters', 'Legal work in Pakistan often requires careful research, repeated drafting, document review, client coordination, and hearing preparation. Legal AI helps lawyers reduce repetitive work while keeping professional judgment at the center.'],
      ['Practical use cases', 'Lawyers can use Ask Lex AI to research legal issues, prepare first drafts, summarize documents, compare facts, organize arguments, and create matter notes that can be reviewed before use.'],
      ['Professional control', 'AI should support lawyers, not replace them. Every AI-generated result should be reviewed, verified, and adapted to the facts, court, forum, and professional obligations of the matter.'],
    ],
  },
  {
    slug: 'connected-law-firm-workspace',
    category: 'Law Firm Management',
    type: 'Article',
    date: 'May 25, 2026',
    readTime: '7 min read',
    icon: BriefcaseBusiness,
    title: 'Why Law Firms Need One Connected Workspace',
    description: 'How firms can manage cases, clients, documents, billing, hearings, teams, and permissions in one place.',
    points: ['Shared matter records for partners, associates, and staff.', 'Central document storage with client and case links.', 'Billing, hearings, tasks, approvals, and reports connected to the same workspace.'],
    sections: [
      ['The problem with scattered tools', 'Many firms rely on separate files, chats, spreadsheets, paper diaries, and disconnected billing records. This makes it harder to track responsibility, deadlines, documents, and client communication.'],
      ['Connected legal operations', 'A connected workspace links clients, cases, documents, hearings, tasks, invoices, approvals, and reports so the firm can work from one reliable system.'],
      ['Better accountability', 'When work is assigned, tracked, and reviewed inside one workspace, partners and administrators can see progress, reduce missed follow-ups, and improve service quality.'],
    ],
  },
  {
    slug: 'secure-client-data',
    category: 'Client Data & Security',
    type: 'Blog',
    date: 'May 20, 2026',
    readTime: '6 min read',
    icon: ShieldCheck,
    title: 'Client Data, Security, and Legal Practice Management',
    description: 'A simple guide to protecting client records, documents, access, audit logs, and workspace data.',
    points: ['Tenant-specific workspaces for individuals and law firms.', 'Role-based access for law firm teams.', 'Audit logs, secure storage, and permission controls for sensitive legal data.'],
    sections: [
      ['Client confidentiality', 'Legal professionals handle sensitive client facts, documents, identity records, billing information, and strategy notes. A legal platform must keep this information separated and controlled.'],
      ['Workspace isolation', 'Each individual lawyer, law firm, and enterprise customer should have a separate workspace so cases, clients, documents, invoices, AI chats, and settings are not mixed with another tenant.'],
      ['Access control', 'Role-based permissions help firms decide who can view, edit, approve, download, bill, assign, or manage work across the organization.'],
    ],
  },
  {
    slug: 'court-deadline-management',
    category: 'Case Management',
    type: 'Article',
    date: 'May 15, 2026',
    readTime: '4 min read',
    icon: CalendarCheck,
    title: 'Court Deadline Management Made Easy',
    description: 'Never miss a deadline again. Automate reminders, hearings, tasks, and follow-ups effortlessly.',
    points: ['Track hearings and filing dates in one calendar.', 'Create reminders for lawyers and support staff.', 'Connect deadlines with cases, clients, and documents.'],
    sections: [
      ['Deadline discipline', 'Court work depends on timely filing, preparation, client coordination, and evidence collection. A missed date can create risk for the client and the lawyer.'],
      ['Connected reminders', 'Legal World connects hearings, tasks, deadlines, documents, and responsible people so preparation is easier to track.'],
      ['Daily visibility', 'Dashboards and reminders help lawyers see urgent work first and keep routine follow-ups from disappearing.'],
    ],
  },
  {
    slug: 'scaling-law-firms',
    category: 'Law Firm Management',
    type: 'Blog',
    date: 'May 12, 2026',
    readTime: '9 min read',
    icon: UsersRound,
    title: 'Best Practices for Scaling Your Law Firm',
    description: 'Proven strategies to improve productivity, team collaboration, and client satisfaction.',
    points: ['Create clear roles and responsibilities.', 'Use shared matter workflows.', 'Review performance, billing, deadlines, and workload regularly.'],
    sections: [
      ['Standardize the workflow', 'Growing firms need repeatable systems for intake, conflict checks, case opening, document storage, billing, approvals, and reporting.'],
      ['Control access', 'Not every team member needs access to every document or invoice. Permissions protect sensitive work and make collaboration more professional.'],
      ['Measure performance', 'Firm reports help leadership understand workload, revenue, overdue work, and team activity.'],
    ],
  },
  {
    slug: 'ai-drafting-vs-manual-drafting',
    category: 'Legal Drafting',
    type: 'Article',
    date: 'May 08, 2026',
    readTime: '6 min read',
    icon: FileCheck2,
    title: 'AI Drafting vs Manual Drafting: What Lawyers Should Know',
    description: 'A comparison of AI-powered drafting and traditional drafting to help you choose the right approach.',
    points: ['AI can prepare structured first drafts quickly.', 'Manual review remains essential.', 'Lawyers should adapt every draft to facts, forum, law, and strategy.'],
    sections: [
      ['Speed and structure', 'AI drafting can help create first versions of notices, applications, replies, petitions, and agreements faster than starting from a blank page.'],
      ['Professional review', 'AI drafting does not remove the lawyer’s responsibility to check law, facts, court rules, tone, and client instructions.'],
      ['Best approach', 'Use AI for speed and structure, then apply legal judgment for final accuracy and strategy.'],
    ],
  },
  {
    slug: 'smart-billing-for-law-firms',
    category: 'Billing & Invoices',
    type: 'Blog',
    date: 'May 05, 2026',
    readTime: '6 min read',
    icon: BadgeDollarSign,
    title: 'Smart Billing & Invoicing for Law Firms',
    description: 'How automated billing, time tracking, and invoicing can improve cash flow and reduce administrative work.',
    points: ['Create invoices linked to cases and clients.', 'Track payments and outstanding amounts.', 'Send reminders and keep billing records clear.'],
    sections: [
      ['Billing clarity', 'Professional invoices help clients understand fees, services, payments, and outstanding balances.'],
      ['Connected ledgers', 'Linking invoices with cases, clients, payments, and reminders creates a clear financial record for the firm.'],
      ['Better follow-up', 'Payment reminders and ledgers reduce manual tracking and help firms keep cash flow visible.'],
    ],
  },
  {
    slug: 'ask-lex-ai-legal-assistant',
    category: 'Legal AI',
    type: 'Article',
    date: 'Apr 30, 2026',
    readTime: '6 min read',
    icon: Bot,
    title: 'Ask Lex AI: Your 24/7 Legal Assistant',
    description: 'Research faster, draft smarter, and review documents instantly with your AI legal assistant.',
    points: ['Use legal research, drafting, document review, and strategy modes.', 'Upload documents for review.', 'Save useful outputs into legal workflows.'],
    sections: [
      ['One AI workspace', 'Ask Lex AI is designed as a legal command center for research, drafting, review, strategy, and matter intelligence.'],
      ['Document-aware work', 'Lawyers can upload documents, summarize content, identify risks, extract key facts, and turn findings into drafts or notes.'],
      ['Case connection', 'AI conversations become more useful when linked with cases, clients, documents, and tasks.'],
    ],
  },
  {
    slug: 'legal-world-may-2026-update',
    category: 'Updates',
    type: 'Blog',
    date: 'Apr 28, 2026',
    readTime: '5 min read',
    icon: Bot,
    title: "What's New in Legal World: May 2026 Update",
    description: 'New features, performance improvements, and updates to help you work more efficiently.',
    points: ['Improved dashboard visibility.', 'Better responsive design for mobile users.', 'More complete workflows across cases, clients, documents, billing, and AI.'],
    sections: [
      ['Workspace improvements', 'Legal World continues to improve workspace separation, navigation, responsiveness, and module consistency for individual lawyers and law firms.'],
      ['Workflow improvements', 'Case, client, document, billing, task, approval, and AI workflows are becoming more complete and easier to follow.'],
      ['What comes next', 'Future improvements will continue focusing on reliability, role-based access, mobile usability, and professional legal operations.'],
    ],
  },
]

const watchGuides = [
  {
    slug: 'getting-started',
    duration: '03:45',
    stepCount: '6 Steps',
    title: 'Getting Started with Legal World',
    description: 'Learn how to sign in, choose your workspace, and open the right dashboard.',
    steps: ['Select Individual Lawyer or Law Firm workspace.', 'Open the dashboard and review daily work.', 'Use the sidebar to access cases, clients, documents, billing, and AI tools.'],
  },
  {
    slug: 'cases-and-clients',
    duration: '05:20',
    stepCount: '8 Steps',
    title: 'Managing Cases and Clients',
    description: 'See how to create matters, manage client records, and connect documents, billing, and tasks.',
    steps: ['Create or open a client profile.', 'Create a case and link client, court, parties, hearings, documents, and billing.', 'Use tasks and reminders to keep matter work moving.'],
  },
  {
    slug: 'ask-lex-ai',
    duration: '06:30',
    stepCount: '9 Steps',
    title: 'Using Ask Lex AI',
    description: 'Learn how to use Legal Research, Drafting, Document Review, and Legal Strategy from the AI workspace.',
    steps: ['Choose Legal Research, Drafting, Document Review, or Legal Strategy.', 'Ask your question or upload a document.', 'Save useful AI output to the relevant case or document workflow.'],
  },
  {
    slug: 'billing-payments',
    duration: '04:15',
    stepCount: '7 Steps',
    title: 'Billing, Invoices, and Payments',
    description: 'Watch how to create invoices, record payments, send reminders, and review billing activity.',
    steps: ['Create an invoice linked to a client or case.', 'Record payments and update ledger status.', 'Send reminders and review billing reports.'],
  },
  {
    slug: 'document-management',
    duration: '04:00',
    stepCount: '6 Steps',
    title: 'Document Management',
    description: 'Organize, upload, share, and manage documents securely across your workspace.',
    steps: ['Open My Briefcase.', 'Create a folder or upload documents.', 'Link files with clients, cases, and permissions.'],
  },
  {
    slug: 'task-calendar-management',
    duration: '03:50',
    stepCount: '6 Steps',
    title: 'Task and Calendar Management',
    description: 'Learn how to create tasks, set reminders, manage deadlines, and sync your calendar.',
    steps: ['Create a task or deadline.', 'Assign responsible people.', 'Track reminders from the dashboard and calendar.'],
  },
  {
    slug: 'user-management-permissions',
    duration: '04:40',
    stepCount: '7 Steps',
    title: 'User Management and Permissions',
    description: 'Add team members, assign roles, and control access with workspace permissions.',
    steps: ['Open Team & Users.', 'Add a lawyer or staff member.', 'Assign permissions and review access before saving.'],
  },
  {
    slug: 'reports-analytics',
    duration: '04:30',
    stepCount: '6 Steps',
    title: 'Reports and Analytics',
    description: "Explore how to generate insightful reports and track your firm's performance.",
    steps: ['Open Firm Reports.', 'Review case, billing, team, and workload insights.', 'Export or share reports where needed.'],
  },
  {
    slug: 'mobile-app-overview',
    duration: '03:20',
    stepCount: '5 Steps',
    title: 'Mobile App Overview',
    description: 'Get started with the Legal World mobile app and access your workspace on the go.',
    steps: ['Open Legal World on mobile.', 'Use responsive navigation.', 'Review urgent cases, reminders, and client updates.'],
  },
  {
    slug: 'security-data-protection',
    duration: '04:10',
    stepCount: '6 Steps',
    title: 'Security and Data Protection',
    description: 'Understand how Legal World keeps your data secure, private, and always protected.',
    steps: ['Review workspace isolation.', 'Use role-based permissions.', 'Check audit logs and sensitive access controls.'],
  },
]

const socialMeta = {
  Facebook: { id: 'facebook', description: 'Follow us on Facebook', href: 'https://www.facebook.com/legalworldOS' },
  X: { id: 'x', description: 'Follow us on X', href: 'https://x.com/Legalworldos' },
  LinkedIn: { id: 'linkedin', description: 'Connect with us on LinkedIn', href: 'https://www.linkedin.com/company/legalworldpak' },
  Instagram: { id: 'instagram', description: 'Follow us on Instagram', href: 'https://www.instagram.com/legalworldos/' },
  TikTok: { id: 'tiktok', description: 'Watch Legal World videos', href: 'https://www.tiktok.com/@legalworldos?_r=1&_t=ZS-96syRdQ5ffh' },
  YouTube: { id: 'youtube', description: 'Watch Legal World videos', href: 'https://www.youtube.com/@legalworldos' },
}

const whatsappNumber = '923019775260'
const seoBaseUrl = 'https://legalworld.ai'
const seoLogoUrl = `${seoBaseUrl}/legal-world-logo.jpg`
const seoKeywords = 'AI Legal Software Pakistan, Legal Operating System, Legal Technology Platform, AI Lawyer Assistant, Case Management Software, Legal Document Automation, Legal CRM, Law Firm Management Software, Legal Research Platform, Pakistan Legal Database, Legal AI Pakistan, Legal World'
const seoSocialProfiles = Object.values(socialMeta).map((item) => item.href)
const seoContactEmail = 'support@legalworld.ai'
const seoContactPhone = '+92 301 9775260'

function WhatsAppIcon() {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 32 32">
      <path d="M16.04 2.8A13.12 13.12 0 0 0 4.7 26.5L3 31l4.67-1.54A13.11 13.11 0 1 0 16.04 2.8Zm0 2.4a10.72 10.72 0 0 1 9.1 16.38 10.69 10.69 0 0 1-12.9 4.12l-.48-.22-2.78.92.9-2.66-.26-.5A10.72 10.72 0 0 1 16.04 5.2Zm-4.4 5.32c-.24 0-.62.08-.95.45-.33.36-1.25 1.22-1.25 2.98s1.28 3.46 1.46 3.7c.18.24 2.47 3.96 6.12 5.4 3.03 1.2 3.66.96 4.32.9.66-.06 2.13-.87 2.43-1.72.3-.85.3-1.57.21-1.72-.09-.15-.33-.24-.69-.42-.36-.18-2.13-1.05-2.46-1.17-.33-.12-.57-.18-.81.18-.24.36-.93 1.17-1.14 1.41-.21.24-.42.27-.78.09-.36-.18-1.52-.56-2.9-1.78-1.07-.96-1.8-2.14-2.01-2.5-.21-.36-.02-.56.16-.74.16-.16.36-.42.54-.63.18-.21.24-.36.36-.6.12-.24.06-.45-.03-.63-.09-.18-.81-1.95-1.11-2.67-.29-.7-.59-.6-.81-.61l-.68-.02Z" />
    </svg>
  )
}

function SocialIcon({ id }) {
  const icons = {
    facebook: <path d="M17.5 8.25h-2.3c-1.8 0-2.15.86-2.15 2.1v2.76h4.3l-.56 4.34h-3.74V28H8.57V17.45H4.83v-4.34h3.74V9.92c0-3.72 2.27-5.74 5.59-5.74 1.59 0 2.95.12 3.35.17v3.9Z" />,
    x: <path d="M18.48 14.2 29.42 2.5h-2.6L17.33 12.65 9.75 2.5H1l11.47 15.35L1 30.12h2.6l10.12-10.83 8.08 10.83h8.75L18.48 14.2Zm-3.58 3.83-1.17-1.54L4.49 4.46h4.5l7.46 9.72 1.17 1.54 9.7 12.63h-4.5l-7.92-10.32Z" />,
    linkedin: <path d="M7.15 9.98H2.68v14.4h4.47V9.98ZM4.92 3.62a2.59 2.59 0 1 0 0 5.18 2.59 2.59 0 0 0 0-5.18Zm20.47 16.3v-7.84c0-4.2-2.24-6.16-5.23-6.16-2.42 0-3.5 1.33-4.1 2.26V9.98h-4.47v14.4h4.47v-8.04c0-2.12.4-4.16 3.02-4.16 2.58 0 2.61 2.42 2.61 4.3v7.9h4.7Z" />,
    instagram: (
      <>
        <path d="M15 2.7c3.34 0 3.75.02 5.07.08 1.23.06 1.9.26 2.34.43.59.23 1.01.5 1.45.95.44.44.72.86.95 1.45.17.44.37 1.11.43 2.34.06 1.32.08 1.73.08 5.07s-.02 3.75-.08 5.07c-.06 1.23-.26 1.9-.43 2.34a3.9 3.9 0 0 1-.95 1.45 3.9 3.9 0 0 1-1.45.95c-.44.17-1.11.37-2.34.43-1.32.06-1.73.08-5.07.08s-3.75-.02-5.07-.08c-1.23-.06-1.9-.26-2.34-.43a3.9 3.9 0 0 1-1.45-.95 3.9 3.9 0 0 1-.95-1.45c-.17-.44-.37-1.11-.43-2.34-.06-1.32-.08-1.73-.08-5.07s.02-3.75.08-5.07c.06-1.23.26-1.9.43-2.34.23-.59.5-1.01.95-1.45.44-.44.86-.72 1.45-.95.44-.17 1.11-.37 2.34-.43 1.32-.06 1.73-.08 5.07-.08Zm0-2.26c-3.4 0-3.82.02-5.17.08-1.34.06-2.26.27-3.06.58a6.17 6.17 0 0 0-2.23 1.45 6.17 6.17 0 0 0-1.45 2.23c-.31.8-.52 1.72-.58 3.06-.06 1.35-.08 1.77-.08 5.17s.02 3.82.08 5.17c.06 1.34.27 2.26.58 3.06a6.17 6.17 0 0 0 1.45 2.23 6.17 6.17 0 0 0 2.23 1.45c.8.31 1.72.52 3.06.58 1.35.06 1.77.08 5.17.08s3.82-.02 5.17-.08c1.34-.06 2.26-.27 3.06-.58a6.43 6.43 0 0 0 3.68-3.68c.31-.8.52-1.72.58-3.06.06-1.35.08-1.77.08-5.17s-.02-3.82-.08-5.17c-.06-1.34-.27-2.26-.58-3.06a6.17 6.17 0 0 0-1.45-2.23A6.17 6.17 0 0 0 23.23 1.1c-.8-.31-1.72-.52-3.06-.58C18.82.46 18.4.44 15 .44Z" />
        <path d="M15 7.37A7.63 7.63 0 1 0 15 22.63 7.63 7.63 0 0 0 15 7.37Zm0 12.58A4.95 4.95 0 1 1 15 10a4.95 4.95 0 0 1 0 9.9Zm7.93-12.89a1.78 1.78 0 1 1-3.56 0 1.78 1.78 0 0 1 3.56 0Z" />
      </>
    ),
    tiktok: <path d="M21.68 8.18a8.2 8.2 0 0 0 4.8 1.54V5.2a4.2 4.2 0 0 1-.99-.12v3.56a8.2 8.2 0 0 1-4.8-1.54v9.26c0 4.63-3.76 8.38-8.39 8.38a8.36 8.36 0 0 1-4.66-1.41 8.38 8.38 0 0 0 14.04-6.17V8.18Zm1.25-3.5a4.8 4.8 0 0 1-1.25-2.8h-4.14v16.3a3.84 3.84 0 0 1-6.78 2.47 3.84 3.84 0 0 0 6.03-3.15V.99h4.12c.1 1.03.52 1.96 1.2 2.68.25.28.53.53.84.75l-.02.06ZM10.56 12.8a8.37 8.37 0 0 0-6.85 8.24c0 1.63.46 3.15 1.27 4.44a8.38 8.38 0 0 1 6.85-13.08v4.38a3.87 3.87 0 0 0-1.18-.18c-.24 0-.47.02-.7.06v-3.56c.23-.03.46-.05.7-.05.4 0 .78.03 1.16.09V8.55a8.7 8.7 0 0 0-1.25-.09v4.34Z" />,
    youtube: <path d="M29.38 7.78a3.76 3.76 0 0 0-2.65-2.66C24.4 4.5 15 4.5 15 4.5s-9.4 0-11.73.62A3.76 3.76 0 0 0 .62 7.78C0 10.11 0 15 0 15s0 4.89.62 7.22a3.76 3.76 0 0 0 2.65 2.66c2.33.62 11.73.62 11.73.62s9.4 0 11.73-.62a3.76 3.76 0 0 0 2.65-2.66C30 19.89 30 15 30 15s0-4.89-.62-7.22ZM12 19.5v-9l7.8 4.5L12 19.5Z" />,
  }

  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 30 30">
      {icons[id]}
    </svg>
  )
}

function SocialLinks() {
  return (
    <div className="website-socials" aria-label="Social media links">
      {socialLinks.map(([label], index) => {
        const item = socialMeta[label]

        return (
          <a
            aria-label={item.description}
            data-platform={item.id}
            href={item.href}
            key={label}
            rel="noopener noreferrer"
            style={{ '--social-index': index }}
            target="_blank"
          >
            <SocialIcon id={item.id} />
            <span className="website-social-tooltip" role="tooltip">
              <strong>{label}</strong>
              <small>{item.description}</small>
            </span>
          </a>
        )
      })}
    </div>
  )
}

function SocialSection() {
  return (
    <div className="website-social-section">
      <strong>Follow Legal World</strong>
      <p>Stay connected with Legal World across social platforms.</p>
      <SocialLinks />
    </div>
  )
}

function scrollToWebsiteSection(id) {
  if (typeof window === 'undefined') return

  const target = document.getElementById(id)
  if (!target) return

  const headerOffset = 96
  const top = target.getBoundingClientRect().top + window.scrollY - headerOffset
  window.scrollTo({ top: Math.max(top, 0), behavior: 'smooth' })
}

function useWebsiteSectionNavigation(closeMenus = () => {}) {
  const navigate = useNavigate()
  const location = useLocation()

  return (sectionId) => {
    closeMenus()

    if (location.pathname === '/' || location.pathname === '/website' || location.pathname === '/home') {
      scrollToWebsiteSection(sectionId)
      return
    }

    navigate('/')
    window.setTimeout(() => scrollToWebsiteSection(sectionId), 120)
  }
}

function WebsiteNav() {
  const [open, setOpen] = useState(false)
  const [resourcesOpen, setResourcesOpen] = useState(false)
  const closeMenus = () => {
    setOpen(false)
    setResourcesOpen(false)
  }
  const navigateSection = useWebsiteSectionNavigation(closeMenus)

  return (
    <header className="website-nav">
      <button aria-label="Go to Legal World homepage" className="website-brand website-brand-button" onClick={() => navigateSection('home')} type="button">
        <img src="/legal-world-logo.jpg" alt="Legal World" />
        <div>
          <strong>LEGAL WORLD</strong>
          <span>AI Powered Legal Operating System</span>
        </div>
      </button>
      <button aria-controls="website-mobile-menu" aria-label="Open website menu" aria-expanded={open} className="website-menu-button" onClick={() => setOpen((current) => !current)} type="button">
        {open ? <X size={21} /> : <Menu size={21} />}
      </button>
      <nav aria-label="Main website navigation" className={open ? 'is-open' : ''}>
        <button className="website-nav-section-link" onClick={() => navigateSection('home')} type="button">Home</button>
        <button className="website-nav-section-link website-about-scroll-link" onClick={() => navigateSection('about')} type="button">About Us</button>
        <Link className="website-mobile-nav-link" onClick={closeMenus} to="/website/about">About Us</Link>
        <button className="website-nav-section-link" onClick={() => navigateSection('features')} type="button">Features</button>
        <button className="website-nav-section-link" onClick={() => navigateSection('pricing')} type="button">Pricing</button>
        <Link className="website-mobile-nav-link" onClick={closeMenus} to="/website/faq">FAQ</Link>
        <div className="website-nav-dropdown">
          <button aria-expanded={resourcesOpen} onClick={() => setResourcesOpen(!resourcesOpen)} type="button">
            Resources <ChevronDown size={15} />
          </button>
          <div className={`website-nav-dropdown-menu ${resourcesOpen ? 'is-open' : ''}`}>
            <Link onClick={closeMenus} to="/blog">Articles & Blog</Link>
            <Link onClick={closeMenus} to="/watch-guides">Watch Guides</Link>
            <button onClick={() => navigateSection('faq')} type="button">FAQ</button>
            <button onClick={() => navigateSection('contact')} type="button">Contact</button>
          </div>
        </div>
      </nav>
      <div className="website-nav-actions">
        <Link className="website-signin" onClick={() => { trackEvent('sign_in_click', { source: 'website_header' }); closeMenus() }} to="/login">Sign In</Link>
        <Link className="website-primary-link" onClick={() => { trackEvent('sign_up_click', { source: 'website_header', account_type: 'individual' }); closeMenus() }} to="/signup/individual">Sign Up <ArrowRight size={20} /></Link>
      </div>
      <div className="website-mobile-menu-panel" hidden={!open} id="website-mobile-menu">
        <Link onClick={closeMenus} to="/website/about">About Us</Link>
        <button onClick={() => navigateSection('features')} type="button">Features</button>
        <button onClick={() => navigateSection('pricing')} type="button">Pricing</button>
        <Link onClick={closeMenus} to="/blog">Article and Blog</Link>
        <Link onClick={closeMenus} to="/watch-guides">Watch Guides</Link>
        <Link onClick={closeMenus} to="/website/faq">FAQ</Link>
        <button onClick={() => navigateSection('contact')} type="button">Contact</button>
      </div>
    </header>
  )
}

function WebsiteFooter() {
  const navigateSection = useWebsiteSectionNavigation()
  const footerLinks = [
    ['About Us', Info, 'about', 'section'],
    ['Features', LayoutGrid, 'features', 'section'],
    ['Pricing', Tags, 'pricing', 'section'],
    ['Watch Guides', PlayCircle, '/watch-guides', 'route'],
    ['Articles & Blog', FileText, '/blog', 'route'],
    ['Contact Us', Mail, 'contact', 'section'],
  ]
  const footerHighlights = [
    ['Secure', ShieldCheck],
    ['AI Powered', Zap],
    ['Cloud Based', Cloud],
  ]

  return (
    <>
      <footer className="website-footer">
        <div className="website-footer-brand">
          <button aria-label="Go to Legal World homepage" className="website-brand website-brand-button" onClick={() => navigateSection('home')} type="button">
            <img src="/legal-world-logo.jpg" alt="Legal World" />
            <div>
              <strong>LEGAL WORLD</strong>
              <span>AI Powered Legal Operating System</span>
            </div>
          </button>
          <p>Legal World helps lawyers and law firms manage legal work, AI research, drafting, documents, clients, billing, and secure operations in one platform.</p>
          <div className="website-footer-highlights">
            {footerHighlights.map(([title, Icon]) => (
              <div key={title}>
                <Icon size={30} />
                <strong>{title}</strong>
              </div>
            ))}
          </div>
        </div>
        <div className="website-footer-links">
          <strong>Quick Links</strong>
          <nav aria-label="Footer quick links">
            {footerLinks.map(([label, Icon, target, type]) => (
              type === 'route' ? (
                <Link key={label} to={target}>
                  <span><Icon size={21} />{label}</span>
                  <ArrowRight size={17} />
                </Link>
              ) : (
                <button key={label} onClick={() => navigateSection(target)} type="button">
                  <span><Icon size={21} />{label}</span>
                  <ArrowRight size={17} />
                </button>
              )
            ))}
          </nav>
        </div>
        <div className="website-footer-contact-panel">
          <strong>Need help?</strong>
          <div className="website-whatsapp-card">
            <WhatsAppIcon />
            <h3>Message Legal World directly on <span>WhatsApp</span>.</h3>
            <p>Our team is here to help you with anything you need.</p>
            <a aria-label="Message Legal World on WhatsApp" className="website-whatsapp-button" href={`https://wa.me/${whatsappNumber}`} rel="noopener noreferrer" target="_blank">
              <WhatsAppIcon /> Chat on WhatsApp <ArrowRight size={17} />
            </a>
          </div>
        </div>
        <div className="website-footer-social-row">
          <SocialSection />
          <button className="website-top-button website-footer-top-button" onClick={() => navigateSection('home')} type="button">
            <ArrowUp size={17} /> Back to Top
          </button>
        </div>
      </footer>
      <div className="website-footer-bottom">
        <span className="website-footer-copyright">&copy; 2026 Legal World. All Rights Reserved.</span>
        <nav aria-label="Legal website links">
          <Link to="/website/privacy-policy">Privacy Policy</Link>
          <Link to="/website/terms-of-services">Terms of Services</Link>
          <Link to="/website/disclaimer">Disclaimer</Link>
          <Link to="/website/refund-policy">Refund Policy</Link>
          <Link to="/website/cookies-policy">Cookies Policy</Link>
        </nav>
        <strong><ShieldCheck size={25} />Pakistan&apos;s AI Powered Legal Operating System</strong>
      </div>
    </>
  )
}

function HeroVisual() {
  const orbitModules = [
    ['Case Management', FolderKanban, 'is-case'],
    ['Client Management', UsersRound, 'is-client'],
    ['Hearing Management', CalendarCheck, 'is-hearing'],
    ['Document Management', FileText, 'is-documents'],
    ['Research Assistant', Search, 'is-research'],
    ['Billing & Invoicing', BadgeDollarSign, 'is-billing'],
    ['Reports & Analytics', Bot, 'is-reports'],
    ['AI Drafting', FileText, 'is-drafting'],
  ]

  return (
    <div className="website-hero-visual website-saas-hero-visual website-orbit-suite-visual" aria-hidden="true">
      <div className="website-suite-orbit-shell">
        <div className="website-suite-ring is-outer" />
        <div className="website-suite-ring is-middle" />
        <div className="website-suite-ring is-inner" />
        <div className="website-suite-axis is-horizontal" />
        <div className="website-suite-axis is-vertical" />
        <div className="website-suite-axis is-diagonal-one" />
        <div className="website-suite-axis is-diagonal-two" />
        <div className="website-suite-center">
          <img src="/legal-world-logo.jpg" alt="" />
        </div>
        {orbitModules.map(([title, Icon, className], index) => (
          <article className={`website-suite-node ${className}`} key={title} style={{ '--orbit-index': index }}>
            <span><Icon size={32} /></span>
            <h3>{title}</h3>
          </article>
        ))}
        {Array.from({ length: 10 }).map((_, index) => (
          <i className={`website-suite-dot is-${index + 1}`} key={index} />
        ))}
      </div>
    </div>
  )
}

function SectionHeader({ eyebrow, title, description }) {
  return (
    <div className="website-section-header">
      <span>{eyebrow}</span>
      <h2>{title}</h2>
      <p>{description}</p>
    </div>
  )
}

function FeatureGrid({ items = features }) {
  return (
    <div className="website-feature-grid">
      {items.map((item) => {
        const [title, IconOrText, description] = Array.isArray(item) ? item : [item, CheckCircle2, 'Built for practical legal work.']
        const Icon = typeof IconOrText === 'function' ? IconOrText : CheckCircle2

        return (
          <article className="website-feature-card" key={title}>
            <span><Icon size={24} /></span>
            <h3>{title}</h3>
            <p>{description}</p>
          </article>
        )
      })}
    </div>
  )
}

function PlanTeasers({ type }) {
  const plans = type === 'firm'
    ? ['Law Firm Starter', 'Law Firm Growth', 'Enterprise']
    : ['Individual Basic', 'Individual Pro']

  return (
    <div className="website-plan-teasers">
      {plans.map((plan) => (
        <article key={plan}>
          <ShieldCheck size={22} />
          <strong>{plan}</strong>
          <span>{plan === 'Enterprise' ? 'Custom needs' : 'Recommended plan'}</span>
          <Link to="/pricing">View Pricing <ArrowRight size={15} /></Link>
        </article>
      ))}
    </div>
  )
}

function AboutPreview() {
  return (
    <section className="website-about-section" id="about">
      <div className="website-about-media">
        <div className="website-about-photo website-founder-photo">
          <img src="/ceo-founder-madiha-afzal.png" alt="Co-Founder and CEO Mrs. Madiha Afzal" decoding="async" loading="lazy" />
        </div>
        <strong>Co- Founder & CEO Mrs. Madiha Afzal</strong>
      </div>
      <div className="website-about-content website-home-about-copy">
        <span className="website-pill"><ShieldCheck size={16} />About Us</span>
        <h2>About Us</h2>
        <p>Legal World is an AI-powered Legal Operating System built for lawyers, law firms, and legal professionals.</p>
        <p>Designed to replace fragmented tools and manual workflows, Legal World unifies legal research, intelligent drafting, case management, invoicing, and secure document management into one seamless platform.</p>
        <p>By combining legal expertise with advanced technology, Legal World helps legal professionals work smarter and faster, enabling more efficient legal practice and contributing to timely and effective delivery of justice.</p>
            <Link className="website-primary-button" onClick={() => trackEvent('sign_up_click', { source: 'website_plan_teaser', account_type: 'individual' })} to="/signup/individual">Sign Up <ArrowRight size={17} /></Link>
      </div>
    </section>
  )
}

function ContactSection() {
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')

  async function submitContactForm(event) {
    event.preventDefault()
    setSubmitting(true)
    setSubmitError('')

    const formData = new FormData(event.currentTarget)
    const name = formData.get('name') || ''
    const email = formData.get('email') || ''
    const phone = formData.get('phone') || ''
    const accountType = formData.get('accountType') || ''
    const message = formData.get('message') || ''

    try {
      await sendContactEmail({ name, email, phone, accountType, message })
      trackConversion('contact_sales_submission', { source: 'website_contact_form' })
      setSubmitted(true)
      event.currentTarget.reset()
    } catch (error) {
      setSubmitError(error.message || 'Unable to send contact email. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="website-contact-page" id="contact">
      <div>
        <span className="website-pill"><Mail size={16} />Contact Us</span>
        <h1>Talk to Legal World</h1>
        <p>Send your details and our team will help you choose the right workspace for your practice.</p>
      </div>
      <form className="website-contact-form" onSubmit={submitContactForm}>
        <label><span>Name</span><input name="name" placeholder="Enter your name" required /></label>
        <label><span>Email</span><input name="email" type="email" placeholder="Enter your email" required /></label>
        <label><span>Phone</span><input name="phone" placeholder="Enter your phone" required /></label>
        <label>
          <span>Account type</span>
          <select defaultValue="" name="accountType" required>
            <option value="" disabled>Select account type</option>
            <option>Individual Lawyer</option>
            <option>Law Firm</option>
            <option>Enterprise Inquiry</option>
          </select>
        </label>
        <label className="is-wide"><span>Message</span><textarea name="message" placeholder="How can we help?" required /></label>
        <button className="website-primary-button" disabled={submitting} type="submit"><Phone size={17} />{submitting ? 'Sending...' : 'Submit'}</button>
        {submitted && <p className="website-form-note">Your email has been sent to our support inbox.</p>}
        {submitError && <p className="website-form-note" role="alert">{submitError}</p>}
      </form>
    </section>
  )
}

function OnePagePricingSection() {
  const [billingCycle, setBillingCycle] = useState('monthly')
  const [salesModal, setSalesModal] = useState(null)
  const [demoComingSoon, setDemoComingSoon] = useState(null)
  const [salesSubmitted, setSalesSubmitted] = useState(false)
  const [plans, setPlans] = useState([])
  const [plansLoading, setPlansLoading] = useState(true)
  const [plansError, setPlansError] = useState('')

  useEffect(() => {
    let isMounted = true
    const loadPlans = async () => {
      setPlansLoading(true)
      setPlansError('')
      try {
        const response = await fetch(`${baseUrl}/account/subscription-plans/`)
        if (!response.ok) throw new Error('Unable to load pricing plans.')
        const data = await response.json()
        const rows = Array.isArray(data) ? data : Array.isArray(data.results) ? data.results : []
        if (isMounted) {
          setPlans(rows.map((plan) => ({
            audience: plan.audience || '',
            name: plan.name || plan.plan || '',
            color: plan.color || plan.tone || 'blue',
            monthly: plan.monthly || '',
            yearly: plan.yearly || '',
            route: plan.route || '/signup/individual',
            button: plan.button || 'Start Free Trial',
            popular: Boolean(plan.popular),
            features: Array.isArray(plan.features) ? plan.features : [],
          })))
        }
      } catch (error) {
        if (isMounted) setPlansError(error.message || 'Unable to load pricing plans.')
      } finally {
        if (isMounted) setPlansLoading(false)
      }
    }
    loadPlans()
    return () => {
      isMounted = false
    }
  }, [])
  const closeSalesModal = () => {
    setSalesModal(null)
    setSalesSubmitted(false)
  }
  const closeDemoComingSoon = () => setDemoComingSoon(null)
  const submitSalesForm = (event) => {
    event.preventDefault()
    trackConversion('contact_sales_submission', { plan_name: salesModal || 'unknown', source: 'website_pricing' })
    setSalesSubmitted(true)
  }

  return (
    <section className="website-pricing-full" id="pricing">
      <div className="website-pricing-head">
        <h2>Choose the Right Plan for Your Legal Practice</h2>
        <p>Start with a 7-day free trial. Cancel anytime.</p>
        <div className="website-pricing-toggle" aria-label="Billing cycle">
          <button className={billingCycle === 'monthly' ? 'is-active' : ''} onClick={() => setBillingCycle('monthly')} type="button">Monthly</button>
          <button className={billingCycle === 'yearly' ? 'is-active' : ''} onClick={() => setBillingCycle('yearly')} type="button">Yearly</button>
          <span>Save 16.67%</span>
          <small>Save more with yearly billing</small>
        </div>
      </div>

      <div className="website-pricing-grid">
        {plansLoading && <p className="website-faq-state">Loading pricing plans...</p>}
        {!plansLoading && plansError && <p className="website-faq-state">{plansError}</p>}
        {!plansLoading && !plansError && plans.length === 0 && <p className="website-faq-state">No pricing plans are available right now.</p>}
        {!plansLoading && !plansError && plans.map((plan) => {
          const price = billingCycle === 'monthly' ? plan.monthly : plan.yearly
          const alternate = billingCycle === 'monthly' ? `${plan.yearly} /year` : `${plan.monthly} /month`

          return (
          <article className={`website-pricing-card is-${plan.color} ${plan.popular ? 'is-popular' : ''}`} key={plan.name}>
            {plan.popular && <div className="website-pricing-popular"><CheckCircle2 size={14} />MOST POPULAR</div>}
            <div className="website-pricing-icon">
              {plan.name === 'Enterprise' ? <ShieldCheck size={28} /> : plan.audience === 'Law Firm' ? <UsersRound size={28} /> : <UserRound size={28} />}
            </div>
            <span>{plan.audience}</span>
            <h3>{plan.name}</h3>
            <strong>{price}<small>{price === 'Custom Pricing' ? '' : billingCycle === 'monthly' ? '/month' : '/year'}</small></strong>
            <em>{price === 'Custom Pricing' ? 'Custom' : alternate}</em>
            <ul>
              {plan.features.map((feature) => (
                <li key={feature}><CheckCircle2 size={15} />{feature}</li>
              ))}
            </ul>
            {plan.audience === 'Law Firm' ? (
              <button className="website-pricing-button" onClick={() => {
                trackEvent('pricing_plan_selected', { plan_name: plan.name, audience: plan.audience, billing_cycle: billingCycle, source: 'website_pricing' })
                if (plan.name !== 'Enterprise') setDemoComingSoon(plan.name)
                else setSalesModal(plan.name)
              }} type="button">{plan.button}</button>
            ) : (
              <Link className="website-pricing-button" onClick={() => trackEvent('pricing_plan_selected', { plan_name: plan.name, audience: plan.audience, billing_cycle: billingCycle, source: 'website_pricing' })} to={plan.route}>{plan.button}</Link>
            )}
          </article>
          )
        })}
      </div>
      <PricingTerms />

      {salesModal && (
        <div className="pricing-sales-modal" role="dialog" aria-modal="true" aria-labelledby="website-sales-title">
          <div className="pricing-sales-panel">
            <button aria-label="Close Contact Sales" className="pricing-sales-close" onClick={closeSalesModal} type="button"><X size={18} /></button>
            {salesSubmitted ? (
              <div className="pricing-sales-success">
                <CheckCircle2 size={42} />
                <h3>Thank you. Our sales team will contact you soon.</h3>
                <button className="website-pricing-button" onClick={closeSalesModal} type="button">Close</button>
              </div>
            ) : (
              <>
                <h3 id="website-sales-title">Contact Sales</h3>
                <p>{salesModal === 'Enterprise' ? 'Tell us about your enterprise requirements.' : `Book a demo for Law Firm ${salesModal}.`}</p>
                <form className="pricing-sales-form" onSubmit={submitSalesForm}>
                  <label><span>Full Name</span><input required /></label>
                  <label><span>Email Address</span><input type="email" required /></label>
                  <label><span>Phone Number</span><input required /></label>
                  <label><span>Organization / Law Firm Name</span><input required /></label>
                  <label><span>Role / Designation</span><input /></label>
                  <label><span>Number of Users</span><input /></label>
                  <label><span>Required Storage</span><input /></label>
                  <label><span>Estimated AI Usage / Tokens</span><input /></label>
                  <label className="is-wide"><span>Message / Requirements</span><textarea rows="4" /></label>
                  <button className="website-pricing-button is-wide" type="submit">Submit</button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
      {demoComingSoon && (
        <div className="pricing-sales-modal" role="dialog" aria-modal="true" aria-labelledby="website-demo-title">
          <div className="pricing-sales-panel pricing-coming-soon-panel">
            <button aria-label="Close Coming Soon" className="pricing-sales-close" onClick={closeDemoComingSoon} type="button"><X size={18} /></button>
            <div className="pricing-sales-success">
              <CheckCircle2 size={42} />
              <h3 id="website-demo-title">Coming Soon</h3>
              <p>Demo booking for the Law Firm {demoComingSoon} plan will be available soon.</p>
              <button className="website-pricing-button" onClick={closeDemoComingSoon} type="button">Close</button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

function FAQSection({ className = '' }) {
  const [faqItems, setFaqItems] = useState([])
  const [faqStatus, setFaqStatus] = useState('loading')

  useEffect(() => {
    let active = true

    setFaqStatus('loading')
    fetch(`${baseUrl}/faq/public/`)
      .then((response) => response.ok ? response.json() : Promise.reject(new Error('Unable to load FAQs.')))
      .then((data) => {
        if (!active) return
        const items = Array.isArray(data) ? data : Array.isArray(data?.results) ? data.results : []
        setFaqItems(items.map((item) => ({ question: item.question, answer: item.answer })))
        setFaqStatus('ready')
      })
      .catch(() => {
        if (!active) return
        setFaqItems([])
        setFaqStatus('error')
      })

    return () => {
      active = false
    }
  }, [])

  return (
    <section className={`website-section ${className}`.trim()} id="faq">
      <SectionHeader eyebrow="FAQ" title="Frequently Asked Questions" description="Simple answers for lawyers and law firms evaluating Legal World." />
      <div className="website-faq-grid">
        {faqStatus === 'loading' && <p>Loading FAQs...</p>}
        {faqStatus === 'error' && <p>FAQs are currently unavailable.</p>}
        {faqStatus === 'ready' && !faqItems.length && <p>No FAQs have been published yet.</p>}
        {faqItems.map(({ question, answer }) => (
          <details key={question}>
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  )
}

function FAQPage() {
  return <FAQSection />
}

function HomePage() {
  const navigateSection = useWebsiteSectionNavigation()
  const heroStats = [
    ['5,000+', 'Legal Professionals Trust Us', UsersRound],
    ['50,000+', 'Cases Managed', BriefcaseBusiness],
    ['200,000+', 'Documents Secured', FileText],
    ['99.9%', 'Uptime & Reliability', ShieldCheck],
  ]

  return (
    <>
      <section className="website-hero" id="home">
        <div className="website-hero-copy">
          <span className="website-pill"><ShieldCheck size={16} />Secure. Trusted. Built for Legal Professionals.</span>
          <h1>
            <span>Pakistan&apos;s Most</span>
            <span className="website-hero-title-accent">Advanced AI Powered</span>
            <span>Legal Operating System</span>
          </h1>
          <div className="website-hero-actions">
            <button className="website-primary-button" onClick={() => navigateSection('pricing')} type="button">Get Started Now <ArrowRight size={17} /></button>
            <button className="website-secondary-button" onClick={() => navigateSection('features')} type="button">Explore Features <PlayCircle size={18} /></button>
          </div>
        </div>
        <HeroVisual />
      </section>

      <section className="website-hero-stats" aria-label="Legal World trust metrics">
        {heroStats.map(([value, label, Icon]) => (
          <article key={label}>
            <Icon size={42} />
            <div><strong>{value}</strong><span>{label}</span></div>
          </article>
        ))}
      </section>

      <section className="website-section" id="features">
        <SectionHeader eyebrow="Features" title="Everything legal teams need in one secure place" description="Legal World brings AI, matter management, documents, clients, billing, and daily legal operations into one connected platform." />
        <FeatureGrid />
      </section>

      <OnePagePricingSection />
      <AboutPreview />
      <FAQSection className="website-home-mobile-hidden-faq" />
      <ContactSection />
    </>
  )
}

function IndividualPage() {
  return (
    <>
      <section className="website-page-hero">
        <span className="website-pill"><UserRound size={16} />Individual Lawyers</span>
        <h1>Built for solo lawyers and independent advocates</h1>
        <p>Legal World helps individual lawyers save drafting time, organize cases, manage clients professionally, access legal AI tools, and start with an affordable plan.</p>
        <div className="website-hero-actions">
          <Link className="website-primary-button" onClick={() => trackEvent('sign_up_click', { source: 'individual_page', account_type: 'individual' })} to="/signup/individual">Start Free Trial <ArrowRight size={17} /></Link>
          <Link className="website-secondary-button" to="/pricing">View Pricing</Link>
        </div>
      </section>
      <section className="website-section">
        <SectionHeader eyebrow="Why Legal World" title="Why individual lawyers need Legal World" description="Independent lawyers need speed, organization, secure storage, client control, and AI support without the complexity of firm software." />
        <FeatureGrid items={individualFeatures} />
      </section>
      <section className="website-section">
        <SectionHeader eyebrow="Recommended Plans" title="Start with the plan that matches your practice" description="Individual Basic and Individual Pro are designed for solo practitioners and independent advocates." />
        <PlanTeasers />
      </section>
    </>
  )
}

function LawFirmPage() {
  return (
    <>
      <section className="website-page-hero">
        <span className="website-pill"><UsersRound size={16} />Law Firms</span>
        <h1>Built for teams, partners, associates, and administrators</h1>
        <p>Legal World helps law firms standardize operations, improve accountability, manage branches and departments, secure client data, and track work across the firm.</p>
        <div className="website-hero-actions">
          <Link className="website-primary-button" to="/website/contact">Book Demo <ArrowRight size={17} /></Link>
          <Link className="website-secondary-button" onClick={() => trackEvent('contact_sales_click', { source: 'law_firms_page' })} to="/website/contact">Contact Sales</Link>
          <Link className="website-secondary-button" to="/pricing">View Pricing</Link>
        </div>
      </section>
      <section className="website-section">
        <SectionHeader eyebrow="Law Firm Platform" title="Complete operating system for law firms" description="Coordinate teams, permissions, shared case work, documents, billing, audit logs, admin workflows, and performance tracking." />
        <FeatureGrid items={firmFeatures} />
      </section>
      <section className="website-section">
        <SectionHeader eyebrow="Recommended Plans" title="Plans for growing and enterprise firms" description="Law Firm Starter, Law Firm Growth, and Enterprise support team-based legal operations." />
        <PlanTeasers type="firm" />
      </section>
    </>
  )
}

function FeaturesPage() {
  return (
    <section className="website-section">
      <SectionHeader eyebrow="Features" title="All major Legal World features" description="A complete legal operating system for AI-powered practice management." />
      <FeatureGrid />
    </section>
  )
}

function AskLexPage() {
  return (
    <section className="website-split-page">
      <div>
        <span className="website-pill"><Bot size={16} />Ask Lex AI</span>
        <h1>Your legal AI assistant for research, drafting, review, and strategy</h1>
        <p>Ask Lex AI supports legal research, drafting, document review, case strategy, case law assistance, and legal workflow support.</p>
        <div className="website-hero-actions">
          <Link className="website-primary-button" to="/ask-lex-ai">Open Ask Lex AI <ArrowRight size={17} /></Link>
          <Link className="website-secondary-button" to="/pricing">Get Started</Link>
        </div>
      </div>
      <FeatureGrid items={['Legal research', 'Drafting', 'Document review', 'Case strategy', 'Case law assistance', 'Legal workflow support']} />
    </section>
  )
}

function SecurityPage() {
  return (
    <section className="website-section">
      <SectionHeader eyebrow="Legal World" title="Pakistan's AI Powered Legal Operating System" description="Manage cases, clients, documents, billing, drafting, research, and legal workflows in one secure platform." />
      <FeatureGrid items={features.slice(0, 4)} />
    </section>
  )
}

function AboutPage() {
  return (
    <>
      <AboutPreview />
      <section className="website-section">
        <SectionHeader eyebrow="Our Focus" title="Modern legal practice for Pakistan" description="Legal World is Pakistan's AI Powered Legal Operating System designed to help lawyers and law firms modernize legal practice through AI, automation, and secure digital workflows." />
        <div className="website-user-cards">
          <article>
            <Bot size={34} />
            <h2>AI and automation</h2>
            <p>Legal World helps reduce manual work through AI research, drafting, review, and workflow support.</p>
          </article>
          <article>
            <ShieldCheck size={34} />
            <h2>Secure legal operations</h2>
            <p>Legal World helps lawyers and firms improve organization, secure client data, and manage modern digital legal operations.</p>
          </article>
        </div>
      </section>
      <FAQSection />
    </>
  )
}

function ContactPage() {
  return <ContactSection />
}

function BlogPage() {
  const featuredPost = blogPosts[0]
  const FeaturedIcon = featuredPost.icon

  return (
    <section className="website-section website-resource-index website-blog-index" id="blog">
      <div className="website-resource-hero">
        <div>
          <span className="website-resource-eyebrow">Blog</span>
          <h1>Legal World Articles & Blog</h1>
          <p>Helpful articles, legal technology insights, AI guidance, and practice management resources for lawyers, law firms, and legal teams.</p>
          <label className="website-resource-search">
            <Search size={18} />
            <input placeholder="Search articles..." />
          </label>
        </div>
        <div className="website-resource-illustration website-blog-illustration" aria-hidden="true">
          <FileText size={108} />
          <BookOpenText size={54} />
          <span />
        </div>
      </div>

      <article className="website-featured-article">
        <div>
          <span className="website-featured-badge"><Star size={14} />Featured</span>
          <small>{featuredPost.category}</small>
          <h2>How AI Is Transforming Legal Practice in Pakistan</h2>
          <p>Discover how lawyers and law firms are using AI-powered legal research, drafting, document review, and automation to save time and improve client service.</p>
          <div className="website-card-meta">
            <span><CalendarCheck size={15} />June 10, 2026</span>
            <span><Clock3 size={15} />8 min read</span>
          </div>
          <Link className="website-primary-button" to={`/blog/${featuredPost.slug}`}>Read Article <ArrowRight size={16} /></Link>
        </div>
        <div className="website-featured-visual" aria-hidden="true">
          <FeaturedIcon size={86} />
          <Gavel size={164} />
        </div>
      </article>

      <div className="website-resource-grid website-blog-grid">
        {blogPosts.map((post) => {
          const Icon = post.icon

          return (
            <article className="website-resource-tile" key={post.title}>
              <div className="website-resource-tile-head">
                <span className="website-resource-icon"><Icon size={28} /></span>
                <small>{post.type}</small>
              </div>
              <span className="website-resource-category">{post.category}</span>
              <h2>{post.title}</h2>
              <p>{post.description}</p>
              <div className="website-card-meta">
                <span><CalendarCheck size={14} />{post.date}</span>
                <span><Clock3 size={14} />{post.readTime}</span>
              </div>
            <Link to={`/blog/${post.slug}`}>Read Article <ArrowRight size={15} /></Link>
            </article>
          )
        })}
      </div>

      <div className="website-resource-pagination">
        <button type="button">Load More Articles <ChevronDown size={15} /></button>
        <nav aria-label="Blog pages">
          <span>1</span>
          <span>2</span>
          <span>3</span>
          <span>...</span>
          <span>10</span>
          <ArrowRight size={16} />
        </nav>
      </div>
    </section>
  )
}

function WatchGuidesPage() {
  return (
    <section className="website-section website-resource-index website-guides-index" id="watch-guides">
      <div className="website-resource-hero">
        <div>
          <span className="website-resource-eyebrow">Watch Guides</span>
          <h1>Legal World Watch Guides</h1>
          <p>Short video guides to help users understand each Legal World module step by step.</p>
          <label className="website-resource-search">
            <Search size={18} />
            <input placeholder="Search watch guides..." />
          </label>
        </div>
        <div className="website-resource-illustration website-guide-illustration" aria-hidden="true">
          <PlayCircle size={118} />
          <BookOpenText size={54} />
          <span />
        </div>
      </div>

      <div className="website-resource-grid website-guide-grid">
        {watchGuides.map((guide) => (
          <article className="website-guide-tile" key={guide.title}>
            <div className="website-guide-icon"><PlayCircle size={34} /></div>
            <h2>{guide.title}</h2>
            <p>{guide.description}</p>
            <div className="website-card-meta">
              <span><Clock3 size={17} />{guide.duration}</span>
              <span><BookOpenText size={17} />{guide.stepCount}</span>
            </div>
            <Link onClick={() => trackEvent('watch_guide_click', { guide_slug: guide.slug, guide_title: guide.title, source: 'watch_guides_index' })} to={`/watch-guides/${guide.slug}`}>Watch Guide <ArrowRight size={16} /></Link>
          </article>
        ))}
      </div>
    </section>
  )
}

function BlogArticlePage({ slug }) {
  const location = useLocation()
  const routeSlug = slug || location.pathname.split('/').filter(Boolean).pop()
  const post = blogPosts.find((item) => item.slug === routeSlug) || blogPosts[0]
  const Icon = post.icon

  return (
    <article className="website-section website-resource-detail website-article-detail">
      <Link className="website-back-link" to="/blog">← Back to Blog</Link>
      <span className="website-pill"><Icon size={16} />{post.category}</span>
      <h1>{post.title}</h1>
      <p>{post.description}</p>
      <div className="website-card-meta website-detail-meta">
        <span><CalendarCheck size={16} />{post.date}</span>
        <span><Clock3 size={16} />{post.readTime}</span>
        <span><FileText size={16} />{post.type}</span>
      </div>
      <div className="website-resource-card">
        <h2>Overview</h2>
        <p>{post.description}</p>
        {post.sections.map(([heading, body]) => (
          <section key={heading}>
            <h2>{heading}</h2>
            <p>{body}</p>
          </section>
        ))}
        <h2>Key points</h2>
        <ul>
          {post.points.map((point) => <li key={point}>{point}</li>)}
        </ul>
        <h2>How Legal World helps</h2>
        <p>Legal World brings AI, cases, clients, documents, billing, tasks, hearings, permissions, and secure workflows into one professional legal operating system.</p>
        <Link className="website-primary-button" to="/pricing">View Plans <ArrowRight size={17} /></Link>
      </div>
    </article>
  )
}

function WatchGuideDetailPage({ slug }) {
  const location = useLocation()
  const routeSlug = slug || location.pathname.split('/').filter(Boolean).pop()
  const guide = watchGuides.find((item) => item.slug === routeSlug) || watchGuides[0]

  return (
    <section className="website-section website-resource-detail">
      <Link className="website-back-link" to="/watch-guides">← Back to Watch Guides</Link>
      <span className="website-pill"><PlayCircle size={16} />Watch Guides</span>
      <h1>{guide.title}</h1>
      <p>{guide.description}</p>
      <div className="website-card-meta website-detail-meta">
        <span><Clock3 size={16} />{guide.duration}</span>
        <span><BookOpenText size={16} />{guide.stepCount}</span>
      </div>
      <div className="website-guide-layout">
        <div
          className="website-video-frame"
          onClick={() => trackEvent('watch_guide_video_click', { guide_slug: guide.slug, guide_title: guide.title })}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              trackEvent('watch_guide_video_click', { guide_slug: guide.slug, guide_title: guide.title })
            }
          }}
          role="button"
          tabIndex={0}
        >
          <PlayCircle size={62} />
          <strong>Video guide coming soon</strong>
          <span>{guide.title}</span>
        </div>
        <div className="website-resource-card">
          <h2>What this guide covers</h2>
          <ol>
            {guide.steps.map((step) => <li key={step}>{step}</li>)}
          </ol>
          <h2>Recommended next step</h2>
          <p>Open Legal World and follow the same steps inside your workspace to complete the workflow with real data.</p>
          <Link className="website-primary-button" onClick={() => trackEvent('sign_in_click', { source: 'watch_guide_detail' })} to="/login">Open Legal World <ArrowRight size={17} /></Link>
        </div>
      </div>
    </section>
  )
}

const legalPages = {
  privacy: {
    eyebrow: 'Privacy Policy',
    title: 'Privacy Policy for Legal World',
    updated: '21 December 2026',
    description: 'Legal World is committed to protecting the privacy and confidentiality of its users. This Privacy Policy explains how we collect, use, disclose, and safeguard information when you access or use our website and mobile application. By using our services, you acknowledge that you have read and understood this Privacy Policy.',
    sections: [
      ['Personal Information', 'We may collect personal information including, but not limited to, your name, email address, contact number, billing information, and any other details voluntarily provided during account registration or while using our services.'],
      ['Usage Information', 'We collect information relating to your interaction with the platform, such as pages accessed, search queries performed, features used, and time spent on the website or mobile application.'],
      ['Device and Technical Information', 'We may collect technical data including IP address, browser type, operating system, device identifiers, and other diagnostic data to enhance system performance, security, and reliability.'],
      ['Cookies and Tracking Technologies', 'Legal World uses cookies and similar technologies to analyze platform usage, improve functionality, enhance user experience, and maintain system security.'],
      ['How We Use Your Information', 'The information collected by Legal World is used solely for legitimate business and operational purposes, including providing access to legal research, drafting, case management, and billing services; processing payments and managing subscriptions; maintaining platform functionality and improving system performance; analyzing usage trends to enhance user experience; communicating service-related updates, notifications, and support messages; and preventing fraud, ensuring data security, and protecting the integrity of the platform. Any marketing communications are sent only where legally permitted, and users may opt out of such communications at any time.'],
      ['Sharing and Disclosure of Information', 'Legal World does not sell or rent personal information to third parties. Information may be shared only where necessary with trusted service providers engaged for purposes such as payment processing, hosting, analytics, or technical support, and solely to the extent required to perform those services. Information may also be disclosed where required by applicable law, regulation, or legal process, or where such disclosure is necessary to protect the rights, safety, and security of Legal World, its users, or the public. All third-party service providers are contractually obligated to maintain confidentiality and to comply with applicable data protection and privacy standards.'],
      ['Client Data and Confidentiality', 'Lawyers and law firms store information about their own clients and matters in Legal World, such as client details, case records, hearings, tasks, invoices and documents ("client data"). You remain responsible for that client data and for your duty of confidentiality to your clients; Legal World processes it only to provide the service to you and on your instructions. Client data is visible only to your account and, for a firm workspace, to the members you give access to. Legal World staff do not open client data except when you ask for support, when it is needed to keep the service secure, or when the law requires it. We do not sell client data or use it for advertising.'],
      ['AI Processing', 'Some features use artificial intelligence: Ask Lex AI, AI drafting, and the optional AI summary and date and party extraction for documents in My Briefcase. AI processing happens only when you use one of these features; uploading a document without choosing an AI option does not send it to an AI provider. When you do use one, the text you enter and any document you choose to include are sent to an AI service provider to produce the answer. We currently use DeepSeek for text requests and OpenAI for requests that include documents or images. These providers are located outside Pakistan and process the content under their own terms. AI output can be incomplete or wrong and must be checked by a qualified lawyer before it is relied on. Do not include client information in an AI request unless you are satisfied it is appropriate for that matter.'],
      ['Where Your Data Is Stored', 'Legal World is a cloud service. Account and workspace records are kept in a managed cloud database, and uploaded files are kept in cloud storage operated by DigitalOcean in its Bangalore, India region. Documents in My Briefcase are stored as private files and opened only through short-lived links. Data is encrypted in transit between your device and Legal World. Because our hosting and AI providers are located outside Pakistan, using Legal World involves transferring your data outside Pakistan.'],
      ['Data Retention', 'We keep your account and client data for as long as your account is active, so that your records remain available to you. Documents you delete from My Briefcase move to the Recycle Bin, where they can be restored for 30 days before they are removed. Records of emails sent by the platform are kept for 90 days, or 180 days for emails that failed to send. If you ask us to delete your account from Settings > Privacy & account, the account stays usable for a 30-day waiting period during which you can withdraw the request; after that it is deactivated and its data is scheduled for erasure, except for records we must keep to meet legal, tax or accounting obligations or to resolve disputes.'],
      ['Exporting Your Data', 'You can download a copy of your data at any time from Settings > Privacy & account. The export is a JSON file containing your account details, preferences, sign-in history and subscription payments and, if you own the workspace, its clients, cases, hearings, tasks and invoices. Uploaded documents are not part of the export file; you can download them from Documents. We recommend exporting your data before asking us to delete your account.'],
      ['Data Security', 'Legal World implements appropriate technical and organizational measures to safeguard personal information, including the encryption of sensitive data during transmission and storage, continuous system monitoring, regular updates, and periodic security audits. Access to personal information is strictly limited to authorized personnel in accordance with internal access controls. While Legal World takes reasonable steps to protect user data, no method of transmission or storage can guarantee absolute security.'],
      ['Your Rights and Choices', 'Users have the right to access and review the personal information held by Legal World and to request the correction or deletion of inaccurate or incomplete data, subject to applicable legal and operational requirements. Users may also opt out of receiving non-essential communications at any time. Requests to exercise these rights may be submitted by contacting support@legalworld.ai, and Legal World will respond within a reasonable timeframe in accordance with applicable laws and internal policies.'],
      ['Changes to This Privacy Policy', 'Legal World may update this Privacy Policy from time to time to reflect legal, regulatory, or operational changes. Updates will be posted on this page, and continued use of the platform constitutes acceptance of the revised policy.'],
      ['Contact Us', 'If you have any questions, concerns, or requests regarding this Privacy Policy, please contact us at: Email: support@legalworld.ai'],
    ],
  },
  terms: {
    eyebrow: 'Terms of Services',
    title: 'Terms and Services',
    description: 'Welcome to Legal World. These Terms and Services govern your access to and use of the Legal World website and mobile application. By accessing or using the platform, you agree to be bound by these Terms and Services and our Privacy Policy. If you do not agree with these terms, you should discontinue use of the platform.',
    sections: [
      ['Acceptance of Terms', 'By accessing, registering, or using Legal World, you acknowledge that you have read, understood, and agreed to be legally bound by these Terms and Services, together with any policies referenced herein, including the Privacy Policy.'],
      ['Use of the Platform', 'Legal World may be used solely for lawful purposes and in accordance with these Terms and Services. The platform is intended to provide legal research, drafting, case management, billing, and related professional tools in a responsible and lawful manner. Any use of the platform that violates applicable laws, regulations, professional standards, or the integrity and security of Legal World is strictly prohibited. Users agree to use the platform responsibly and only for its intended professional purposes.'],
      ['Subscriptions and Payments', 'Certain features and services offered by Legal World require an active subscription. Information regarding subscription plans, pricing, and billing cycles is made available on the platform. All subscription fees are payable in advance and are non-refundable unless otherwise required by applicable law. Subscriptions renew only when the workspace owner manually completes a new payment; Legal World does not automatically charge renewal fees. Users are responsible for renewing before the paid period ends to avoid interruption of access.'],
      ['Limitation of Liability', 'While Legal World strives to maintain accurate, reliable, and up-to-date information, the platform and its content are provided on an "as is" and "as available" basis without warranties of any kind. Legal World does not guarantee the accuracy, completeness, or suitability of the content for any specific purpose. To the maximum extent permitted by law, Legal World shall not be liable for any direct, indirect, incidental, consequential, or special damages arising out of or in connection with the use of, or inability to use, the platform, including but not limited to data loss, service interruptions, or errors.'],
      ['User Responsibilities', 'Users are responsible for maintaining the confidentiality and security of their account credentials and for all activities conducted through their accounts. Users agree to provide accurate, current, and complete information during registration and use of the platform. Any unauthorized use, security breach, or suspected compromise of account credentials must be reported to Legal World without delay. Users are also responsible for ensuring compliance with all applicable laws, professional obligations, and ethical standards while using the platform.'],
      ['Changes to Terms', 'Legal World reserves the right to modify or update these Terms and Services at any time. Updated terms will be posted on the platform, and continued use of Legal World after such changes constitutes acceptance of the revised Terms and Services.'],
      ['Contact Information', 'If you have any questions, concerns, or requests regarding these Terms and Services, please contact us at: Email: support@legalworld.ai'],
      ['Agreement', 'By accessing or using Legal World, you confirm that you have read, understood, and agreed to be bound by these Terms and Services.'],
    ],
  },
  cookies: {
    eyebrow: 'Cookies Policy',
    title: 'Cookies Policy',
    description: 'Legal World uses cookies and similar technologies to support secure access, improve platform performance, remember user preferences, and understand how visitors use the website and application.',
    sections: [
      ['What Cookies Do', 'Cookies help Legal World keep sessions secure, improve navigation, remember preferences, and support analytics that help us improve the platform experience.'],
      ['Types of Cookies', 'Legal World may use essential cookies for authentication and security, preference cookies for saved choices, and analytics cookies to understand website usage and system performance.'],
      ['Managing Cookies', 'Users may manage or disable cookies through their browser settings. Some platform features may not work correctly if essential cookies are disabled.'],
      ['Contact Information', 'If you have any questions, concerns, or requests regarding this Cookies Policy, please contact us at: Email: support@legalworld.ai'],
    ],
  },
  refund: {
    eyebrow: 'Refund Policy',
    title: 'Legal World – Refund Policy',
    description: 'Last Updated: June 5, 2026',
    sections: [
      ['1. General Policy', 'Legal World provides access to digital software, AI-powered legal tools, legal databases, document automation solutions, and professional legal technology services. Due to the nature of digital products and the immediate access provided to users upon subscription, all payments made to Legal World are generally non-refundable except in circumstances specifically outlined in this policy.'],
      ['2. Free Trial', 'Where a free trial is offered, users are encouraged to evaluate the platform and its features before purchasing a subscription. No payment is required during the free trial period. Once the trial period ends and a paid subscription begins, the subscription becomes subject to the terms of this Refund Policy.'],
      ['3. Subscription Refunds', 'Monthly subscription fees are generally non-refundable once payment has been successfully processed. Users may cancel their subscriptions at any time through their account settings; however, cancellation does not entitle the user to a full or partial refund. Access to the platform will remain active until the end of the current billing cycle, after which no further charges will be applied unless the subscription is renewed.'],
      ['4. Technical Issues', 'If a user experiences a technical issue that prevents access to a paid service, the user should immediately contact the Legal World support team. Our technical team will make reasonable efforts to investigate and resolve the issue. If the issue is verified and determined to be solely caused by Legal World and cannot be resolved within a reasonable period, Legal World may, at its sole discretion, provide a refund, service credit, or extension of access.'],
      ['5. Duplicate Payments', 'In the event of duplicate or accidental payments, Legal World will review the transaction and, upon verification, refund the duplicate amount to the original payment method used by the customer.'],
      ['6. Refund Processing Time', 'Approved refunds, where applicable, are generally processed within seven (7) to fourteen (14) business days for local payments and ten (10) to twenty-one (21) business days for international payments. Actual processing times may vary depending on banks, payment gateways, and financial institutions involved in the transaction.'],
      ['7. Subscription Cancellation', 'Users may cancel their subscriptions at any time through their account settings. Upon cancellation, no future billing will occur; however, access to the platform will continue until the expiration of the current paid subscription period. No refunds will be provided for any unused portion of a subscription unless expressly approved under this policy.'],
      ['8. Right to Refuse Refunds', 'Legal World reserves the right to deny any refund request where the platform has been substantially used, AI services have been consumed, fraudulent activity is suspected, the request violates this Refund Policy, or the user has breached the Terms of Service or any other applicable agreement with Legal World.'],
      ['9. Contact Us', "For any refund requests or questions regarding this policy, users may contact Legal World (Pvt.) Ltd. by email at support@legalworld.ai. Refund requests should include the user's full name, registered email address, subscription plan, payment reference number, and a brief explanation of the reason for the request."],
      ['10. Acceptance of This Policy', 'By subscribing to, accessing, or using Legal World, you acknowledge that you have read, understood, and agreed to this Refund Policy.'],
    ],
  },
  disclaimer: {
    eyebrow: 'Disclaimer',
    title: 'Disclaimer',
    description: '',
    paragraphs: [
      'Legal World is a technology platform designed exclusively to support lawyers and legal professionals by providing tools for legal research, document drafting, case management, and related practice management functions. While reasonable efforts are made to ensure the accuracy and reliability of information available on the platform, users are advised to independently verify all legal content and materials in accordance with the specific facts and circumstances of their matters.',
      'Legal World is intended to assist and enhance professional legal practice and does not replace independent legal judgment, professional expertise, or ethical responsibility. Legal World does not guarantee legal outcomes and shall not be responsible or liable for any decisions, actions, or omissions taken by users based on information generated or accessed through the platform.',
      'Use of Legal World does not create an attorney-client relationship between Legal World and any user, client, or third party. Legal professionals remain solely responsible for the advice provided, actions taken, and legal services rendered in the course of their practice.',
    ],
  },
}

function LegalInfoPage({ type }) {
  const page = legalPages[type] || legalPages.privacy
  const renderBody = (body) => {
    const email = 'support@legalworld.ai'

    if (!body.includes(email)) return body

    const [before, after] = body.split(email)

    return (
      <>
        {before}
        <a className="website-inline-email" href={`mailto:${email}`}>{email}</a>
        {after}
      </>
    )
  }

  return (
    <article className="website-section website-resource-detail">
      <Link className="website-back-link" to="/website">← Back to Home</Link>
      <span className="website-pill"><ShieldCheck size={16} />{page.eyebrow}</span>
      <h1>{page.title}</h1>
      {page.updated && <p className="website-legal-updated"><strong>Last updated:</strong> {page.updated}</p>}
      {page.description && <p>{page.description}</p>}
      <div className="website-resource-card">
        {page.paragraphs ? (
          <section>
            {page.paragraphs.map((body) => <p key={body}>{renderBody(body)}</p>)}
          </section>
        ) : (
          page.sections.map(([heading, body]) => (
            <section key={heading}>
              <h2>{heading}</h2>
              <p>{renderBody(body)}</p>
            </section>
          ))
        )}
        <Link className="website-primary-button website-legal-bottom-back" to="/website">Back to Home <ArrowRight size={17} /></Link>
      </div>
    </article>
  )
}

function GetStartedPage() {
  return (
    <section className="website-section">
      <SectionHeader eyebrow="Get Started" title="Choose your Legal World workspace" description="Select the path that matches your practice and start with the right plan." />
      <div className="website-user-cards">
        <article>
          <UserRound size={34} />
          <h2>Individual Lawyer</h2>
          <p>For solo lawyers and independent advocates.</p>
          <Link onClick={() => trackEvent('sign_up_click', { source: 'get_started_page', account_type: 'individual' })} to="/signup/individual">Start Free Trial <ArrowRight size={16} /></Link>
        </article>
        <article>
          <UsersRound size={34} />
          <h2>Law Firm</h2>
          <p>For firms, partners, teams, and administrators.</p>
          <Link onClick={() => trackEvent('sign_up_click', { source: 'get_started_page', account_type: 'law_firm' })} to="/signup/law-firm">Start Firm Workspace <ArrowRight size={16} /></Link>
        </article>
      </div>
    </section>
  )
}

const pageMap = {
  home: HomePage,
  features: FeaturesPage,
  individual: IndividualPage,
  firm: LawFirmPage,
  askLex: AskLexPage,
  security: SecurityPage,
  about: AboutPage,
  contact: ContactPage,
  faq: FAQPage,
  blog: BlogPage,
  blogArticle: BlogArticlePage,
  watchGuides: WatchGuidesPage,
  watchGuideDetail: WatchGuideDetailPage,
  blogLegalAi: () => <BlogArticlePage slug="legal-ai-for-pakistani-lawyers" />,
  blogWorkspace: () => <BlogArticlePage slug="connected-law-firm-workspace" />,
  blogSecurity: () => <BlogArticlePage slug="secure-client-data" />,
  guideGettingStarted: () => <WatchGuideDetailPage slug="getting-started" />,
  guideCasesClients: () => <WatchGuideDetailPage slug="cases-and-clients" />,
  guideAskLex: () => <WatchGuideDetailPage slug="ask-lex-ai" />,
  guideBilling: () => <WatchGuideDetailPage slug="billing-payments" />,
  privacyPolicy: () => <LegalInfoPage type="privacy" />,
  termsOfServices: () => <LegalInfoPage type="terms" />,
  disclaimer: () => <LegalInfoPage type="disclaimer" />,
  cookiesPolicy: () => <LegalInfoPage type="cookies" />,
  refundPolicy: () => <LegalInfoPage type="refund" />,
  getStarted: GetStartedPage,
}

const defaultSeo = {
  title: "Legal World | Pakistan's AI-Powered Legal Operating System",
  description: "Legal World helps Pakistan's lawyers and law firms manage cases, clients, documents, billing, legal research, drafting, and secure AI workflows.",
}

const pageSeo = {
  home: defaultSeo,
  product: { title: 'Product | Legal World', description: defaultSeo.description },
  solutions: { title: 'Solutions | Legal World', description: defaultSeo.description },
  pricing: { title: 'Pricing | Legal World', description: defaultSeo.description },
  features: {
    title: 'Legal Technology Features | Legal World',
    description: 'Explore Legal World features for AI legal research, drafting, case management, clients, documents, billing, tasks, and secure law firm workflows.',
  },
  individual: {
    title: 'AI Legal Software for Individual Lawyers | Legal World',
    description: 'Legal World helps solo lawyers manage cases, clients, documents, billing, reminders, calendar work, and Ask Lex AI in one secure workspace.',
  },
  firm: {
    title: 'Law Firm Management Software Pakistan | Legal World',
    description: 'Legal World gives law firms shared workspaces for teams, cases, clients, documents, billing, permissions, reports, and AI legal workflows.',
  },
  askLex: {
    title: 'Ask Lex AI | AI Lawyer Assistant Pakistan',
    description: 'Ask Lex AI supports legal research, drafting, document review, case strategy, legal arguments, and matter intelligence for lawyers.',
  },
  security: {
    title: 'Legal Data Security & Compliance | Legal World',
    description: 'Learn how Legal World supports workspace isolation, role-based permissions, audit logs, secure storage, and encrypted legal data.',
  },
  about: {
    title: "About Legal World | Pakistan's AI Legal Platform",
    description: 'Legal World is an AI-powered Legal Operating System built for lawyers, law firms, legal teams, and legal professionals in Pakistan.',
  },
  contact: {
    title: 'Contact Legal World | AI Legal Software Pakistan',
    description: 'Contact Legal World for support, demos, sales questions, WhatsApp help, and guidance for your legal operating system workspace.',
  },
  faq: {
    title: 'Legal World FAQ | AI Legal Software Questions',
    description: 'Find answers to common questions about Legal World workspaces, AI legal tools, billing, invoices, data security, and getting started.',
  },
  blog: {
    title: 'Legal World Blog | Legal News & Insights',
    description: 'Read Legal World articles, legal technology insights, AI guidance, and practice management resources for lawyers and law firms.',
  },
  watchGuides: {
    title: 'Legal World Watch Guides | Legal Software Tutorials',
    description: 'Watch short Legal World video guides that help users understand each legal software module and workspace workflow step by step.',
  },
  privacyPolicy: {
    title: 'Privacy Policy | Legal World',
    description: 'Read the Legal World Privacy Policy for information about data collection, usage, privacy, cookies, security, and user rights.',
  },
  termsOfServices: {
    title: 'Terms of Services | Legal World',
    description: 'Read the Legal World Terms of Services for platform access, subscriptions, user responsibilities, and service terms.',
  },
  disclaimer: {
    title: 'Disclaimer | Legal World',
    description: 'Read the Legal World Disclaimer about professional legal judgment, AI assistance, legal content verification, and platform use.',
  },
  cookiesPolicy: {
    title: 'Cookies Policy | Legal World',
    description: 'Read the Legal World Cookies Policy for details about cookies, preferences, analytics, and secure platform access.',
  },
  refundPolicy: {
    title: 'Refund Policy | Legal World',
    description: 'Read the Legal World Refund Policy for free trials, subscription refunds, duplicate payments, cancellations, and refund processing times.',
  },
  notFound: {
    title: 'Page Not Found | Legal World',
    description: 'This page could not be found on Legal World.',
  },
  getStarted: {
    title: 'Get Started with Legal World | AI Legal Platform',
    description: 'Choose your Legal World workspace and start with the right plan for an individual lawyer, law firm, or enterprise legal team.',
  },
}

function getSeoPath(pathname) {
  const cleanPath = pathname.replace(/\/+$/, '') || '/'
  // /home and /website are aliases for the public homepage. Every other
  // public route needs its own canonical URL so crawlers can index it.
  return new Set(['/', '/home', '/website']).has(cleanPath) ? '/' : cleanPath
}

function toAbsoluteSeoUrl(pathname = '/') {
  const cleanPath = pathname === '/' ? '/' : pathname.replace(/\/$/, '')
  return `${seoBaseUrl}${cleanPath === '/' ? '/' : cleanPath}`
}

function getCanonicalUrl(location) {
  return toAbsoluteSeoUrl(getSeoPath(location.pathname))
}

function upsertLink(rel, href) {
  if (typeof document === 'undefined') return

  let element = document.head.querySelector(`link[rel="${rel}"]`)

  if (!element) {
    element = document.createElement('link')
    element.setAttribute('rel', rel)
    document.head.appendChild(element)
  }

  element.setAttribute('href', href)
}

function upsertJsonLd(id, data) {
  if (typeof document === 'undefined') return

  let element = document.getElementById(id)

  if (!element) {
    element = document.createElement('script')
    element.id = id
    element.type = 'application/ld+json'
    element.dataset.legalWorldSchema = 'true'
    document.head.appendChild(element)
  }

  element.textContent = JSON.stringify(data)
}

function clearInactiveJsonLd(activeIds) {
  if (typeof document === 'undefined') return

  document.head.querySelectorAll('script[data-legal-world-schema="true"]').forEach((element) => {
    if (!activeIds.has(element.id)) {
      element.remove()
    }
  })
}

function upsertMeta(attribute, key, content) {
  if (typeof document === 'undefined') return

  let element = document.head.querySelector(`meta[${attribute}="${key}"]`)

  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, key)
    document.head.appendChild(element)
  }

  element.setAttribute('content', content)
}

function upsertCanonical(href) {
  upsertLink('canonical', href)
}

function getDynamicSeo(page, location) {
  const slug = location.pathname.split('/').filter(Boolean).at(-1)

  if (page === 'blogArticle' || page.startsWith('blog')) {
    const post = blogPosts.find((item) => item.slug === slug)

    if (post) {
      return {
        title: `${post.title} | Legal World Blog`,
        description: post.description,
      }
    }
  }

  if (page === 'watchGuideDetail' || page.startsWith('guide')) {
    const guide = watchGuides.find((item) => item.slug === slug)

    if (guide) {
      return {
        title: `${guide.title} | Legal World Watch Guides`,
        description: guide.description,
      }
    }
  }

  return pageSeo[page] || defaultSeo
}

function getPageLabel(page, location) {
  const slug = location.pathname.split('/').filter(Boolean).at(-1)
  const post = blogPosts.find((item) => item.slug === slug)
  const guide = watchGuides.find((item) => item.slug === slug)

  if (post) return post.title
  if (guide) return guide.title

  const labels = {
    home: 'Home',
    features: 'Features',
    individual: 'Individual Lawyers',
    firm: 'Law Firms',
    askLex: 'Ask Lex AI',
    security: 'Security',
    about: 'About Us',
    contact: 'Contact Us',
    faq: 'Frequently Asked Questions',
    blog: 'Articles & Blog',
    watchGuides: 'Watch Guides',
    privacyPolicy: 'Privacy Policy',
    termsOfServices: 'Terms of Services',
    disclaimer: 'Disclaimer',
    cookiesPolicy: 'Cookies Policy',
    refundPolicy: 'Refund Policy',
    getStarted: 'Get Started',
  }

  return labels[page] || 'Legal World'
}

function getBaseSchemas(seo, canonicalUrl) {
  return {
    organization: {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      '@id': `${seoBaseUrl}/#organization`,
      name: 'Legal World (Pvt.) Ltd.',
      alternateName: 'Legal World',
      url: seoBaseUrl,
      logo: {
        '@type': 'ImageObject',
        url: seoLogoUrl,
      },
      description: defaultSeo.description,
      email: seoContactEmail,
      telephone: seoContactPhone,
      areaServed: {
        '@type': 'Country',
        name: 'Pakistan',
      },
      sameAs: seoSocialProfiles,
      contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        email: seoContactEmail,
        telephone: seoContactPhone,
        availableLanguage: ['English', 'Urdu'],
        areaServed: 'PK',
      },
    },
    website: {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${seoBaseUrl}/#website`,
      name: 'Legal World',
      url: seoBaseUrl,
      description: defaultSeo.description,
      publisher: {
        '@id': `${seoBaseUrl}/#organization`,
      },
      inLanguage: 'en-PK',
      potentialAction: {
        '@type': 'SearchAction',
        target: `${seoBaseUrl}/?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
    software: {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      '@id': `${seoBaseUrl}/#software`,
      name: 'Legal World',
      applicationCategory: 'BusinessApplication',
      applicationSubCategory: 'Legal Technology Platform',
      operatingSystem: 'Web, iOS, Android',
      url: seoBaseUrl,
      image: seoLogoUrl,
      description: seo.description,
      publisher: {
        '@id': `${seoBaseUrl}/#organization`,
      },
      offers: {
        '@type': 'AggregateOffer',
        priceCurrency: 'PKR',
        lowPrice: '1500',
        highPrice: '30000',
        offerCount: '4',
      },
      featureList: [
        'AI Lawyer Assistant',
        'Legal Research Platform',
        'Legal Document Automation',
        'Case Management Software',
        'Legal CRM',
        'Law Firm Management Software',
        'Billing and Invoicing',
        'Secure Legal Document Vault',
      ],
    },
    breadcrumb: {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: `${seoBaseUrl}/`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: canonicalUrl === `${seoBaseUrl}/` ? 'Legal World' : seo.title.replace(' | Legal World', ''),
          item: canonicalUrl,
        },
      ],
    },
  }
}

function getPageSpecificSchema(page, location, seo, canonicalUrl) {
  const slug = location.pathname.split('/').filter(Boolean).at(-1)
  const post = blogPosts.find((item) => item.slug === slug)
  const guide = watchGuides.find((item) => item.slug === slug)

  if (page === 'faq') {
    return {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      '@id': `${canonicalUrl}#faq`,
      mainEntity: [],
    }
  }

  if (post) {
    return {
      '@context': 'https://schema.org',
      '@type': 'Article',
      '@id': `${canonicalUrl}#article`,
      headline: post.title,
      description: post.description,
      datePublished: '2026-05-28',
      dateModified: '2026-06-05',
      author: {
        '@type': 'Organization',
        name: 'Legal World',
      },
      publisher: {
        '@id': `${seoBaseUrl}/#organization`,
      },
      mainEntityOfPage: canonicalUrl,
      image: seoLogoUrl,
      articleSection: post.category,
      inLanguage: 'en-PK',
    }
  }

  if (page === 'blog') {
    return {
      '@context': 'https://schema.org',
      '@type': 'Blog',
      '@id': `${canonicalUrl}#blog`,
      name: 'Legal World Blog',
      description: seo.description,
      url: canonicalUrl,
      blogPost: blogPosts.map((item) => ({
        '@type': 'BlogPosting',
        headline: item.title,
        description: item.description,
        url: `${seoBaseUrl}/blog/${item.slug}`,
      })),
    }
  }

  if (guide) {
    return {
      '@context': 'https://schema.org',
      '@type': 'HowTo',
      '@id': `${canonicalUrl}#guide`,
      name: guide.title,
      description: guide.description,
      totalTime: `PT${guide.duration.replace(':', 'M')}S`,
      step: guide.steps.map((step, index) => ({
        '@type': 'HowToStep',
        position: index + 1,
        name: step,
      })),
    }
  }

  if (page === 'watchGuides') {
    return {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      '@id': `${canonicalUrl}#watch-guides`,
      name: 'Legal World Watch Guides',
      description: seo.description,
      itemListElement: watchGuides.map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: item.title,
        url: `${seoBaseUrl}/watch-guides/${item.slug}`,
      })),
    }
  }

  if (page === 'home') {
    return {
      '@context': 'https://schema.org',
      '@type': 'Service',
      '@id': `${seoBaseUrl}/#legal-technology-service`,
      name: 'Legal World AI Powered Legal Operating System',
      serviceType: 'AI legal software and legal technology platform',
      provider: {
        '@id': `${seoBaseUrl}/#organization`,
      },
      areaServed: {
        '@type': 'Country',
        name: 'Pakistan',
      },
      audience: [
        {
          '@type': 'Audience',
          audienceType: 'Individual Lawyers',
        },
        {
          '@type': 'Audience',
          audienceType: 'Law Firms',
        },
      ],
    }
  }

  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    '@id': `${canonicalUrl}#webpage`,
    name: getPageLabel(page, location),
    url: canonicalUrl,
    description: seo.description,
    isPartOf: {
      '@id': `${seoBaseUrl}/#website`,
    },
    publisher: {
      '@id': `${seoBaseUrl}/#organization`,
    },
  }
}

function updateWebsiteSchemas(page, location, seo, canonicalUrl) {
  const schemas = getBaseSchemas(seo, canonicalUrl)
  const activeIds = new Set([
    'legal-world-organization-schema',
    'legal-world-website-schema',
    'legal-world-software-schema',
    'legal-world-breadcrumb-schema',
    'legal-world-page-schema',
  ])

  upsertJsonLd('legal-world-organization-schema', schemas.organization)
  upsertJsonLd('legal-world-website-schema', schemas.website)
  upsertJsonLd('legal-world-software-schema', schemas.software)
  upsertJsonLd('legal-world-breadcrumb-schema', schemas.breadcrumb)
  upsertJsonLd('legal-world-page-schema', getPageSpecificSchema(page, location, seo, canonicalUrl))
  clearInactiveJsonLd(activeIds)
}

function updateWebsiteSeo(page, location) {
  if (typeof document === 'undefined') return

  const seo = getDynamicSeo(page, location)
  const canonicalUrl = getCanonicalUrl(location)

  document.title = seo.title
  upsertMeta('name', 'description', seo.description)
  upsertMeta('name', 'keywords', seoKeywords)
  upsertMeta('name', 'robots', page === 'notFound' ? 'noindex, follow' : 'index, follow')
  upsertMeta('name', 'googlebot', page === 'notFound' ? 'noindex, follow' : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1')
  upsertMeta('name', 'author', 'Legal World (Pvt.) Ltd.')
  upsertMeta('name', 'application-name', 'Legal World')
  upsertMeta('property', 'og:site_name', 'Legal World')
  upsertMeta('property', 'og:locale', 'en_PK')
  upsertMeta('property', 'og:type', page.startsWith('blog') ? 'article' : 'website')
  upsertMeta('property', 'og:title', seo.title)
  upsertMeta('property', 'og:description', seo.description)
  upsertMeta('property', 'og:url', canonicalUrl)
  upsertMeta('property', 'og:image', seoLogoUrl)
  upsertMeta('property', 'og:image:alt', 'Legal World logo')
  upsertMeta('name', 'twitter:card', 'summary_large_image')
  upsertMeta('name', 'twitter:site', '@Legalworldos')
  upsertMeta('name', 'twitter:title', seo.title)
  upsertMeta('name', 'twitter:description', seo.description)
  upsertMeta('name', 'twitter:image', seoLogoUrl)
  upsertMeta('name', 'twitter:image:alt', 'Legal World logo')
  upsertCanonical(canonicalUrl)
  updateWebsiteSchemas(page, location, seo, canonicalUrl)
}

// Every public page uses the new design; the written content stays in this file.
const posts = { posts: blogPosts }
const guides = { guides: watchGuides }
const legal = (type) => ({ page: 'legal', documents: legalPages, type })
const redesigned = {
  home: { page: 'home' }, features: { page: 'product' }, product: { page: 'product' }, askLex: { page: 'product' }, security: { page: 'product' },
  individual: { page: 'solutions' }, firm: { page: 'solutions' }, solutions: { page: 'solutions' }, pricing: { page: 'pricing' },
  about: { page: 'about' }, faq: { page: 'faq' }, contact: { page: 'contact' }, getStarted: { page: 'getStarted' }, notFound: { page: 'notFound' },
  blog: { page: 'blog', ...posts }, blogArticle: { page: 'article', ...posts },
  blogLegalAi: { page: 'article', ...posts, slug: 'legal-ai-for-pakistani-lawyers' },
  blogWorkspace: { page: 'article', ...posts, slug: 'connected-law-firm-workspace' },
  blogSecurity: { page: 'article', ...posts, slug: 'secure-client-data' },
  watchGuides: { page: 'guides', ...guides }, watchGuideDetail: { page: 'guide', ...guides },
  guideGettingStarted: { page: 'guide', ...guides, slug: 'getting-started' },
  guideCasesClients: { page: 'guide', ...guides, slug: 'cases-and-clients' },
  guideAskLex: { page: 'guide', ...guides, slug: 'ask-lex-ai' },
  guideBilling: { page: 'guide', ...guides, slug: 'billing-payments' },
  privacyPolicy: legal('privacy'), termsOfServices: legal('terms'), disclaimer: legal('disclaimer'), cookiesPolicy: legal('cookies'), refundPolicy: legal('refund'),
}

// A blog or guide address that matches nothing shows the not-found page, not the first article.
function isUnknownSlug(page, pathname) {
  const list = { blogArticle: blogPosts, watchGuideDetail: watchGuides }[page]
  const slug = pathname.split('/').filter(Boolean).at(-1)
  return Boolean(list) && !list.some((item) => item.slug === slug)
}

function PublicWebsite({ page: requestedPage = 'home' }) {
  const location = useLocation()
  const page = isUnknownSlug(requestedPage, location.pathname) ? 'notFound' : requestedPage
  const Page = pageMap[page] || HomePage

  useEffect(() => {
    updateWebsiteSeo(page, location)
  }, [location, page])

  useEffect(() => {
    if (!location.hash) return

    window.requestAnimationFrame(() => {
      document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }, [location.hash, page])

  if (redesigned[page]) return <Site {...redesigned[page]} />

  return (
    <section className="website-page" aria-label="Legal World public website">
      <WebsiteNav />
      <main className="website-main">
        <Page />
      </main>
      <WebsiteFooter />
    </section>
  )
}

export default PublicWebsite
