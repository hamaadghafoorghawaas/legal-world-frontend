import { useEffect, useState } from 'react'
import { links, menus } from '../content'
import { Button, Icon, Logo, TextLink } from './ui'

function ThemeToggle({ theme, setTheme }) {
  return (
    <div className="ws-theme-toggle">
      {[['light', 'light_mode'], ['dark', 'dark_mode']].map(([id, icon]) => (
        <button key={id} type="button" aria-label={`${id} theme`} aria-pressed={theme === id} onClick={() => setTheme(id)}>
          <Icon name={icon} />
        </button>
      ))}
    </div>
  )
}

function MenuItems({ name, onPick }) {
  return (
    <>
      {menus[name].map(([icon, title, text, href]) => (
        <a key={title} className="ws-menu-item" href={href} onClick={onPick} {...(href.startsWith('http') && { target: '_blank', rel: 'noreferrer' })}>
          <Icon name={icon} size={24} />
          <span>
            <strong>{title}</strong>
            <small>{text}</small>
          </span>
        </a>
      ))}
      {name === 'Product' && (
        <div className="ws-menu-foot" onClick={onPick}>
          <TextLink href="/product">See all features</TextLink>
        </div>
      )}
    </>
  )
}

export default function Header({ theme, setTheme, path }) {
  const [open, setOpen] = useState(null)
  const [mobile, setMobile] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 0)
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(null)
        setMobile(false)
      }
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  const close = () => {
    setOpen(null)
    setMobile(false)
  }

  const navMenu = (name) => (
    <div className="ws-nav-item" onMouseEnter={() => setOpen(name)} onMouseLeave={() => setOpen(null)}>
      <button type="button" className={`ws-nav-link ${path === '/' + name.toLowerCase() ? 'ws-active' : ''}`} aria-expanded={open === name} onClick={() => setOpen(open === name ? null : name)}>
        {name}
        <Icon name="expand_more" />
      </button>
      {open === name && (
        <div className="ws-dropdown">
          <div className="ws-dropdown-card">
            <MenuItems name={name} onPick={close} />
          </div>
        </div>
      )}
    </div>
  )

  return (
    <header className={`ws-topbar ${scrolled ? 'ws-scrolled' : ''}`}>
      <div className="ws-container ws-topbar-row">
        <Logo />
        <nav className="ws-nav">
          {navMenu('Product')}
          {navMenu('Solutions')}
          <a className={`ws-nav-link ${path === '/pricing' ? 'ws-active' : ''}`} href="/pricing">Pricing</a>
          {navMenu('Resources')}
          <a className={`ws-nav-link ${path === '/website/about' ? 'ws-active' : ''}`} href="/website/about">About</a>
        </nav>
        <div className="ws-topbar-actions">
          <ThemeToggle theme={theme} setTheme={setTheme} />
          <Button href={links.signIn} variant="text">Sign In</Button>
          <Button href={links.signUp}>Start Free Trial</Button>
        </div>
        <button type="button" className="ws-burger" aria-label="Open menu" aria-expanded={mobile} onClick={() => setMobile(!mobile)}>
          <Icon name={mobile ? 'close' : 'menu'} size={24} />
        </button>
      </div>
      {mobile && (
        <div className="ws-mobile-menu">
          {Object.keys(menus).map((name) => (
            <details key={name}>
              <summary>
                {name}
                <Icon name="expand_more" />
              </summary>
              <MenuItems name={name} onPick={close} />
            </details>
          ))}
          <a className="ws-mobile-link" href="/pricing" onClick={close}>Pricing</a>
          <a className="ws-mobile-link" href="/website/about" onClick={close}>About</a>
          <ThemeToggle theme={theme} setTheme={setTheme} />
          <Button href={links.signIn} variant="outlined">Sign In</Button>
          <Button href={links.signUp}>Start Free Trial</Button>
        </div>
      )}
    </header>
  )
}
