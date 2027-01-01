// Titles, descriptions and the share image of the public pages.
// Read by the site in the browser and by the build (scripts/page-tags.js), so keep this file free of JSX.
import { blogPosts, watchGuides } from './articles.js'

export const seoBaseUrl = 'https://legalworld.ai'
// 1200 x 630, the size WhatsApp, Facebook, LinkedIn and X expect.
export const seoShareImage = { url: `${seoBaseUrl}/share-image.jpg`, width: '1200', height: '630', alt: 'Legal World, AI Powered Legal Operating System' }

export const defaultSeo = {
  title: "Legal World | Pakistan's AI-Powered Legal Operating System",
  description: "Legal World helps Pakistan's lawyers and law firms manage cases, clients, documents, billing, legal research, drafting, and secure AI workflows.",
}

const pageSeo = {
  home: defaultSeo,
  product: { title: 'Product | Legal World', description: 'See how Legal World brings case management, hearings, clients, documents, billing and Ask Lex AI together in one workspace for lawyers.' },
  solutions: { title: 'Solutions | Legal World', description: 'Legal World for individual lawyers, law firms and enterprise legal teams: one place for cases, clients, documents, billing and AI research.' },
  pricing: { title: 'Pricing | Legal World', description: 'Compare Legal World plans for individual lawyers and law firms, billed monthly or yearly.' },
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

export function getPageSeo(page, pathname) {
  const slug = pathname.split('/').filter(Boolean).at(-1)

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
