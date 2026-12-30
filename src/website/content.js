// All text and links for the home page. Edit wording here.

export const links = {
  signIn: '/login',
  signUp: '/signup/individual',
  blog: '/blog',
  guides: '/watch-guides',
  about: '/website/about',
  faq: '/website/faq',
  privacy: '/website/privacy-policy',
  terms: '/website/terms-of-services',
  disclaimer: '/website/disclaimer',
  refund: '/website/refund-policy',
  cookies: '/website/cookies-policy',
  whatsapp: 'https://wa.me/923019775260',
}

export const menus = {
  Product: [
    ['auto_awesome', 'Ask Lex AI', 'Research, drafting and review', '/product#ai'],
    ['folder_open', 'Case Management', 'Matters, parties and status', '/product#cases'],
    ['event', 'Calendar & Hearings', 'Cause lists and reminders', '/product#cases'],
    ['lock', 'My Briefcase', 'Secure document vault', '/product#documents'],
    ['receipt_long', 'Billing & Invoicing', 'Invoices, payments, ledgers', '/product#documents'],
    ['groups', 'Client CRM & Portal', 'Clients, KYC and updates', '/product#cases'],
  ],
  Solutions: [
    ['person', 'Individual Lawyers', 'Run your practice from one place', '/solutions#individual'],
    ['apartment', 'Law Firms', 'Teams, roles and firm reports', '/solutions#firms'],
    ['domain', 'Enterprise', 'Legal departments and custom plans', '/solutions#enterprise'],
  ],
  Resources: [
    ['article', 'Blog', 'Guides and legal-tech articles', links.blog],
    ['play_circle', 'Watch Guides', 'Short videos for every module', links.guides],
    ['help', 'FAQ', 'Answers before you sign up', '/website/faq'],
  ],
}

export const heroModules = [
  'Case Management',
  'Client Management',
  'Hearing Management',
  'Document Management',
  'Billing & Invoicing',
  'Reports & Analytics',
  'AI Drafting',
]

// Paste the store page links here once the app is live. An empty link shows "Coming soon on".
export const appStores = [
  ['Google Play', ''],
  ['App Store', ''],
]

export const appPoints = [
  ['event', 'Check hearings and tasks on your way to court'],
  ['auto_awesome', 'Ask Lex AI from anywhere'],
  ['folder_open', 'Open your cases, clients and documents'],
]

export const problems = [
  {
    icon: 'event_busy',
    title: 'Missed hearing dates',
    text: 'Dates live in diaries, WhatsApp chats and printed cause lists.',
    fix: 'One calendar for every hearing',
    fixText: 'Cause lists, adjournments and deadlines in one place, with reminders for you and your team.',
  },
  {
    icon: 'folder_off',
    title: 'Scattered files',
    text: 'Orders, evidence and drafts sit across phones, email and paper files.',
    fix: 'A secure briefcase per case',
    fixText: 'Every document stored, searchable and shared with the right people only.',
  },
  {
    icon: 'hourglass_top',
    title: 'Slow research and drafting',
    text: 'Hours go into finding the law and typing the same notices again.',
    fix: 'Ask Lex AI does the first draft',
    fixText: 'Research, drafting and review in minutes, so you spend time on strategy.',
  },
]

export const lexPoints = [
  ['search', 'Research', 'Find statutes, case law and principles faster.'],
  ['edit_document', 'Draft', 'Notices, petitions, replies and agreements from templates.'],
  ['fact_check', 'Review', 'Summarise files, flag risky clauses, extract key terms.'],
]

export const modules = [
  ['cases', 'Case management', 'Every matter, organised', 'Track parties, courts, hearings, notes and status for every case.'],
  ['clients', 'Client CRM', 'Know every client at a glance', 'KYC, matters, follow-ups and billing history in one profile.'],
  ['briefcase', 'My Briefcase', 'Your files, secure and searchable', 'Store petitions, orders, evidence and drafts per case, encrypted.'],
  ['billing', 'Billing & Invoicing', 'Get paid on time', 'Create invoices in PKR, record payments, send reminders and track ledgers.'],
  ['calendar', 'Calendar & Hearings', 'Never miss a hearing again', 'Cause lists, dates and reminders in one calendar shared with your team.'],
  ['portal', 'Client Portal', 'Keep clients informed without the calls', 'Share updates, documents and invoices. Clients can view and pay online.'],
]

