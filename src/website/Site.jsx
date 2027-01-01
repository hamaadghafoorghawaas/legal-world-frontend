import { useEffect, useState } from 'react'
import Header from './components/Header'
import { Features, Hero, Lex, MobileApp, Modules, Problems, Tour } from './components/Intro'
import { About, Contact, Faq, FinalCta, Footer, Pricing, Security } from './components/Outro'
import { WhatsAppFab } from './components/WhatsAppFab'
import * as Extra from './pages/Extra'
import PricingPage from './pages/Pricing'
import Product from './pages/Product'
import Solutions from './pages/Solutions'
import useSiteNavigation from './useSiteNavigation'
import { applyTheme } from '../utils/theme'
import './website.css'
import './extra.css'

const THEME_KEY = 'legal-world-theme'

function Home({ theme }) {
  return (
    <>
      <Hero theme={theme} />
      <MobileApp theme={theme} />
      <Problems />
      <Lex theme={theme} />
      <Modules theme={theme} />
      <Features />
      <Tour theme={theme} />
      {/* Hidden: it repeats the prices shown in the Pricing section. To bring it back, also import Practise from './components/Outro'. */}
      {/* <Practise /> */}
      <Security theme={theme} />
      <Pricing />
      <About />
      <Faq />
      <Contact />
      <FinalCta />
    </>
  )
}

const pages = {
  home: Home, product: Product, solutions: Solutions, pricing: PricingPage,
  about: Extra.About, faq: Extra.Faq, contact: Extra.ContactUs, blog: Extra.Blog, article: Extra.Article,
  guides: Extra.Guides, guide: Extra.Guide, legal: Extra.Legal, getStarted: Extra.GetStarted, notFound: Extra.NotFound,
}

export default function Site({ page, ...data }) {
  // The website opens in light; only a theme the visitor picks is saved.
  const [theme, setTheme] = useState(() => (window.localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'))
  const chooseTheme = (next) => {
    window.localStorage.setItem(THEME_KEY, next)
    setTheme(next)
  }
  const path = useSiteNavigation()
  const Page = pages[page]

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  // Leaving the website gives the app its own theme back.
  useEffect(() => applyTheme, [])

  return (
    <div className="ws-site" id="top">
      <a className="ws-skip" href="#content">Skip to content</a>
      <Header theme={theme} setTheme={chooseTheme} path={path} />
      <main id="content" tabIndex={-1}>
        <Page theme={theme} {...data} slug={data.slug || path.split('/').pop()} />
      </main>
      <Footer />
      <WhatsAppFab path={path} />
    </div>
  )
}
