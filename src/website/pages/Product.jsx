import { useState } from 'react'
import { Tour } from '../components/Intro'
import { FinalCta, Security } from '../components/Outro'
import { Button, Heading, Icon, Screen, TextLink } from '../components/ui'
import { gallery, links, phones, productGroups } from '../content'

export function PageHero({ badge, title, text, children }) {
  return (
    <section className="ws-page-hero">
      <div className="ws-container ws-center">
        {badge && <span className="ws-badge ws-tonal">{badge}</span>}
        <h1>{title}</h1>
        <p className="ws-lead">{text}</p>
        {children}
      </div>
    </section>
  )
}

export function JumpChips({ items }) {
  const [active, setActive] = useState(() => window.location.hash.slice(1) || items[0][0])
  return (
    <nav className="ws-chips ws-jump" aria-label="On this page">
      {items.map(([id, text]) => (
        <a key={id} className="ws-chip" href={`#${id}`} aria-current={active === id} onClick={() => setActive(id)}>
          {active === id && <Icon name="check" />}
          {text}
        </a>
      ))}
    </nav>
  )
}

export default function Product({ theme }) {
  return (
    <>
      <PageHero badge="Product" title="One workspace for your whole legal practice" text="16 modules across AI, cases, clients, documents, billing and security. Use what you need today and grow into the rest.">
        <div className="ws-row ws-actions">
          <Button href={links.signUp} size="l">Start Free Trial</Button>
          <Button href="/website/contact" size="l" variant="outlined">Book a Demo</Button>
        </div>
        <JumpChips items={productGroups.map((g) => [g.id, g.tab])} />
      </PageHero>
      <Tour theme={theme} />
      <div className="ws-container ws-section ws-flush">
        <Heading title="All major Legal World features">A complete legal operating system for AI-powered practice management.</Heading>
      </div>
      {productGroups.map((g, i) => (
        <section className={`ws-section ${i % 2 ? '' : 'ws-tint'}`} id={g.id} key={g.id}>
          <div className="ws-container">
            <div className={`ws-split ${i % 2 ? '' : 'ws-flip'}`}>
              <div className="ws-panel">
                <Screen name={g.image} theme={theme} alt={`${g.tab} screen`} />
              </div>
              <div className="ws-copy">
                <span className="ws-badge ws-tonal">{g.tab}</span>
                <h2>{g.title}</h2>
                <p className="ws-lead">{g.text}</p>
                <strong>{g.modules.length} modules</strong>
              </div>
            </div>
            <div className={`ws-grid ${g.modules.length === 4 ? 'ws-cols-4' : 'ws-cols-3'}`}>
              {g.modules.map(([icon, title, text]) => (
                <article className={`ws-card ws-feature ${i % 2 ? 'ws-outline' : ''}`} key={title}>
                  <span className="ws-icon-circle">
                    <Icon name={icon} size={24} />
                  </span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                  <TextLink href="#tour">Learn more</TextLink>
                </article>
              ))}
            </div>
          </div>
        </section>
      ))}
      <section className="ws-section ws-tint" id="screens">
        <div className="ws-container">
          <Heading title="See every module">
            Real screens from the Legal World app. Eight modules in one workspace, on desktop and on your phone.
          </Heading>
          <div className="ws-grid ws-cols-2">
            {gallery.map(([image, title, text]) => (
              <figure className="ws-card ws-outline ws-shot" key={title}>
                <Screen name={image} theme={theme} alt={`${title} screen`} />
                <figcaption>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </figcaption>
              </figure>
            ))}
          </div>
          <div className="ws-card ws-outline ws-mobile-app">
            <h3>Mobile app</h3>
            <p>The same workspace on your phone, with bottom navigation, quick create and Lex AI.</p>
            <div className="ws-phones">
              {phones.map((p) => (
                <Screen key={p} name={`phone-${p}`} theme={theme} alt={`Mobile ${p} screen`} />
              ))}
            </div>
          </div>
        </div>
      </section>
      <Security theme={theme} />
      <FinalCta title="See it on your own cases" text="Start a 7-day free trial as an individual lawyer, or book a demo for your firm." />
    </>
  )
}
