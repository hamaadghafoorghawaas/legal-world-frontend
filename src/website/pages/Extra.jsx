import { useState } from 'react'
import founder from '../assets/home/founder.webp'
import emblem from '../assets/home/emblem.webp'
import { ContactForm, Faq as SiteFaq, Practise } from '../components/Outro'
import { Accordion, Button, Chips, Icon, TextLink } from '../components/ui'
import { about, faqs as homeFaqs, links, socials } from '../content'
import { useFaqs } from '../useLive'
import { PageHero } from './Product'

const CONTACT = '/website/contact'

function Cta({ title, text, children }) {
  return (
    <div className="ws-cta">
      <div>
        <h2>{title}</h2>
        <p className="ws-lead">{text}</p>
      </div>
      <div className="ws-row">{children}</div>
    </div>
  )
}

function IconCard({ icon, title, children }) {
  return (
    <article className="ws-card ws-outline ws-feature">
      <span className="ws-icon-circle"><Icon name={icon} size={24} /></span>
      <h3>{title}</h3>
      {children}
    </article>
  )
}

const values = [
  ['verified_user', 'Trust first', 'Client and case data is treated with the care the legal profession demands.'],
  ['balance', 'Built for Pakistan', 'Designed around Pakistani courts, cause lists, notices and practice.'],
  ['spa', 'Calm and simple', 'Plain words and clear screens, so the tool never gets in the way.'],
  ['bolt', 'Time back to lawyers', 'Every feature should save time on admin, research or drafting.'],
]

const story = 'Legal work in Pakistan still runs on diaries, paper files, spreadsheets and long WhatsApp threads. Hearing dates get missed, files get lost and hours go into drafting the same documents again.'

const pricingFaqsDifference = homeFaqs.filter(([q]) => q.startsWith('What is the difference'))

export function About() {
  return (
    <>
      <PageHero badge="About us" title="Helping Pakistani lawyers work smarter and faster" text={about[0]} />
      <section className="ws-section ws-tint">
        <div className="ws-container ws-grid ws-cols-2 ws-top ws-about-story">
          <article className="ws-card">
            <Icon name="flag" size={24} />
            <h2>Our mission</h2>
            <p className="ws-muted">To help legal professionals work smarter and faster, and to contribute to the timely and effective delivery of justice.</p>
          </article>
          <div className="ws-copy">
            <h2>Our story</h2>
            {[story, ...about.slice(1)].map((p) => <p className="ws-muted" key={p}>{p}</p>)}
          </div>
        </div>
      </section>
      <section className="ws-section">
        <div className="ws-container">
          <h2 className="ws-center ws-gap">Leadership</h2>
          <figure className="ws-card ws-outline ws-leader">
            <img src={founder} alt="Co-Founder and CEO Mrs. Madiha Afzal" />
            <figcaption>
              <h3>Mrs. Madiha Afzal</h3>
              <p><strong>Co-Founder &amp; CEO</strong></p>
              <p className="ws-muted">Leads Legal World’s mission to bring modern, secure and AI-powered tools to legal professionals across Pakistan.</p>
            </figcaption>
          </figure>
        </div>
      </section>
      <section className="ws-section ws-tint">
        <div className="ws-container">
          <h2 className="ws-center ws-gap">What we stand for</h2>
          <div className="ws-grid ws-cols-4 ws-values">
            {values.map(([icon, title, text]) => (
              <IconCard icon={icon} title={title} key={title}><p>{text}</p></IconCard>
            ))}
          </div>
        </div>
      </section>
      <section className="ws-section">
        <div className="ws-container">
          <header className="ws-heading">
            <p className="ws-eyebrow">Our Focus</p>
            <h2>Modern legal practice for Pakistan</h2>
            <p className="ws-lead">Legal World is Pakistan's AI Powered Legal Operating System designed to help lawyers and law firms modernize legal practice through AI, automation, and secure digital workflows.</p>
          </header>
          <div className="ws-grid ws-cols-2">
            <IconCard icon="auto_awesome" title="AI and automation"><p>Legal World helps reduce manual work through AI research, drafting, review, and workflow support.</p></IconCard>
            <IconCard icon="verified_user" title="Secure legal operations"><p>Legal World helps lawyers and firms improve organization, secure client data, and manage modern digital legal operations.</p></IconCard>
          </div>
        </div>
      </section>
      <SiteFaq />
      <section className="ws-section">
        <div className="ws-container ws-stack">
          <div className="ws-grid ws-cols-3 ws-company">
            <IconCard icon="business" title="Company"><p>Legal World (Pvt.) Ltd.<br />Pakistan</p></IconCard>
            <IconCard icon="chat" title="WhatsApp"><p><a href={links.whatsapp} target="_blank" rel="noreferrer">+92 301 9775260</a></p></IconCard>
            <IconCard icon="public" title="Follow us">
              <p>{socials.map(([name, , href]) => <a className="ws-inline" key={name} href={href} target="_blank" rel="noreferrer">{name}</a>)}</p>
            </IconCard>
          </div>
          <Cta title="Work with Legal World" text="Start a free trial as an individual lawyer, or book a demo for your firm.">
            <Button href={links.signUp} size="l">Start Free Trial</Button>
            <Button href={CONTACT} size="l" variant="outlined">Book a Demo</Button>
          </Cta>
        </div>
      </section>
    </>
  )
}