export const features = [
  ['auto_awesome', 'Ask Lex AI', 'Legal research, drafting, review, and matter intelligence in one assistant.'],
  ['search', 'AI Legal Research', 'Find relevant statutes, case law, precedents, and legal principles faster.'],
  ['edit_document', 'AI Drafting Assistant', 'Prepare notices, petitions, contracts, replies, agreements, and applications.'],
  ['folder_open', 'Case Management', 'Track matters, parties, courts, hearings, documents, notes, and status.'],
  ['groups', 'Client CRM', 'Manage clients, KYC, portal access, communication, billing, and follow-ups.'],
  ['fact_check', 'Document Review', 'Review files, identify risks, summarize content, and extract key clauses.'],
  ['lock', 'My Briefcase', 'Store case files, evidence, orders, drafts, and client documents securely.'],
  ['receipt_long', 'Billing & Invoicing', 'Create invoices, record payments, manage reminders, and track ledgers.'],
  ['task_alt', 'Tasks & Reminders', 'Manage deadlines, court preparation, team work, and filing tasks.'],
  ['event', 'Calendar', 'Organize hearings, cause lists, dates, deadlines, and reminders.'],
  ['forum', 'Communication Logs', 'Record calls, meetings, WhatsApp notes, instructions, and strategy notes.'],
  ['groups_3', 'Team Collaboration', 'Assign work, share matters, and collaborate across firm members.'],
  ['admin_panel_settings', 'Role Permissions', 'Control access for partners, associates, paralegals, accounts, and staff.'],
  ['shield', 'Security & Audit Logs', 'Protect data with access control, audit trails, and secure storage.'],
  ['web', 'Client Portal', 'Share updates, documents, invoices, payments, messages, and approvals with clients.'],
  ['bar_chart', 'Firm Reports', 'Track performance, billing, matters, team activity, and firm-wide insights.'],
]

export const tourTabs = [
  ['cases', 'Case Management'],
  ['hearings', 'Hearings'],
  ['billing', 'Billing'],
  ['lex', 'Ask Lex AI'],
  ['documents', 'Documents'],
  ['clients', 'Clients'],
  ['tasks', 'Tasks'],
]

export const audiences = [
  {
    icon: 'person',
    title: 'For individual lawyers',
    text: 'Run your whole practice from your phone or laptop.',
    points: [
      'Your cases, hearings and clients in one place',
      'Ask Lex AI for research and first drafts',
      'Invoices in PKR with payment tracking',
      'Your own secure document vault',
    ],
    price: 'From PKR 1,500 / month',
    cta: ['Start Free Trial', links.signUp],
    note: '7-day free trial. Cancel anytime.',
  },
  {
    icon: 'apartment',
    title: 'For law firms and legal teams',
    text: 'Give every partner, associate and paralegal the right access.',
    points: [
      'Shared matters, tasks and calendars',
      'Role permissions and audit logs',
      'Client portal and firm-wide reports',
      'A guided demo for your team',
    ],
    price: 'From PKR 15,000 / month for up to 5 users',
    cta: ['Book a Demo', '/website/contact'],
    note: 'See it with our team, then set up users and roles.',
  },
]

export const security = [
  ['lock', 'Encrypted storage', 'Files and case data are stored securely and sent over secure connections.'],
  ['admin_panel_settings', 'Role permissions', 'Decide what partners, associates, paralegals and accounts can see.'],
  ['history', 'Audit logs', 'See who viewed or changed a file, case or invoice, and when.'],
  ['shield', 'Secure vault', 'My Briefcase keeps evidence, orders and drafts private to each case.'],
]

