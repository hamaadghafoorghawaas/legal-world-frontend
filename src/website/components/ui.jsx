import { useState } from 'react'
import emblem from '../assets/home/emblem.png'

const images = import.meta.glob('../assets/{home,pages}/*.png', { eager: true, import: 'default' })
const find = (name) => images[`../assets/home/${name}.png`] || images[`../assets/pages/${name}.png`]

// Intrinsic sizes reserve space before an image loads, so links to a section land in the right place.
const sizes = { tour: [1200, 792], lex: [720, 500], security: [588, 404], 'screen-usage': [1600, 434], phone: [416, 721] }
const sizeOf = (name) => Object.entries(sizes).find(([prefix]) => name.startsWith(prefix))?.[1] || [640, 440]

export function Icon({ name, size = 20 }) {
  return (
    <span className="lw-icon" style={{ fontSize: size }} aria-hidden="true">
      {name}
    </span>
  )
}

// Product screenshot exported from Figma. Uses the light image when there is no dark export.
export function Screen({ name, theme, alt, className = '' }) {
  const [width, height] = sizeOf(name)
  return <img width={width} height={height} className={`lw-screen ${className}`} src={find(`${name}-${theme}`) || find(`${name}-light`)} alt={alt} loading="lazy" />
}

export function HeroScreen({ theme }) {
  return (
    <picture>
      <source media="(max-width: 760px)" srcSet={find(`hero-mobile-${theme}`)} />
      <img className="lw-hero-screen" src={find(`hero-${theme}`)} alt="Legal World dashboard on desktop and mobile" />
    </picture>
  )
}

export function Button({ href, variant = 'filled', size = 'm', icon, children, ...rest }) {
  const external = href?.startsWith('http')
  const Tag = href ? 'a' : 'button'
  return (
    <Tag
      className={`lw-btn lw-btn-${variant} lw-btn-${size}`}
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
    <a className="lw-text-link" href={href} {...(external && { target: '_blank', rel: 'noreferrer' })}>
      {children}
      <Icon name="chevron_right" />
    </a>
  )
}

export function Logo({ size = 36 }) {
  return (
    <a className="lw-logo" href="/" style={{ '--logo': `${size}px` }}>
      <span className="lw-logo-mark" style={{ maskImage: `url(${emblem})`, WebkitMaskImage: `url(${emblem})` }} />
      <span>
        <span className="lw-logo-name">LEGAL WORLD</span>
        <span className="lw-logo-tag">AI Powered Legal Operating System</span>
      </span>
    </a>
  )
}

export function Chips({ items, value, onChange, label }) {
  return (
    <div className="lw-chips" role="tablist" aria-label={label}>
      {items.map(([id, text]) => (
        <button key={id} type="button" role="tab" aria-selected={value === id} className="lw-chip" onClick={() => onChange(id)}>
          {value === id && <Icon name="check" />}
          {text}
        </button>
      ))}
    </div>
  )
}

export function Accordion({ items }) {
  const [open, setOpen] = useState(0)
  return (
    <div>
      {items.map(([q, a], i) => (
        <div className="lw-accordion" key={q}>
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
    <header className="lw-heading">
      <h2>{title}</h2>
      {children && <p className="lw-lead">{children}</p>}
    </header>
  )
}