function Search({ value, onChange, label }) {
  return (
    <label className="ws-search">
      <Icon name="search" />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={label} aria-label={label} />
    </label>
  )
}

const topics = [
  ['start', 'rocket_launch', 'Getting started', /./],
  ['billing', 'payments', 'Plans and billing', /pric|cost|billing|invoice|plan|trial|pay|refund|subscri/i],
  ['lex', 'auto_awesome', 'Ask Lex AI', /\bAI\b|Lex|draft|research|token/i],
  ['security', 'shield', 'Security and data', /secur|data|file|privacy|encrypt|document/i],
  ['firms', 'apartment', 'Law firms and teams', /firm|team|workspace|user|role/i],
]
// The question decides the topic; "Getting started" takes whatever matches nothing else.
const topicOf = (question) => {
  if (/who can use|get started|difference/i.test(question)) return 'start'
  if (/separate workspaces/i.test(question)) return 'firms'
  return (['security', 'billing', 'lex', 'firms'].find((id) => topics.find((t) => t[0] === id)[3].test(question))) || 'start'
}

export function Faq() {
  const api = useFaqs()
  const extra = pricingFaqsDifference.filter(([q]) => !api.some(([a]) => a === q))
  const faqs = [...api.slice(0, 1), ...extra, ...api.slice(1)]
  const [query, setQuery] = useState(() => new URLSearchParams(window.location.search).get('q') || '')
  const found = faqs.filter(([q, a]) => `${q} ${a}`.toLowerCase().includes(query.trim().toLowerCase()))
  const groups = topics.map((t) => [...t, found.filter(([q]) => topicOf(q) === t[0])]).filter((g) => g[4].length)
  return (
    <>
      <div className="ws-tint ws-faq-hero">
        <PageHero badge="FAQ" title="Frequently asked questions" text="Simple answers for lawyers and law firms evaluating Legal World.">
          <Search value={query} onChange={setQuery} label="Search questions" />
        </PageHero>
      </div>
      <section className="ws-section">
        <div className="ws-container ws-stack">
          {found.length ? (
            <div className="ws-topics">
              <nav aria-label="Topics">
                <p className="ws-eyebrow">Topics</p>
                {groups.map(([id, icon, title]) => (
                  <button type="button" key={id} onClick={() => document.getElementById(`faq-${id}`).scrollIntoView({ behavior: 'smooth' })}>
                    <Icon name={icon} size={20} />
                    {title}
                  </button>
                ))}
              </nav>
              <div className="ws-stack">
                {groups.map(([id, icon, title, , items]) => (
                  <section id={`faq-${id}`} key={id}>
                    <h2><Icon name={icon} size={24} />{title}</h2>
                    <Accordion items={items} />
                  </section>
                ))}
              </div>
            </div>
          ) : <p className="ws-muted">No question matches your search.</p>}
          <Cta title="Still have questions?" text="Message our team on WhatsApp or send us your details.">
            <Button href={links.whatsapp}>Chat on WhatsApp</Button>
            <Button href={CONTACT} variant="outlined">Contact us</Button>
          </Cta>
        </div>
      </section>
    </>
  )
}