export const planFeatures = [
  'Ask Lex AI',
  'AI Drafting Assistant',
  'Legal Research Workspace',
  'AI Document Review',
  'AI Case Summaries',
  'Clients & Cases Management',
  'Secure Legal Document Vault',
  'Task & Reminder Management',
  'Calendar & Hearing Tracking',
  'Technical Support',
]

export const plans = [
  { audience: 'Individual Lawyer', name: 'Basic', monthly: 'PKR 1,500', yearly: 'PKR 15,000', specs: ['1 User', '5 GB Storage', '100K AI Tokens / Month'], usage: '≈ 200 research questions or 30 drafts', cta: ['Start Free Trial', links.signUp], note: '7-day free trial · cancel anytime' },
  { audience: 'Individual Lawyer', name: 'Pro', popular: true, monthly: 'PKR 3,000', yearly: 'PKR 30,000', specs: ['1 User', '25 GB Storage', '500K AI Tokens / Month'], usage: '≈ 1,000 research questions or 150 drafts', cta: ['Start Free Trial', links.signUp], note: '7-day free trial · cancel anytime' },
  { audience: 'Law Firm', name: 'Starter', monthly: 'PKR 15,000', yearly: 'PKR 150,000', specs: ['Up to 5 Users', '100 GB Storage', '1M AI Tokens / Month'], usage: '≈ 2,000 research questions or 300 drafts', cta: ['Book Demo', '/website/contact'], note: 'Guided demo for your team' },
  { audience: 'Law Firm', name: 'Growth', monthly: 'PKR 30,000', yearly: 'PKR 300,000', specs: ['Up to 20 Users', '500 GB Storage', '5M AI Tokens / Month'], usage: '≈ 10,000 research questions or 1,500 drafts', cta: ['Book Demo', '/website/contact'], note: 'Guided demo for your team' },
  { audience: 'Law Firm', name: 'Enterprise', specs: ['Custom Users', 'Custom Storage', 'Custom AI Tokens / Month'], usage: 'Technical support included', cta: ['Contact Sales', '/website/contact'], note: 'For legal departments and large firms' },
]

export const about = [
  'Legal World is an AI-powered Legal Operating System built for lawyers, law firms, and legal professionals.',
  'Designed to replace fragmented tools and manual workflows, Legal World unifies legal research, intelligent drafting, case management, invoicing, and secure document management into one seamless platform.',
  'By combining legal expertise with advanced technology, Legal World helps legal professionals work smarter and faster, enabling more efficient legal practice and contributing to timely and effective delivery of justice.',
]

export const faqs = [
  ['Who can use Legal World?', 'Legal World is designed for individual lawyers, law firms, legal teams, partners, associates, paralegals, accountants, and administrative staff'],
  ['Can individual lawyers and law firms use separate workspaces?', 'Yes. Individual lawyers get a private workspace, while law firms get a firm workspace with users, roles, permissions, shared cases, and team controls.'],
  ['Does Legal World include AI legal tools?', 'Yes. Ask Lex AI supports legal research, drafting, document review, case strategy, case law assistance, and legal workflow support.'],
  ['Is client and case data secure?', 'Yes. Legal World is designed around encrypted data, secure document storage, role-based permissions, audit logs, access control, and tenant-specific workspace separation.'],
  ['Can I manage billing and invoices?', 'Yes. Legal World includes billing, invoices, payment records, client ledgers, reminders, and plan-based usage management.'],
  ['How do I get started?', 'Choose Individual Lawyer or Law Firm, select a plan, create your account, and enter your Legal World workspace.'],
  ['What is the difference between Start Free Trial and Book a Demo?', 'Start Free Trial is for individual lawyers: sign up and use Legal World free for 7 days. Book a Demo is for law firms and teams: we show you the product and help set up users and roles.'],
  ['What are AI tokens?', 'Tokens measure how much AI you use each month. One research question uses about 500 tokens and one full draft about 3,000, depending on length.'],
]

