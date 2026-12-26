import { useState } from 'react'
import founder from '../assets/home/founder.png'
import { sendContactEmail } from '../../services/publicWebsiteService'
import { trackConversion } from '../../utils/analytics'
import { about, audiences, footerColumns, links, planFeatures, security, socials } from '../content'
import { useFaqs, usePlans } from '../useLive'
import { Accordion, Button, Heading, Icon, Logo, Screen, TextLink } from './ui'

const external = { target: '_blank', rel: 'noreferrer' }

export function Practise() {
  return (
    <section className="ws-section ws-tint" id="practise">
      <div className="ws-container">
        <Heading title="Built for how you practise">Two clear ways to start. Pick the one that fits you.</Heading>
        <div className="ws-grid ws-cols-2">
          {audiences.map((a) => (
            <article className="ws-card ws-audience" key={a.title}>
              <span className="ws-icon-circle">
                <Icon name={a.icon} size={24} />
              </span>
              <h3>{a.title}</h3>
              <p className="ws-lead">{a.text}</p>
              <ul className="ws-checks">
                {a.points.map((p) => (
                  <li key={p}>
                    <Icon name="check" />
                    {p}
                  </li>
                ))}
              </ul>
              <strong>{a.price}</strong>
              <Button href={a.cta[1]}>{a.cta[0]}</Button>
              <small>{a.note}</small>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

export function Security({ theme }) {
  return (
    <section className="ws-section">
      <div className="ws-container">
        <Heading title="Your clients' data stays protected">
          Security is built in from the start, for solo lawyers and for firms.
        </Heading>
        <div className="ws-grid ws-cols-4">
          {security.map(([icon, title, text]) => (
            <article className="ws-card ws-outline ws-feature" key={title}>
              <span className="ws-icon-circle">
                <Icon name={icon} size={24} />
              </span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
        <div className="ws-grid ws-cols-2 ws-security-screens">
          <Screen name="security-roles" theme={theme} alt="Roles and permissions screen" />
          <Screen name="security-audit" theme={theme} alt="Audit log screen" />
        </div>
      </div>
    </section>
  )
}

export function BillingToggle({ yearly, setYearly }) {
  return (
    <div className="ws-billing">
      <div className="ws-segmented">
        {[[false, 'Monthly'], [true, 'Yearly']].map(([v, text]) => (
          <button key={text} type="button" aria-pressed={yearly === v} onClick={() => setYearly(v)}>
            {yearly === v && <Icon name="check" />}
            {text}
          </button>
        ))}
      </div>
      <span className="ws-badge ws-tonal">Save 16.67%</span>
      <small>Save more with yearly billing</small>
    </div>
  )
}

export function PlanCard({ plan: p, yearly, included }) {
  return (
    <article className={`ws-plan ${p.popular ? 'ws-popular' : ''}`}>
      <div className="ws-plan-head">
        <small>{p.audience}</small>
        {p.popular && <span className="ws-badge">MOST POPULAR</span>}
        <h3>{p.name}</h3>
        {p.monthly ? (
          <>
            <p className="ws-price">
              <strong>{yearly ? p.yearly : p.monthly}</strong> / {yearly ? 'year' : 'month'}
            </p>
            <small>
              or {yearly ? `${p.monthly} / month` : `${p.yearly} / year (save 16.67%)`}
            </small>
          </>
        ) : (
          <>
            <p className="ws-price">
              <strong>Custom Pricing</strong>
            </p>
            <small>Tailored to your organisation</small>
          </>
        )}
      </div>
      <div className="ws-plan-body">
        <ul className="ws-specs">
          {p.specs.map((s, i) => (
            <li key={s}>
              <Icon name={['person', 'cloud', 'auto_awesome'][i]} />
              {s}
            </li>
          ))}
          <li className="ws-usage">
            <Icon name="info" />
            {p.usage}
          </li>
        </ul>
        {included && (
        <ul className="ws-included">
          {planFeatures.map((f) => (
            <li key={f}>
              <Icon name="check" size={16} />
              {f}
            </li>
          ))}
        </ul>
        )}
        <Button href={p.cta[1]} variant={p.popular ? 'filled' : 'outlined'}>{p.cta[0]}</Button>
        <small>{p.note}</small>
      </div>
    </article>
  )
}

export function LegalNote() {
  return (
    <p className="ws-fineprint">
      Prices are in Pakistani rupees. Paid plans renew automatically each month or year until cancelled. You can cancel any time in Settings &gt; Plan &amp; usage; you keep access until the end of the period already paid. See the <a href={links.terms} {...external}>Terms of Service</a> and <a href={links.refund} {...external}>Refund Policy</a>.
    </p>
  )
}

export function Pricing() {
  const [yearly, setYearly] = useState(false)
  const plans = usePlans()
  return (
    <section className="ws-section ws-tint" id="pricing">
      <div className="ws-container ws-center">
        <Heading title="Choose the Right Plan for Your Legal Practice">Start with a 7-day free trial. Cancel anytime.</Heading>
        <BillingToggle yearly={yearly} setYearly={setYearly} />
        <div className="ws-plans">
          {plans.map((p) => (
            <PlanCard key={p.name} plan={p} yearly={yearly} included />
          ))}
        </div>
        <p className="ws-fineprint">
          AI tokens measure how much Lex AI you use. As a rough guide, one research question uses about 500 tokens and one full draft about 3,000.
        </p>
        <LegalNote />
        <TextLink href="/pricing#compare">Compare all plans</TextLink>
      </div>
    </section>
  )
}

export function About() {
  return (
    <section className="ws-section" id="about">
      <div className="ws-container ws-about">
        <figure>
          <img src={founder} alt="Co-Founder and CEO Mrs. Madiha Afzal" loading="lazy" />
          <figcaption>Co- Founder &amp; CEO Mrs. Madiha Afzal</figcaption>
        </figure>
        <div>
          <p className="ws-eyebrow">About Us</p>
          <h2>About Us</h2>
          {about.map((p) => (
            <p className="ws-lead" key={p}>{p}</p>
          ))}
          <Button href={links.signUp}>Sign Up</Button>
        </div>
      </div>
    </section>
  )
}

export function Faq() {
  const faqs = useFaqs(6)
  return (
    <section className="ws-section ws-tint" id="faq">
      <div className="ws-container ws-faq">
        <div>
          <p className="ws-eyebrow">FAQ</p>
          <h2>Frequently Asked Questions</h2>
          <p className="ws-lead">Simple answers for lawyers and law firms evaluating Legal World.</p>
          <TextLink href={links.faq}>See all FAQs</TextLink>
        </div>
        <Accordion items={faqs} />
      </div>
    </section>
  )
}

export function ContactForm({ detailed = false }) {
  const hint = (text) => detailed && <small>{text}</small>
  const [status, setStatus] = useState({ state: 'idle', message: '' })
  const onSubmit = async (e) => {
    e.preventDefault()
    const form = e.currentTarget
    const data = Object.fromEntries(new FormData(form))
    setStatus({ state: 'sending', message: '' })
    try {
      await sendContactEmail(data)
      trackConversion('contact_sales_submission', { source: 'website_contact_form' })
      form.reset()
      setStatus({ state: 'sent', message: 'Your email has been sent to our support inbox.' })
    } catch (error) {
      setStatus({ state: 'error', message: error.message || 'Unable to send contact email. Please try again.' })
    }
  }
  return (
    <form className={`ws-form ${detailed ? 'ws-detailed' : ''}`} onSubmit={onSubmit}>
      {detailed && (
        <div className="ws-wide">
          <h2>Book a demo for your firm</h2>
          <small>All fields are required unless marked optional.</small>
        </div>
      )}
      <label>
        Name
        <input name="name" placeholder={detailed ? 'Your full name' : 'Enter your name'} required autoComplete="name" />
        {hint('As it should appear on the account.')}
      </label>
      <label>
        Email
        <input name="email" type="email" placeholder={detailed ? 'name@firm.pk' : 'Enter your email'} required autoComplete="email" />
        {hint('We send demo details here.')}
      </label>
      <label>
        Phone
        <input name="phone" type="tel" placeholder={detailed ? '+92 3XX XXXXXXX' : 'Enter your phone'} required autoComplete="tel" />
        {hint('We may call or WhatsApp you.')}
      </label>
      <label>
        Account type
        <select name="accountType" required defaultValue="">
          <option value="" disabled>Select account type</option>
          <option>Individual Lawyer</option>
          <option>Law Firm</option>
          <option>Enterprise Inquiry</option>
        </select>
        {hint('Individual Lawyer, Law Firm or Enterprise Inquiry')}
      </label>
      <label className="ws-wide">
        Message
        <textarea name="message" rows="4" placeholder={detailed ? 'Tell us about your practice' : 'How can we help?'} required />
        {hint('Tell us about your practice.')}
      </label>
      {detailed && (
        <label className="ws-wide ws-consent">
          <input type="checkbox" required />
          <span>I agree to the <a href="/website/terms-of-services">Terms of Services</a> and <a href="/website/privacy-policy">Privacy Policy</a></span>
        </label>
      )}
      <div className="ws-wide">
        <button className="ws-btn ws-btn-filled btn-m" type="submit" disabled={status.state === 'sending'}>{status.state === 'sending' ? 'Sending...' : detailed ? 'Book a Demo' : 'Submit'}</button>
        {status.message && <p role="status">{status.message}</p>}
        {detailed && <p><small>Free trial is for individual lawyers. Demos are for law firms, teams and enterprise.</small></p>}
      </div>
    </form>
  )
}

export function Contact() {
  return (
    <section className="ws-section" id="contact">
      <div className="ws-container ws-faq">
        <div>
          <p className="ws-eyebrow">Contact Us</p>
          <h2>Talk to Legal World</h2>
          <p className="ws-lead">Send your details and our team will help you choose the right workspace for your practice.</p>
        </div>
        <ContactForm />
      </div>
    </section>
  )
}

export function FinalCta({
  title = 'Ready to spend less time on admin?',
  text = 'Individual lawyers can start free in minutes. Law firms get a guided demo and setup plan.',
}) {
  return (
    <section className="ws-section ws-cta-section">
      <div className="ws-container">
        <div className="ws-cta">
          <div>
            <h2>{title}</h2>
            <p className="ws-lead">{text}</p>
          </div>
          <div className="ws-row">
            <Button href={links.signUp} size="l">Start Free Trial</Button>
            <Button href="/website/contact" size="l" variant="outlined">Book a Demo</Button>
          </div>
        </div>
      </div>
    </section>
  )
}

export function Footer() {
  return (
    <footer className="ws-footer">
      <div className="ws-container">
        <div className="ws-footer-top">
          <div className="ws-footer-brand">
            <Logo size={44} />
            <p>Legal World helps lawyers and law firms manage legal work, AI research, drafting, documents, clients, billing, and secure operations in one platform.</p>
            <ul className="ws-tags">
              <li>Secure</li>
              <li>AI Powered</li>
              <li>Cloud Based</li>
            </ul>
            <h4>Need help?</h4>
            <p>Message Legal World directly on WhatsApp. Our team is here to help you with anything you need.</p>
            <Button href={links.whatsapp} variant="outlined">
              <Icon name="chat" />
              Chat on WhatsApp
            </Button>
            <small>+92 301 9775260 · wa.me/923019775260</small>
          </div>
          <div className="ws-footer-columns">
            {footerColumns.map(([title, items]) => (
              <div key={title}>
                <h4>{title}</h4>
                {items.map(([text, href]) => (
                  <a key={text} href={href} {...(href.startsWith('http') && external)}>{text}</a>
                ))}
              </div>
            ))}
          </div>
        </div>
        <div>
          <h4>Follow Legal World</h4>
          <p>Stay connected with Legal World across social platforms.</p>
          <div className="ws-socials">
            {socials.map(([name, text, href]) => (
              <a key={name} href={href} {...external}>
                <strong>{name}</strong>
                <small>{text}</small>
              </a>
            ))}
          </div>
        </div>
        <div className="ws-footer-bottom">
          <span>© 2026 Legal World. All Rights Reserved.</span>
          <span>Pakistan's AI Powered Legal Operating System</span>
          <a href="#top">Back to Top</a>
        </div>
      </div>
    </footer>
  )
}