export function ContactUs() {
  return (
    <section className="ws-section ws-tint ws-contact-page">
      <div className="ws-container ws-contact">
        <div className="ws-copy">
          <span className="ws-badge ws-tonal">Contact · Book a Demo</span>
          <h1>Talk to Legal World</h1>
          <p className="ws-lead">Send your details and our team will help you choose the right workspace for your practice.</p>
          <h2 className="ws-sr">Other ways to start</h2>
          <IconCard icon="person" title="Individual lawyer?">
            <p>You do not need a demo. Start your 7-day free trial now.</p>
            <Button href={links.signUp} variant="outlined">Start Free Trial</Button>
          </IconCard>
          <IconCard icon="chat" title="Prefer WhatsApp?">
            <p>Message us on +92 301 9775260 for quick answers.</p>
            <Button href={links.whatsapp} variant="outlined">Chat on WhatsApp</Button>
          </IconCard>
        </div>
        <div className="ws-card">
          <ContactForm detailed />
        </div>
      </div>
    </section>
  )
}

function ListHero({ badge, title, text, children }) {
  return (
    <header className="ws-section ws-list-hero">
      <div className="ws-container">
        <span className="ws-badge ws-tonal">{badge}</span>
        <h1>{title}</h1>
        <p className="ws-lead">{text}</p>
        {children}
      </div>
    </header>
  )
}

function PostCard({ post }) {
  return (
    <article className="ws-card ws-post">
      <span className="ws-thumb"><Icon name="article" size={24} /></span>
      <span className="ws-badge ws-tonal">{post.category}</span>
      <h3>{post.title}</h3>
      <p>{post.description}</p>
      <small>{post.date} · {post.readTime}</small>
      <TextLink href={`/blog/${post.slug}`}>Read Article</TextLink>
    </article>
  )
}

export function Blog({ posts }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [limit, setLimit] = useState(9)
  const categories = ['All', ...new Set(posts.map((p) => p.category).filter(Boolean))]
  const filtering = category !== 'All' || query.trim() !== ''
  const matching = posts.filter((p) => (category === 'All' || p.category === category) && `${p.title} ${p.description}`.toLowerCase().includes(query.trim().toLowerCase()))
  return (
    <>
      <ListHero badge="Blog" title="Legal World Articles & Blog" text="Helpful articles, legal technology insights, AI guidance, and practice management resources for lawyers, law firms, and legal teams.">
        <Chips label="Filter by topic" items={categories.map((c) => [c, c])} value={category} onChange={setCategory} />
        <Search value={query} onChange={setQuery} label="Search articles..." />
      </ListHero>
      <section className="ws-section ws-tint">
        <div className="ws-container ws-stack">
          {!filtering && (
          <article className="ws-card ws-featured">
            <span className="ws-thumb"><Icon name="event" size={32} /></span>
            <div className="ws-prose">
              <span className="ws-badge">Featured</span>
              <h2>How AI Is Transforming Legal Practice in Pakistan</h2>
              <p>Discover how lawyers and law firms are using AI-powered legal research, drafting, document review, and automation to save time and improve client service.</p>
              <small>June 10, 2026 · 8 min read</small>
              <TextLink href={`/blog/${posts[0].slug}`}>Read Article</TextLink>
            </div>
          </article>
          )}
          {!matching.length && <p className="ws-muted ws-center" role="status">No articles match your search.</p>}
          <div className="ws-grid ws-cols-3">{matching.slice(0, limit).map((post) => <PostCard post={post} key={post.slug} />)}</div>
          {matching.length > limit && (
            <div><button type="button" className="ws-btn ws-btn-outlined btn-m" onClick={() => setLimit(limit + 9)}>Load More Articles</button></div>
          )}
        </div>
      </section>
    </>
  )
}