export const footerColumns = [
  ['Product', [['Ask Lex AI', '/product#ai'], ['Case Management', '/product#cases'], ['Client CRM', '/product#cases'], ['My Briefcase', '/product#documents'], ['Billing & Invoicing', '/product#documents'], ['All features', '/product']]],
  ['Solutions', [['Individual Lawyers', '/solutions#individual'], ['Law Firms', '/solutions#firms'], ['Enterprise', '/solutions#enterprise'], ['Pricing', '/pricing']]],
  ['Quick Links', [['Features', '/#features'], ['Pricing', '/pricing'], ['Watch Guides', links.guides], ['Articles & Blog', links.blog], ['FAQ', '/website/faq'], ['Contact Us', '/website/contact']]],
  ['Company', [['About Us', '/website/about'], ['Book a Demo', '/website/contact'], ['Sign In', links.signIn], ['Sign Up', links.signUp]]],
  ['Legal', [['Privacy Policy', links.privacy], ['Terms of Services', links.terms], ['Disclaimer', links.disclaimer], ['Refund Policy', links.refund], ['Cookies Policy', links.cookies]]],
]

export const socials = [
  ['Facebook', 'Follow us on Facebook', 'https://www.facebook.com/legalworldOS'],
  ['X', 'Follow us on X', 'https://x.com/Legalworldos'],
  ['LinkedIn', 'Connect with us on LinkedIn', 'https://www.linkedin.com/company/legalworldpak'],
  ['Instagram', 'Follow us on Instagram', 'https://www.instagram.com/legalworldos/'],
  ['TikTok', 'Watch Legal World videos', 'https://www.tiktok.com/@legalworldos'],
  ['YouTube', 'Watch Legal World videos', 'https://www.youtube.com/@legalworldos'],
]

// ---------- Product page ----------
const feature = (title) => features.find((f) => f[1] === title)

export const productGroups = [
  {
    id: 'ai', tab: 'AI', image: 'lex-research', title: 'AI that works on your cases',
    text: 'Ask questions, draft documents and review files with Lex AI, right next to your case data.',
    modules: ['Ask Lex AI', 'AI Legal Research', 'AI Drafting Assistant', 'Document Review'].map(feature),
  },
  {
    id: 'cases', tab: 'Case and Client', image: 'module-cases', title: 'Cases, hearings and clients in one place',
    text: 'Know where every matter stands, what is due next and who needs an update.',
    modules: ['Case Management', 'Calendar', 'Tasks & Reminders', 'Client CRM', 'Communication Logs', 'Client Portal'].map(feature),
  },
  {
    id: 'documents', tab: 'Documents and Billing', image: 'module-billing', title: 'Files kept safe. Invoices paid on time.',
    text: 'Store every document per case and turn your work into invoices in PKR.',
    modules: ['My Briefcase', 'Billing & Invoicing', 'Firm Reports'].map(feature),
  },
  {
    id: 'team', tab: 'Team and Security', image: 'security-roles', title: 'Built for teams. Protected by default.',
    text: 'Share work across the firm while controlling who can see what.',
    modules: ['Team Collaboration', 'Role Permissions', 'Security & Audit Logs'].map(feature),
  },
]

export const gallery = [
  ['screen-dashboard', 'Dashboard', 'Today’s hearings, tasks and money owed at a glance.'],
  ['module-cases', 'Case Management', 'Every matter with parties, stages, hearings and notes.'],
  ['module-calendar', 'Hearings & Calendar', 'Your agenda by day, week or month, with cause lists.'],
  ['screen-tasks', 'Tasks & Reminders', 'Deadlines and follow-ups linked to each case.'],
  ['module-clients', 'Clients', 'Profiles, matters, documents and ledger in one place.'],
  ['module-billing', 'Billing & Invoices', 'Invoices in PKR, payments and billing reports.'],
  ['module-briefcase', 'My Briefcase', 'Secure folders for petitions, orders and evidence.'],
  ['lex-research', 'Ask Lex AI', 'Research and drafting with database-verified sources.'],
]

