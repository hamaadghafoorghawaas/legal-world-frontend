import { useId, useState } from 'react'
import emblem from '../assets/home/emblem.webp'

const images = import.meta.glob('../assets/{home,pages}/*.webp', { eager: true, import: 'default' })
const find = (name) => images[`../assets/home/${name}.webp`] || images[`../assets/pages/${name}.webp`]

// Intrinsic sizes reserve space before an image loads, so links to a section land in the right place.
const sizes = { tour: [1200, 792], lex: [720, 500], security: [588, 404], 'screen-usage': [1600, 434], phone: [416, 721] }
const sizeOf = (name) => Object.entries(sizes).find(([prefix]) => name.startsWith(prefix))?.[1] || [640, 440]

export function Icon({ name, size = 20 }) {
  return (
    <span className="ws-icon" style={{ fontSize: size }} aria-hidden="true">
      {name}
    </span>
  )
}

// Product screenshot exported from Figma. Uses the light image when there is no dark export.
export function Screen({ name, theme, alt, className = '' }) {
  const [width, height] = sizeOf(name)
  return <img width={width} height={height} className={`ws-screen ${className}`} src={find(`${name}-${theme}`) || find(`${name}-light`)} alt={alt} loading="lazy" />
}

export function HeroScreen({ theme }) {
  return (
    <picture>
      <source media="(max-width: 760px)" width={652} height={1129} srcSet={find(`hero-mobile-${theme}`)} />
      <img className="ws-hero-screen" width={2400} height={1512} src={find(`hero-${theme}`)} alt="Legal World dashboard on desktop and mobile" />
    </picture>
  )
}

// The product tour shows the desktop screen, or the app's phone screen on phones.
export function TourScreen({ name, theme, alt }) {
  return (
    <div className="ws-tour-frame">
      <picture>
        <source media="(max-width: 760px)" width={780} height={1436} srcSet={find(`tour-mobile-${name}-${theme}`)} />
        <Screen className="ws-tour-screen" name={`tour-${name}`} theme={theme} alt={alt} />
      </picture>
    </div>
  )
}

export function Button({ href, variant = 'filled', size = 'm', icon, children, ...rest }) {
  const external = href?.startsWith('http')
  const Tag = href ? 'a' : 'button'
  return (
    <Tag
      className={`ws-btn ws-btn-${variant} ws-btn-${size}`}
      {...(href ? { href, ...(external && { target: '_blank', rel: 'noreferrer' }) } : { type: 'button' })}
      {...rest}
    >
      {children}
      {icon && <Icon name={icon} />}
    </Tag>
  )
}

export function TextLink({ href, children }) {
  const external = href.startsWith('http')
  return (
    <a className="ws-text-link" href={href} {...(external && { target: '_blank', rel: 'noreferrer' })}>
      {children}
      <Icon name="chevron_right" />
    </a>
  )
}

export function Logo({ size = 36 }) {
  return (
    <a className="ws-logo" href="/" style={{ '--logo': `${size}px` }}>
      <span className="ws-logo-mark" style={{ maskImage: `url(${emblem})`, WebkitMaskImage: `url(${emblem})` }} />
      <span>
        <span className="ws-logo-name">LEGAL WORLD</span>
        <span className="ws-logo-tag">AI Powered Legal Operating System</span>
      </span>
    </a>
  )
}

export function Chips({ items, value, onChange, label }) {
  return (
    <div className="ws-chips" role="tablist" aria-label={label}>
      {items.map(([id, text]) => (
        <button key={id} type="button" role="tab" aria-selected={value === id} className="ws-chip" onClick={() => onChange(id)}>
          {value === id && <Icon name="check" />}
          {text}
        </button>
      ))}
    </div>
  )
}

// Phones only (hidden by CSS on wider screens): opens the part of a section that is folded away to keep the page short.
export function MoreButton({ open, setOpen, controls, more, less }) {
  return (
    <button className="ws-more" type="button" aria-expanded={open} aria-controls={controls} onClick={() => setOpen(!open)}>
      {open ? less : more}
      <Icon name={open ? 'expand_less' : 'expand_more'} />
    </button>
  )
}

// Phones show a short version of the content with a "see all" button; wider screens always show everything.
export function Fold({ className = '', more, less = 'Show less', children }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  return (
    <>
      <div id={id} className={`${className} ws-fold ${open ? 'ws-open' : ''}`}>{children}</div>
      <MoreButton open={open} setOpen={setOpen} controls={id} more={more} less={less} />
    </>
  )
}

export function Accordion({ items }) {
  const [open, setOpen] = useState(0)
  return (
    <div>
      {items.map(([q, a], i) => (
        <div className="ws-accordion" key={q}>
          <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}>
            {q}
            <Icon name={open === i ? 'expand_less' : 'expand_more'} size={24} />
          </button>
          {open === i && <p>{a}</p>}
        </div>
      ))}
    </div>
  )
}

export function Heading({ title, children }) {
  return (
    <header className="ws-heading">
      <h2>{title}</h2>
      {children && <p className="ws-lead">{children}</p>}
    </header>
  )
}