export function Article({ posts, slug }) {
  const post = posts.find((p) => p.slug === slug) || posts[0]
  const [copied, setCopied] = useState(false)
  const share = () => {
    if (navigator.share) navigator.share({ title: post.title, url: window.location.href }).catch(() => {})
    else navigator.clipboard.writeText(window.location.href).then(() => setCopied(true))
  }
  return (
    <>
      <article className="ws-section ws-article">
        <div className="ws-container ws-narrow ws-prose">
          <nav className="ws-crumbs" aria-label="Breadcrumb">
            <a href="/blog">Blog</a>
            <Icon name="chevron_right" />
            <span>{post.category}</span>
          </nav>
          <h1>{post.title}</h1>
          <p className="ws-lead">{post.description}</p>
          <div className="ws-author">
            <span>LW</span>
            <div>
              <strong>Legal World team</strong>
              <small>{post.date} · {post.readTime}</small>
            </div>
            <button type="button" onClick={share} aria-label="Share this article"><Icon name={copied ? 'check' : 'share'} size={20} /></button>
          </div>
          <span className="ws-thumb ws-cover"><Icon name="event" size={32} /></span>
          <h2>Overview</h2>
          <p>{post.description}</p>
          {post.sections.map(([heading, body]) => (
            <section key={heading}>
              <h2>{heading}</h2>
              <p>{body}</p>
            </section>
          ))}
          <h2>Key points</h2>
          <ul>{post.points.map((point) => <li key={point}>{point}</li>)}</ul>
          <h2>How Legal World helps</h2>
          <p>Legal World brings AI, cases, clients, documents, billing, tasks, hearings, permissions, and secure workflows into one professional legal operating system.</p>
          <ul className="ws-chips">
            <li className="ws-chip">{post.category}</li>
          </ul>
          <Button href="/pricing">View Plans</Button>
        </div>
      </article>
      <section className="ws-section ws-tint">
        <div className="ws-container">
          <h2 className="ws-gap">Related articles</h2>
          <div className="ws-grid ws-cols-3">
            {posts.filter((p) => p.slug !== post.slug).slice(0, 3).map((p) => <PostCard post={p} key={p.slug} />)}
          </div>
          <Cta title="Track every hearing in one place" text="Start a 7-day free trial, or book a demo for your firm.">
            <Button href={links.signUp}>Start Free Trial</Button>
            <Button href={CONTACT} variant="outlined">Book a Demo</Button>
          </Cta>
        </div>
      </section>
    </>
  )
}

const guideTopics = [
  ['Getting started', /getting|mobile/i],
  ['Cases & hearings', /case|task|calendar/i],
  ['Ask Lex AI', /lex|\bAI\b/i],
  ['Documents', /document/i],
  ['Billing', /billing|invoice/i],
  ['Firm admin', /./],
]
const guideTopic = (title) => guideTopics.find(([, match]) => match.test(title))[0]

export function Guides({ guides }) {
  const [query, setQuery] = useState('')
  const [topic, setTopic] = useState('All')
  const shown = guides.filter((g) => (topic === 'All' || guideTopic(g.title) === topic) && `${g.title} ${g.description}`.toLowerCase().includes(query.trim().toLowerCase()))
  const minutes = Math.round(guides.reduce((sum, g) => { const [m, sec] = g.duration.split(':'); return sum + Number(m) + Number(sec) / 60 }, 0))
  return (
    <>
      <ListHero badge="Watch Guides" title="Legal World Watch Guides" text="Short video guides to help users understand each Legal World module step by step.">
        <Chips label="Filter by topic" items={['All', ...guideTopics.map(([t]) => t)].map((t) => [t, t])} value={topic} onChange={setTopic} />
        <Search value={query} onChange={setQuery} label="Search watch guides..." />
      </ListHero>
      <section className="ws-section ws-tint">
        <div className="ws-container ws-stack">
          <h2 className="ws-sr">All guides</h2>
          <p className="ws-start"><Icon name="play_circle" size={20} />Start here: {guides.length} guides · about {minutes} minutes</p>
          {!shown.length && <p className="ws-muted ws-center" role="status">No guides match your search.</p>}
          <div className="ws-grid ws-cols-3">
            {shown.map((guide) => (
              <a className="ws-card ws-guide" href={`/watch-guides/${guide.slug}`} key={guide.slug}>
                <span className="ws-video">
                  <span className="ws-play"><Icon name="play_arrow" size={24} /></span>
                  <small>{guide.duration}</small>
                </span>
                <h3>{guide.title}</h3>
                <p>{guide.description}</p>
                <small>{guideTopic(guide.title)} · {guide.stepCount}</small>
              </a>
            ))}
          </div>
          <Cta title="Prefer a live walkthrough?" text="Law firms can book a demo. Individual lawyers can message us on WhatsApp.">
            <Button href={CONTACT}>Book a Demo</Button>
            <Button href={links.whatsapp} variant="outlined">Chat on WhatsApp</Button>
          </Cta>
        </div>
      </section>
    </>
  )
}