export const phones = ['dashboard', 'agenda', 'tasks', 'lex', 'billing']

// ---------- Solutions page ----------
export const solutions = [
  {
    id: 'individual', icon: 'person', tab: 'Individual Lawyers', title: 'Run your whole practice from one place',
    text: 'For advocates practising on their own. Keep cases, hearings, clients, files and invoices organised, and let Lex AI handle the first draft.',
    points: ['Every hearing and cause list in one calendar', 'Ask Lex AI for research and first drafts', 'Secure briefcase for each case', 'Invoices in PKR with payment tracking'],
    cta: ['Start Free Trial', links.signUp], note: 'From PKR 1,500 / month · 7-day free trial', image: 'phone-dashboard',
  },
  {
    id: 'firms', icon: 'apartment', tab: 'Law Firms', title: 'One system for partners, associates and staff',
    text: 'Share matters, assign tasks and see what the whole firm is working on, with the right access for every role.',
    points: ['Shared matters, tasks and calendars', 'Role permissions for partners, associates, paralegals and accounts', 'Audit logs for every file and change', 'Client portal and firm-wide reports'],
    cta: ['Book a Demo', '/website/contact'], note: 'Starter for up to 5 users, Growth for up to 20', image: 'screen-team',
    steps: [
      ['Book a demo', 'See Legal World on real firm workflows.'],
      ['Set up users and roles', 'We help you add partners, associates and staff.'],
      ['Bring in your cases', 'Import matters and start tracking hearings.'],
    ],
  },
  {
    id: 'enterprise', icon: 'domain', tab: 'Enterprise', title: 'For legal departments and large firms',
    text: 'Custom users, storage and AI usage, sized for your whole legal department.',
    points: ['Custom users and storage', 'Custom AI usage', 'Technical support included'],
    cta: ['Contact Sales', '/website/contact'], note: 'Custom pricing', image: 'security-audit',
  },
]

// ---------- Pricing page ----------
export const includedIcons = ['auto_awesome', 'edit_document', 'search', 'fact_check', 'summarize', 'folder_open', 'lock', 'task_alt', 'event', 'support_agent']

export const bestFor = ['Solo lawyers', 'Busy solo lawyers', 'Small firms', 'Growing firms', 'Large firms & legal teams']

export const compareRows = [
  ['Users', '1', '1', 'Up to 5', 'Up to 20', 'Custom'],
  ['Storage', '5 GB', '25 GB', '100 GB', '500 GB', 'Custom'],
  ['AI tokens / month', '100K', '500K', '1M', '5M', 'Custom'],
  ['Price / month', 'PKR 1,500', 'PKR 3,000', 'PKR 15,000', 'PKR 30,000', 'Custom'],
  ['Price / year', 'PKR 15,000', 'PKR 30,000', 'PKR 150,000', 'PKR 300,000', 'Custom'],
]

export const tokenCards = [
  ['search', '≈ 500', 'tokens per research question', 'A typical question with a sourced answer.'],
  ['edit_document', '≈ 3,000', 'tokens per full draft', 'A legal notice, reply or short petition.'],
  ['fact_check', '≈ 2,000', 'tokens per 10-page review', 'Summary plus flagged clauses.'],
]

export const pricingFaqs = [
  ['Is there a free trial?', 'Yes. Individual plans include a 7-day free trial. You can cancel anytime.'],
  ['How much do I save with yearly billing?', 'Yearly billing saves 16.67%, which is about two months free.'],
  ['Which plan is right for my firm?', 'Starter covers up to 5 users and Growth up to 20. For more users or custom AI usage, choose Enterprise and talk to our team.'],
  ['What happens with my AI tokens?', 'Your plan includes a monthly AI allowance. Use it for research, drafting and document review.'],
  ['Can I get a refund?', 'Please read our Refund Policy for details.'],
]

export const pricingFeatures = [...planFeatures.slice(0, -1), 'Billing & Invoices', 'Technical Support']
export const firmOnlyFeatures = ['Conflict Check', 'Team & Role Permissions']
