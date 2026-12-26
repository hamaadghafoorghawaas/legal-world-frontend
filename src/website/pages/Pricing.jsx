import { useState } from 'react'
import { BillingToggle, LegalNote, PlanCard } from '../components/Outro'
import { Accordion, Button, Chips, Heading, Icon, Screen, TextLink } from '../components/ui'
import { bestFor, compareRows, firmOnlyFeatures, includedIcons, links, pricingFeatures, pricingFaqs, tokenCards } from '../content'
import { usePlans } from '../useLive'
import { PageHero } from './Product'


const trust = [
  ['verified_user', 'Trusted by 2,000+ Lawyers', 'Across Pakistan'],
  ['lock', 'Bank Level Security', 'Your data is encrypted and 100% secure'],
  ['event', '7-Day Free Trial', 'Try all features. Cancel anytime.'],
  ['devices', 'Access Anywhere', 'Web, iOS & Android'],
  ['support_agent', 'Need Help Choosing?', 'Talk to Sales', '/website/contact'],
]

export default function Pricing({ theme }) {
  const [yearly, setYearly] = useState(true)
  const [group, setGroup] = useState('individual')
  const plans = usePlans()
  const groups = [
    ['individuals', 'For individual lawyers', 'Start a free trial and set up in minutes.', plans.slice(0, 2)],
    ['firms', 'For law firms and teams', 'Book a demo. We help set up users and roles.', plans.slice(2)],
  ]
  return (
    <>
      <PageHero badge="Secure. Trusted. Built for Legal Professionals." title="Choose the Right Plan for Your Legal Practice" text="Start with a 7-day free trial. Cancel anytime. All prices in PKR.">
        <BillingToggle yearly={yearly} setYearly={setYearly} />
        <div className="lw-plan-groups">
          {groups.map(([id, title, text, list]) => (
            <div className={`lw-plan-group lw-${id}`} key={id}>
              <header>
                <strong>{title}</strong>
                <p>{text}</p>
              </header>
              <div>
                {list.map((p) => (
                  <PlanCard key={p.name} plan={p} yearly={yearly} />
                ))}
              </div>
            </div>
          ))}
        </div>
        <ul className="lw-trust">
          {trust.map(([icon, title, text, href]) => (
            <li key={title}>
              <Icon name={icon} size={28} />
              <strong>{title}</strong>
              {href ? <a href={href}>{text}</a> : <span>{text}</span>}
            </li>
          ))}
        </ul>
        <LegalNote />
      </PageHero>

      <section className="lw-section lw-tint">
        <div className="lw-container">
          <Heading title="Included in every plan">The full toolkit, whatever plan you choose.</Heading>
          <ul className="lw-tiles">
            {pricingFeatures.map((f, i) => (
              <li key={f}>
                <Icon name={includedIcons[i] || 'check'} size={24} />
                {f}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="lw-section lw-tint lw-flush" id="compare">
        <div className="lw-container">
          <Heading title="Compare plans">Users, storage and AI usage side by side.</Heading>
          <div className="lw-compare-groups"><Chips label="Plans to compare" value={group} onChange={setGroup} items={[['individual', 'Individual'], ['firm', 'Law Firm'], ['enterprise', 'Enterprise']]} /></div>
          <div className="lw-table-wrap">
            <table className="lw-compare" data-group={group}>
              <thead>
                <tr>
                  <th scope="col">Feature</th>
                  {plans.map((p) => (
                    <th scope="col" key={p.name}>
                      <span className={p.popular ? 'lw-highlight' : ''}>{p.name}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Best for</th>
                  {bestFor.map((v) => <td key={v}>{v}</td>)}
                </tr>
                {compareRows.map(([label, ...values]) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    {values.map((v, i) => <td key={i}>{v}</td>)}
                  </tr>
                ))}
                {[...pricingFeatures, ...firmOnlyFeatures].map((f) => (
                  <tr key={f}>
                    <th scope="row">{f}</th>
                    {plans.map((p) => (
                      firmOnlyFeatures.includes(f) && p.audience !== 'Law Firm'
                        ? <td key={p.name} aria-label="Not included">—</td>
                        : <td key={p.name} aria-label="Included"><Icon name="check" /></td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <td />
                  {plans.map((p) => (
                    <td key={p.name}>
                      <Button href={p.cta[1]} variant={p.popular ? 'filled' : 'outlined'}>
                        {p.cta[1] === links.signUp ? 'Free trial' : p.cta[0]}
                      </Button>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="lw-section">
        <div className="lw-container lw-center">
          <Heading title="What are AI tokens?">
            Tokens measure how much Lex AI you use each month. Here is what they mean in practice.
          </Heading>
          <div className="lw-grid lw-cols-3 lw-tokens">
            {tokenCards.map(([icon, value, label, text]) => (
              <article className="lw-card lw-outline" key={label}>
                <Icon name={icon} size={24} />
                <h2>{value}</h2>
                <strong>{label}</strong>
                <p>{text}</p>
              </article>
            ))}
          </div>
          <div className="lw-usage-panel">
            <Screen name="screen-usage" theme={theme} alt="Plan and usage screen" />
            <p>In the app, Settings › Plan &amp; usage shows AI tokens like a monthly allowance. Each question, draft or review uses some, and the meter resets on your billing date.</p>
          </div>
          <p className="lw-fineprint">Estimates only. Actual usage depends on the length of your questions, files and drafts.</p>
        </div>
      </section>

      <section className="lw-section">
        <div className="lw-container lw-faq">
          <div>
            <h2>Pricing questions</h2>
            <TextLink href={links.faq}>All FAQs</TextLink>
          </div>
          <Accordion items={pricingFaqs} />
        </div>
      </section>

      <section className="lw-section lw-cta-section">
        <div className="lw-container">
          <div className="lw-cta">
            <div>
              <h2>Need more users or custom AI usage?</h2>
              <p className="lw-lead">Enterprise plans include custom users, storage and AI usage for legal departments and large firms.</p>
            </div>
            <div className="lw-row">
              <Button href="/website/contact" size="l">Contact Sales</Button>
              <Button href={links.whatsapp} size="l" variant="outlined">
                <Icon name="chat" />
                Chat on WhatsApp
              </Button>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