export function Guide({ guides, slug }) {
  const guide = guides.find((g) => g.slug === slug) || guides[0]
  return (
    <section className="ws-section">
      <div className="ws-container ws-narrow ws-prose">
        <TextLink href="/watch-guides">Back to Watch Guides</TextLink>
        <h1>{guide.title}</h1>
        <p className="ws-lead">{guide.description}</p>
        <small>{guide.duration} · {guide.stepCount}</small>
        <div className="ws-video ws-large">
          <Icon name="play_circle" size={64} />
          <strong>Video guide coming soon</strong>
        </div>
        <h2>What this guide covers</h2>
        <ol>{guide.steps.map((step) => <li key={step}>{step}</li>)}</ol>
        <h2>Recommended next step</h2>
        <p>Open Legal World and follow the same steps inside your workspace to complete the workflow with real data.</p>
        <Button href={links.signIn}>Open Legal World</Button>
      </div>
    </section>
  )
}

const legalTabs = [
  ['privacy', 'Privacy Policy', links.privacy],
  ['terms', 'Terms of Services', links.terms],
  ['disclaimer', 'Disclaimer', links.disclaimer],
  ['refund', 'Refund Policy', links.refund],
  ['cookies', 'Cookies Policy', links.cookies],
]

function withEmail(text) {
  const email = 'support@legalworld.ai'
  if (!text.includes(email)) return text
  const [before, after] = text.split(email)
  return <>{before}<a href={`mailto:${email}`}>{email}</a>{after}</>
}

export function Legal({ documents, type }) {
  const doc = documents[type] || documents.privacy
  const sections = doc.sections || []
  return (
    <>
      <header className="ws-section ws-tint ws-legal-head">
        <div className="ws-container">
          <nav className="ws-chips" aria-label="Legal pages">
            {legalTabs.map(([id, label, href]) => (
              <a className="ws-chip" aria-current={id === type} href={href} key={id}>{id === type && <Icon name="check" />}{label}</a>
            ))}
          </nav>
          <h1>{doc.title}</h1>
          {doc.updated && <p className="ws-muted">Last updated: {doc.updated}</p>}
        </div>
      </header>
      <div className={`ws-section ws-container ws-legal ${sections.length ? '' : 'ws-single'}`}>
        {sections.length > 0 && (
          <nav className="ws-toc" aria-label="On this page">
            <small>On this page</small>
            {sections.map(([heading], i) => (
              <button type="button" key={heading} onClick={() => document.getElementById(`part-${i}`).scrollIntoView()}>{heading}</button>
            ))}
          </nav>
        )}
        <article className="ws-prose">
          <TextLink href="/">Back to Home</TextLink>
          {doc.description && <p>{doc.description}</p>}
          {(doc.paragraphs || []).map((p) => <p key={p}>{withEmail(p)}</p>)}
          {sections.map(([heading, body], i) => (
            <section id={`part-${i}`} key={heading}>
              <h2>{heading}</h2>
              <p>{withEmail(body)}</p>
            </section>
          ))}
        </article>
      </div>
    </>
  )
}

export function GetStarted() {
  return (
    <>
      <h1 className="ws-sr">Get started with Legal World</h1>
      <Practise />
    </>
  )
}

export function NotFound() {
  const [query, setQuery] = useState('')
  const search = (e) => {
    e.preventDefault()
    window.location.assign(`/website/faq?q=${encodeURIComponent(query.trim())}`)
  }
  return (
    <section className="ws-section ws-tint ws-center">
      <div className="ws-container ws-missing">
        <img src={emblem} alt="" />
        <p className="ws-code">404</p>
        <h1>This page could not be found</h1>
        <p className="ws-muted">The link may be old or mistyped. Try one of these instead.</p>
        <form onSubmit={search}>
          <Search value={query} onChange={setQuery} label="Search Legal World" />
        </form>
        <nav className="ws-chips" aria-label="Popular pages">
          {[['Features', '/product'], ['Pricing', '/pricing'], ['Blog', '/blog'], ['FAQ', '/website/faq'], ['Contact', CONTACT]].map(([label, href]) => (
            <a className="ws-chip" href={href} key={label}>{label}</a>
          ))}
        </nav>
        <div className="ws-row">
          <Button href="/">Go to home</Button>
          <Button href={CONTACT} variant="outlined">Contact us</Button>
        </div>
      </div>
    </section>
  )
}
