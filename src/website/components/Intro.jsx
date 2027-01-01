import { useState } from 'react'
import { appPoints, appStores, features, heroModules, lexPoints, links, modules, problems, tourTabs } from '../content'
import { StoreButton } from './StoreButton'
import { Button, Chips, Fold, Heading, HeroScreen, Icon, Screen, TextLink, TourScreen } from './ui'

export function Hero({ theme }) {
  return (
    <section className="ws-hero">
      <div className="ws-container ws-center">
        <p className="ws-pill">
          <Icon name="verified_user" />
          Secure. Trusted. Built for Legal Professionals.
        </p>
        <h1>Pakistan's Most Advanced AI Powered Legal Operating System</h1>
        <p className="ws-lead">
          Research, draft, manage cases and track every hearing in one secure place. Made for High Courts, district courts and the way you already practise.
        </p>
        <div className="ws-hero-actions">
          <div>
            <Button href={links.signUp} size="l">Get Started Now</Button>
            <small>For individual lawyers · 7 days free</small>
          </div>
          <div>
            <Button href="#features" size="l" variant="outlined">Explore Features</Button>
          </div>
        </div>
        <ul className="ws-module-pills">
          {heroModules.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
        <HeroScreen theme={theme} />
      </div>
    </section>
  )
}

export function MobileApp({ theme }) {
  return (
    <section className="ws-section ws-tint" id="mobile-app">
      <div className="ws-container ws-app">
        <div>
          <p className="ws-eyebrow">Mobile app</p>
          <h2>Your legal practice, now in your pocket</h2>
          <p className="ws-lead">The same Legal World workspace on your phone, for Android and iPhone.</p>
          <ul>
            {appPoints.map(([icon, text]) => (
              <li key={text}>
                <Icon name={icon} size={24} />
                {text}
              </li>
            ))}
          </ul>
          <div className="ws-stores">
            {appStores.map(([name, href]) => <StoreButton key={name} name={name} href={href} />)}
          </div>
        </div>
        <div className="ws-app-phones">
          {['agenda', 'dashboard', 'lex'].map((name) => (
            <Screen key={name} name={`phone-${name}`} theme={theme} alt={`Legal World mobile app, ${name} screen`} />
          ))}
        </div>
      </div>
    </section>
  )
}

export function Problems() {
  return (
    <section className="ws-section">
      <div className="ws-container">
        <Heading title="Less admin. Fewer missed dates. Faster drafts.">
          Three problems every Pakistani lawyer knows, and how Legal World solves them.
        </Heading>
        <div className="ws-grid ws-cols-3">
          {problems.map((p) => (
            <article className="ws-problem" key={p.title}>
              <div className="ws-problem-before">
                <Icon name={p.icon} size={24} />
                <h3>{p.title}</h3>
                <p>{p.text}</p>
              </div>
              <div className="ws-problem-after">
                <span className="ws-with">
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
    <section className="ws-section ws-tint" id="lex">
      <div className="ws-container ws-lex">
        <div>
          <span className="ws-badge">Ask Lex AI</span>
          <h2>Research, draft and review in minutes, not days</h2>
          <p className="ws-lead">
            Lex AI is your legal assistant inside Legal World. It works with your case files and gives answers with sources you can check.
          </p>
          <ul className="ws-lex-points">
            {lexPoints.map(([icon, title, text]) => (
              <li key={title}>
                <span className="ws-icon-circle">
                  <Icon name={icon} size={24} />
                </span>
                <span>
                  <strong>{title}</strong>
                  <small>{text}</small>
                </span>
              </li>
            ))}
          </ul>
          <div className="ws-row">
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
    <section className="ws-section" id="modules">
      <div className="ws-container">
        <Heading title="Everything your practice runs on">
          Six core modules that replace diaries, spreadsheets and scattered files.
        </Heading>
        {modules.map(([id, eyebrow, title, text]) => (
          <div className="ws-module" key={id}>
            <div className="ws-module-panel">
              <Screen name={`module-${id}`} theme={theme} alt={`${eyebrow} screen`} />
            </div>
            <div className="ws-module-copy">
              <p className="ws-eyebrow">{eyebrow}</p>
              <h3>{title}</h3>
              <p className="ws-lead">{text}</p>
              <TextLink href="/product">Learn more</TextLink>
            </div>
          </div>
        ))}
        <div className="ws-center">
          <Button href="#features" size="l" variant="outlined" icon="arrow_forward">See all features</Button>
        </div>
      </div>
    </section>
  )
}

export function Features() {
  return (
    <section className="ws-section ws-tint" id="features">
      <div className="ws-container">
        <p className="ws-eyebrow ws-center">Features</p>
        <Heading title="Everything legal teams need in one secure place">
          Legal World brings AI, matter management, documents, clients, billing, and daily legal operations into one connected platform.
        </Heading>
        <Fold className="ws-grid ws-cols-4 ws-mini" more={`See all ${features.length} features`}>
          {features.map(([icon, title, text]) => (
            <article className="ws-card ws-feature" key={title}>
              <span className="ws-icon-circle">
                <Icon name={icon} size={24} />
              </span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </Fold>
      </div>
    </section>
  )
}

export function Tour({ theme }) {
  const [tab, setTab] = useState('cases')
  const label = tourTabs.find(([id]) => id === tab)[1]
  return (
    <section className="ws-section" id="tour">
      <div className="ws-container ws-center">
        <Heading title="Take the product tour">
          Click a module to see the real Legal World screens, then jump into the live demo.
        </Heading>
        <Chips label="Module" items={tourTabs} value={tab} onChange={setTab} />
        <TourScreen name={tab} theme={theme} alt={`${label} screen`} />
        <Button href="/website/contact" size="l">See live demo</Button>
      </div>
    </section>
  )
}
