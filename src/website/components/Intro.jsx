import { useState } from 'react'
import { features, heroModules, lexPoints, links, modules, problems, stats, tourTabs } from '../content'
import { Button, Chips, Heading, HeroScreen, Icon, Screen, TextLink } from './ui'

export function Hero({ theme }) {
  return (
    <section className="lw-hero">
      <div className="lw-container lw-center">
        <p className="lw-pill">
          <Icon name="verified_user" />
          Secure. Trusted. Built for Legal Professionals.
        </p>
        <h1>Pakistan's Most Advanced AI Powered Legal Operating System</h1>
        <p className="lw-lead">
          Research, draft, manage cases and track every hearing in one secure place. Made for High Courts, district courts and the way you already practise.
        </p>
        <div className="lw-hero-actions">
          <div>
            <Button href={links.signUp} size="l">Get Started Now</Button>
            <small>For individual lawyers · 7 days free</small>
          </div>
          <div>
            <Button href="#features" size="l" variant="outlined">Explore Features</Button>
          </div>
        </div>
        <ul className="lw-module-pills">
          {heroModules.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
        <HeroScreen theme={theme} />
      </div>
    </section>
  )
}

export function Trust() {
  return (
    <section className="lw-section lw-tint">
      <div className="lw-container">
        <Heading title="Trusted by legal professionals across Pakistan" />
        <div className="lw-grid lw-cols-4">
          {stats.map(([value, label]) => (
            <div className="lw-card lw-stat" key={label}>
              <strong>{value}</strong>
              <span>{label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export function Problems() {
  return (
    <section className="lw-section">
      <div className="lw-container">
        <Heading title="Less admin. Fewer missed dates. Faster drafts.">
          Three problems every Pakistani lawyer knows, and how Legal World solves them.
        </Heading>
        <div className="lw-grid lw-cols-3 lw-top">
          {problems.map((p) => (
            <article className="lw-problem" key={p.title}>
              <div className="lw-problem-before">
                <Icon name={p.icon} size={24} />
                <h3>{p.title}</h3>
                <p>{p.text}</p>
              </div>
              <div className="lw-problem-after">
                <span className="lw-with">
                  <Icon name="arrow_downward" />
                  With Legal World
                </span>
                <h4>{p.fix}</h4>
                <p>{p.fixText}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

export function Lex({ theme }) {
  const [tab, setTab] = useState('research')
  return (
    <section className="lw-section lw-tint" id="lex">
      <div className="lw-container lw-lex">
        <div>
          <span className="lw-badge">Ask Lex AI</span>
          <h2>Research, draft and review in minutes, not days</h2>
          <p className="lw-lead">
            Lex AI is your legal assistant inside Legal World. It works with your case files and gives answers with sources you can check.
          </p>
          <ul className="lw-lex-points">
            {lexPoints.map(([icon, title, text]) => (
              <li key={title}>
                <span className="lw-icon-circle">
                  <Icon name={icon} size={24} />
                </span>
                <span>
                  <strong>{title}</strong>
                  <small>{text}</small>
                </span>
              </li>
            ))}
          </ul>
          <div className="lw-row">
            <Button href={links.signUp}>Try Lex AI free</Button>
            <TextLink href="#tour">How Lex AI works</TextLink>
          </div>
        </div>
        <div className="lex-demo">
          <Chips label="Lex AI mode" value={tab} onChange={setTab} items={[['research', 'Research'], ['drafting', 'Drafting'], ['review', 'Review']]} />
          <Screen name={`lex-${tab}`} theme={theme} alt={`Ask Lex AI ${tab} screen`} />
        </div>
      </div>
    </section>
  )
}

export function Modules({ theme }) {
  return (
    <section className="lw-section" id="modules">
      <div className="lw-container">
        <Heading title="Everything your practice runs on">
          Six core modules that replace diaries, spreadsheets and scattered files.
        </Heading>
        {modules.map(([id, eyebrow, title, text]) => (
          <div className="lw-module" key={id}>
            <div className="lw-module-panel">
              <Screen name={`module-${id}`} theme={theme} alt={`${eyebrow} screen`} />
            </div>
            <div className="lw-module-copy">
              <p className="lw-eyebrow">{eyebrow}</p>
              <h3>{title}</h3>
              <p className="lw-lead">{text}</p>
              <TextLink href="/product">Learn more</TextLink>
            </div>
          </div>
        ))}
        <div className="lw-center">
          <Button href="#features" size="l" variant="outlined" icon="arrow_forward">See all features</Button>
        </div>
      </div>
    </section>
  )
}

export function Features() {
  return (
    <section className="lw-section lw-tint" id="features">
      <div className="lw-container">
        <p className="lw-eyebrow lw-center">Features</p>
        <Heading title="Everything legal teams need in one secure place">
          Legal World brings AI, matter management, documents, clients, billing, and daily legal operations into one connected platform.
        </Heading>
        <div className="lw-grid lw-cols-4">
          {features.map(([icon, title, text]) => (
            <article className="lw-card lw-feature" key={title}>
              <span className="lw-icon-circle">
                <Icon name={icon} size={24} />
              </span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

export function Tour({ theme }) {
  const [tab, setTab] = useState('cases')
  const label = tourTabs.find(([id]) => id === tab)[1]
  return (
    <section className="lw-section" id="tour">
      <div className="lw-container lw-center">
        <Heading title="Take the product tour">
          Click a module to see the real Legal World screens, then jump into the live demo.
        </Heading>
        <Chips label="Module" items={tourTabs} value={tab} onChange={setTab} />
        <Screen className="lw-tour-screen" name={`tour-${tab}`} theme={theme} alt={`${label} screen`} />
        <Button href="/website/contact" size="l">See live demo</Button>
      </div>
    </section>
  )
}
