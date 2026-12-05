import { useEffect, useState } from 'react'
import {
  ArrowRight,
  ArrowUp,
  BadgeDollarSign,
  Bot,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  FileText,
  FolderKanban,
  Mail,
  Menu,
  Phone,
  PlayCircle,
  Search,
  Smartphone,
  ShieldCheck,
  UsersRound,
  X,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { trackConversion, trackEvent } from '../utils/analytics'
import '../styles/black-home.css'

const whatsappNumber = '923019775260'
const supportEmail = 'support@legalworld.ai'

const orbitModules = [
  ['Case Management', FolderKanban],
  ['Client Management', UsersRound],
  ['Hearing Management', CalendarCheck],
  ['Document Management', FileText],
  ['Research Assistant', Search],
  ['Billing & Invoicing', BadgeDollarSign],
  ['Reports & Analytics', Bot],
  ['AI Drafting', FileText],
]

const features = [
  ['Ask Lex AI', 'Legal research, drafting, review, and matter intelligence in one assistant.'],
  ['AI Legal Research', 'Find relevant statutes, case law, precedents, and legal principles faster.'],
  ['AI Drafting Assistant', 'Prepare notices, petitions, contracts, replies, agreements, and applications.'],
  ['Case Management', 'Track matters, parties, courts, hearings, documents, notes, and status.'],
  ['Client CRM', 'Manage clients, KYC, portal access, communication, billing, and follow-ups.'],
  ['Document Review', 'Review files, identify risks, summarize content, and extract key clauses.'],
  ['My Briefcase', 'Store case files, evidence, orders, drafts, and client documents securely.'],
  ['Billing & Invoicing', 'Create invoices, record payments, manage reminders, and track ledgers.'],
  ['Tasks & Reminders', 'Manage deadlines, court preparation, team work, and filing tasks.'],
  ['Calendar', 'Organize hearings, cause lists, dates, deadlines, and reminders.'],
  ['Communication Logs', 'Record calls, meetings, WhatsApp notes, instructions, and strategy notes.'],
  ['Team Collaboration', 'Assign work, share matters, and collaborate across firm members.'],
  ['Role Permissions', 'Control access for partners, associates, paralegals, accounts, and staff.'],
  ['Security & Audit Logs', 'Protect data with access control, audit trails, and secure storage.'],
  ['Client Portal', 'Share updates, documents, invoices, payments, messages, and approvals with clients.'],
  ['Firm Reports', 'Track performance, billing, matters, team activity, and firm-wide insights.'],
]

const sharedFeatures = [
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

const plans = [
  { audience: 'Individual Lawyer', name: 'Basic', monthly: 'PKR 1,500', yearly: 'PKR 15,000', route: '/signup/individual', button: 'Start Free Trial', features: ['1 User', '5 GB Storage', '100K AI Tokens / Month'] },
  { audience: 'Individual Lawyer', name: 'Pro', popular: true, monthly: 'PKR 3,000', yearly: 'PKR 30,000', route: '/signup/individual', button: 'Start Free Trial', features: ['1 User', '25 GB Storage', '500K AI Tokens / Month'] },
]

const faqs = [
  ['Who can use Legal World?', 'Legal World is designed for individual lawyers, law firms, legal teams, partners, associates, paralegals, accountants, and administrative staff.'],
  ['Can individual lawyers and law firms use separate workspaces?', 'Yes. Individual lawyers get a private workspace, while law firms get a firm workspace with users, roles, permissions, shared cases, and team controls.'],
  ['Does Legal World include AI legal tools?', 'Yes. Ask Lex AI supports legal research, drafting, document review, case strategy, case law assistance, and legal workflow support.'],
  ['Is client and case data secure?', 'Yes. Legal World is designed around encrypted data, secure document storage, role-based permissions, audit logs, access control, and tenant-specific workspace separation.'],
  ['Can I manage billing and invoices?', 'Yes. Legal World includes billing, invoices, payment records, client ledgers, reminders, and plan-based usage management.'],
  ['How do I get started?', 'Choose Individual Lawyer or Law Firm, select a plan, create your account, and enter your Legal World workspace.'],
]

const socials = [
  ['Facebook', 'f', 'https://www.facebook.com/legalworldOS'],
  ['X', 'X', 'https://x.com/Legalworldos'],
  ['LinkedIn', 'in', 'https://www.linkedin.com/company/legalworldpak'],
  ['Instagram', 'IG', 'https://www.instagram.com/legalworldos/'],
  ['TikTok', 'TT', 'https://www.tiktok.com/@legalworldos'],
  ['YouTube', 'YT', 'https://www.youtube.com/@legalworldos'],
]

function scrollToSection(id) {
  const target = document.getElementById(id)
  if (!target) return
  window.scrollTo({ top: Math.max(target.getBoundingClientRect().top + window.scrollY - 80, 0), behavior: 'smooth' })
}

function Brand() {
  return (
    <button aria-label="Go to Legal World homepage" className="bw-brand" onClick={() => scrollToSection('home')} type="button">
      <img src="/legal-world-logo.jpg" alt="Legal World" />
      <span>
        <strong>LEGAL WORLD</strong>
        <small>AI Powered Legal Operating System</small>
      </span>
    </button>
  )
}

function Nav() {
  const [open, setOpen] = useState(false)
  const [resourcesOpen, setResourcesOpen] = useState(false)
  const go = (id) => {
    setOpen(false)
    setResourcesOpen(false)
    scrollToSection(id)
  }

  return (
    <header className="bw-nav">
      <div className="bw-container bw-nav-inner">
        <Brand />
        <button aria-controls="bw-menu" aria-expanded={open} aria-label="Open website menu" className="bw-menu-button" onClick={() => setOpen(!open)} type="button">
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
        <nav aria-label="Main website navigation" className={`bw-links ${open ? 'is-open' : ''}`} id="bw-menu">
          <button onClick={() => go('home')} type="button">Home</button>
          <button onClick={() => go('about')} type="button">About Us</button>
          <button onClick={() => go('features')} type="button">Features</button>
          <button onClick={() => go('pricing')} type="button">Pricing</button>
          <div className="bw-dropdown">
            <button aria-expanded={resourcesOpen} onClick={() => setResourcesOpen(!resourcesOpen)} type="button">
              Resources <ChevronDown size={14} />
            </button>
            <div className={`bw-dropdown-menu ${resourcesOpen ? 'is-open' : ''}`}>
              <Link to="/blog">Articles & Blog</Link>
              <Link to="/watch-guides">Watch Guides</Link>
              <button onClick={() => go('faq')} type="button">FAQ</button>
              <button onClick={() => go('contact')} type="button">Contact</button>
            </div>
          </div>
          <div className="bw-actions">
            <Link className="bw-btn bw-btn-outline" onClick={() => trackEvent('sign_in_click', { source: 'website_header' })} to="/login">Sign In</Link>
            <Link className="bw-btn bw-btn-solid" onClick={() => trackEvent('sign_up_click', { source: 'website_header', account_type: 'individual' })} to="/signup/individual">Sign Up <ArrowRight size={16} /></Link>
          </div>
        </nav>
      </div>
    </header>
  )
}

function Hero() {
  return (
    <section className="bw-hero" id="home">
      <div className="bw-container bw-hero-inner">
        <div className="bw-hero-copy">
          <span className="bw-pill"><ShieldCheck size={15} />Secure. Trusted. Built for Legal Professionals.</span>
          <h1>Pakistan&apos;s Most <em>Advanced</em> AI Powered Legal Operating System</h1>
          <div className="bw-rule" />
          <div className="bw-hero-actions">
            <button className="bw-btn bw-btn-solid bw-btn-lg" onClick={() => scrollToSection('pricing')} type="button">Get Started Now <ArrowRight size={16} /></button>
            <button className="bw-btn bw-btn-outline bw-btn-lg" onClick={() => scrollToSection('features')} type="button">Explore Features <PlayCircle size={17} /></button>
          </div>
        </div>
        <div className="bw-modules" aria-hidden="true">
          <div className="bw-modules-bar"><i /><i /><i /></div>
          <div className="bw-modules-grid">
            {orbitModules.map(([title, Icon]) => (
              <div className="bw-module" key={title}>
                <span><Icon size={20} /></span>
                <strong>{title}</strong>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function Features() {
  return (
    <section className="bw-section" id="features">
      <div className="bw-container">
        <div className="bw-split-head bw-reveal">
          <div>
            <span className="bw-eyebrow">FEATURES</span>
            <h2>Everything legal teams need in one secure place</h2>
          </div>
          <p>Legal World brings AI, matter management, documents, clients, billing, and daily legal operations into one connected platform.</p>
        </div>
        <div className="bw-feature-grid bw-reveal">
          {features.map(([title, description], index) => (
            <article key={title}>
              <span>{String(index + 1).padStart(2, '0')}</span>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

function Pricing() {
  const [yearly, setYearly] = useState(false)

  return (
    <section className="bw-section" id="pricing">
      <div className="bw-container">
        <div className="bw-center-head bw-reveal">
          <h2>Choose the Right Plan for Your Legal Practice</h2>
          <p>Start with a 7-day free trial. Cancel anytime.</p>
          <div className="bw-toggle-row">
            <div className="bw-toggle" aria-label="Billing cycle">
              <button className={!yearly ? 'is-active' : ''} onClick={() => setYearly(false)} type="button">Monthly</button>
              <button className={yearly ? 'is-active' : ''} onClick={() => setYearly(true)} type="button">Yearly</button>
            </div>
            <span className="bw-save">Save 20%</span>
            <small>Save more with yearly billing</small>
          </div>
        </div>
        <div className="bw-pricing-grid bw-reveal">
          {plans.map((plan) => {
            const custom = plan.monthly === 'Custom Pricing'
            const price = yearly ? plan.yearly : plan.monthly
            const alternate = custom ? 'Custom' : yearly ? `${plan.monthly} /month` : `${plan.yearly} /year`
            const onSelect = () => trackEvent('pricing_plan_selected', { plan_name: plan.name, audience: plan.audience, billing_cycle: yearly ? 'yearly' : 'monthly', source: 'website_pricing' })

            return (
              <article className={`bw-plan ${plan.popular ? 'is-popular' : ''}`} key={plan.name}>
                <div className="bw-plan-badge">{plan.popular && <span>MOST POPULAR</span>}</div>
                <span className="bw-plan-audience">{plan.audience}</span>
                <h3>{plan.name}</h3>
                <div className="bw-plan-price"><strong>{price}</strong>{!custom && <small>{yearly ? ' /year' : ' /month'}</small>}</div>
                <span className="bw-plan-alt">{alternate}</span>
                <hr />
                <ul>
                  {[...plan.features, ...sharedFeatures].map((feature) => (
                    <li key={feature}><CheckCircle2 size={15} />{feature}</li>
                  ))}
                </ul>
                {plan.audience === 'Law Firm' ? (
                  <button className="bw-plan-button" onClick={() => { onSelect(); scrollToSection('contact') }} type="button">{plan.button}</button>
                ) : (
                  <Link className="bw-plan-button" onClick={onSelect} to={plan.route}>{plan.button}</Link>
                )}
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}

function AppDownload() {
  const stores = [
    ['Get it on', 'Google Play'],
    ['Download on the', 'App Store'],
  ]

  return (
    <section className="bw-section" id="app">
      <div className="bw-container bw-app bw-reveal">
        <div className="bw-app-copy">
          <span className="bw-eyebrow">MOBILE APP</span>
          <h2>Legal World in your pocket</h2>
          <p>Manage your cases, clients, hearings and documents from your phone. The Legal World mobile app is coming soon for Android and iPhone.</p>
          <div className="bw-stores">
            {stores.map(([small, name]) => (
              <a aria-label={`${small} ${name}`} className="bw-store" href="#app" key={name} onClick={() => trackEvent('app_download_click', { store: name, source: 'website_home' })}>
                <Smartphone size={22} />
                <span><small>{small}</small><strong>{name}</strong></span>
              </a>
            ))}
          </div>
        </div>
        <div className="bw-phone" aria-hidden="true">
          <div className="bw-phone-notch" />
          <div className="bw-phone-head">
            <img src="/legal-world-logo.jpg" alt="" />
            <strong>LEGAL WORLD</strong>
          </div>
          <div className="bw-phone-list">
            {orbitModules.slice(0, 5).map(([title, Icon]) => (
              <div key={title}><span><Icon size={16} /></span>{title}</div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function About() {
  return (
    <section className="bw-section" id="about">
      <div className="bw-container bw-about bw-reveal">
        <figure>
          <div className="bw-about-frame">
            <img src="/ceo-founder-madiha-afzal.png" alt="Co-Founder and CEO Mrs. Madiha Afzal" decoding="async" loading="lazy" />
          </div>
          <figcaption>Co- Founder &amp; CEO Mrs. Madiha Afzal</figcaption>
        </figure>
        <div>
          <span className="bw-pill"><ShieldCheck size={14} />About Us</span>
          <h2 className="bw-about-title">About Us</h2>
          <p className="bw-lead">Legal World is an AI-powered Legal Operating System built for lawyers, law firms, and legal professionals.</p>
          <p>Designed to replace fragmented tools and manual workflows, Legal World unifies legal research, intelligent drafting, case management, invoicing, and secure document management into one seamless platform.</p>
          <p>By combining legal expertise with advanced technology, Legal World helps legal professionals work smarter and faster, enabling more efficient legal practice and contributing to timely and effective delivery of justice.</p>
          <Link className="bw-btn bw-btn-solid bw-btn-lg" onClick={() => trackEvent('sign_up_click', { source: 'website_about', account_type: 'individual' })} to="/signup/individual">Sign Up <ArrowRight size={16} /></Link>
        </div>
      </div>
    </section>
  )
}

function FAQ() {
  return (
    <section className="bw-section" id="faq">
      <div className="bw-container bw-faq bw-reveal">
        <div>
          <span className="bw-eyebrow">FAQ</span>
          <h2>Frequently Asked Questions</h2>
          <p>Simple answers for lawyers and law firms evaluating Legal World.</p>
        </div>
        <div className="bw-faq-list">
          {faqs.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}<span aria-hidden="true">+</span></summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}

function Contact() {
  const [submitted, setSubmitted] = useState(false)

  function submitContactForm(event) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const name = formData.get('name') || ''
    const subject = `Legal World website query from ${name || 'visitor'}`
    const body = [
      'New Legal World website query',
      '',
      `Name: ${name}`,
      `Email: ${formData.get('email') || ''}`,
      `Phone: ${formData.get('phone') || ''}`,
      `Account Type: ${formData.get('accountType') || ''}`,
      '',
      'Message:',
      formData.get('message') || '',
    ].join('\n')

    trackConversion('contact_sales_submission', { source: 'website_contact_form' })
    setSubmitted(true)
    window.location.href = `mailto:${supportEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
  }

  return (
    <section className="bw-section" id="contact">
      <div className="bw-container bw-contact bw-reveal">
        <div>
          <span className="bw-pill"><Mail size={14} />Contact Us</span>
          <h2 className="bw-contact-title">Talk to Legal World</h2>
          <p>Send your details and our team will help you choose the right workspace for your practice.</p>
        </div>
        <form className="bw-form" onSubmit={submitContactForm}>
          <label><span>Name</span><input name="name" placeholder="Enter your name" required /></label>
          <label><span>Email</span><input name="email" placeholder="Enter your email" required type="email" /></label>
          <label><span>Phone</span><input name="phone" placeholder="Enter your phone" required /></label>
          <label>
            <span>Account type</span>
            <select defaultValue="" name="accountType" required>
              <option disabled value="">Select account type</option>
              <option>Individual Lawyer</option>
              <option>Law Firm</option>
              <option>Enterprise Inquiry</option>
            </select>
          </label>
          <label className="is-wide"><span>Message</span><textarea name="message" placeholder="How can we help?" required rows="5" /></label>
          <button className="bw-btn bw-btn-solid bw-btn-lg is-wide" type="submit"><Phone size={17} />Submit</button>
          {submitted && <p className="bw-form-note is-wide">Your email is ready for {supportEmail}.</p>}
        </form>
      </div>
    </section>
  )
}

function Footer() {
  const quickLinks = [
    ['About Us', 'about'],
    ['Features', 'features'],
    ['Pricing', 'pricing'],
    ['Watch Guides', '/watch-guides'],
    ['Articles & Blog', '/blog'],
    ['Contact Us', 'contact'],
  ]

  return (
    <footer className="bw-footer">
      <div className="bw-container bw-footer-grid">
        <div>
          <Brand />
          <p>Legal World helps lawyers and law firms manage legal work, AI research, drafting, documents, clients, billing, and secure operations in one platform.</p>
          <div className="bw-highlights"><span>Secure</span><span>AI Powered</span><span>Cloud Based</span></div>
        </div>
        <nav aria-label="Footer quick links" className="bw-quick-links">
          <strong>Quick Links</strong>
          {quickLinks.map(([label, target]) => (
            target.startsWith('/') ? (
              <Link key={label} to={target}>{label}<ArrowRight size={15} /></Link>
            ) : (
              <button key={label} onClick={() => scrollToSection(target)} type="button">{label}<ArrowRight size={15} /></button>
            )
          ))}
        </nav>
        <div>
          <strong className="bw-footer-title">Need help?</strong>
          <div className="bw-whatsapp">
            <h3>Message Legal World directly on <u>WhatsApp</u>.</h3>
            <p>Our team is here to help you with anything you need.</p>
            <a className="bw-btn bw-btn-solid" href={`https://wa.me/${whatsappNumber}`} rel="noopener noreferrer" target="_blank">Chat on WhatsApp <ArrowRight size={16} /></a>
          </div>
        </div>
        <div>
          <strong className="bw-footer-title">Follow Legal World</strong>
          <p>Stay connected with Legal World across social platforms.</p>
          <div className="bw-socials">
            {socials.map(([label, short, href]) => (
              <a aria-label={label} href={href} key={label} rel="noopener noreferrer" target="_blank">{short}</a>
            ))}
          </div>
          <button className="bw-btn bw-btn-outline" onClick={() => scrollToSection('home')} type="button"><ArrowUp size={16} /> Back to Top</button>
        </div>
      </div>
      <div className="bw-footer-bottom">
        <div className="bw-container bw-footer-bottom-inner">
          <span>&copy; 2026 Legal World. All Rights Reserved.</span>
          <nav aria-label="Legal website links">
            <Link to="/website/privacy-policy">Privacy Policy</Link>
            <Link to="/website/terms-of-services">Terms of Services</Link>
            <Link to="/website/disclaimer">Disclaimer</Link>
            <Link to="/website/refund-policy">Refund Policy</Link>
            <Link to="/website/cookies-policy">Cookies Policy</Link>
          </nav>
          <span><ShieldCheck size={18} />Pakistan&apos;s AI Powered Legal Operating System</span>
        </div>
      </div>
    </footer>
  )
}

function useReveal() {
  useEffect(() => {
    const items = document.querySelectorAll('.bw-reveal')
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      items.forEach((item) => item.classList.add('is-visible'))
      return undefined
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible')
          observer.unobserve(entry.target)
        }
      })
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' })
    items.forEach((item) => observer.observe(item))
    return () => observer.disconnect()
  }, [])
}

function BlackHome() {
  useReveal()

  return (
    <div className="bw-page">
      <Nav />
      <main>
        <Hero />
        <Features />
        <Pricing />
        <AppDownload />
        <About />
        <FAQ />
        <Contact />
      </main>
      <Footer />
    </div>
  )
}

export default BlackHome
