import { useId, useState } from 'react'
import { links } from '../content'
import { usePlans } from '../useLive'
import { MoreButton } from './ui'

const TEAM_MIN = 5
const TEAM_MONTHLY = 2500
const TEAM_YEARLY = 25000

const features = [
  ['Ask Lex AI', <path d="M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z" />],
  ['Voice Chat', <><rect x="9" y="2" width="6" height="13" rx="3" /><path d="M5 10v2a7 7 0 0014 0v-2M12 19v3M8 22h8" /></>],
  ['Legal Research & Drafting', <path d="M4 3h12v18H4zM8 7h4M8 11h4M17 15l4-4 2 2-4 4-3 1z" />],
  ['Legal Library', <path d="M3 4h5v16H3zM10 4h5v16h-5zM17 5l4-1 3 15-4 1z" />],
  ['Case & Client Management', <><rect x="3" y="7" width="18" height="14" rx="2" /><path d="M8 7V4h8v3M3 13h18" /></>],
  ['My Briefcase - Document Storage', <path d="M3 6h7l2 3h9v11H3zM3 9h18" />],
  ['Hearings & Calendar', <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4M17 3v4M3 10h18M8 15h2M14 15h2" /></>],
  ['Tasks & Reminders', <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="m8 12 3 3 5-6" /></>],
  ['Billing & Invoicing', <path d="M5 3h14v18l-3-2-4 2-4-2-3 2zM8 8h8M8 12h8M8 16h4" />],
]
const storageIcon = <><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v7c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12v7c0 1.7 3.6 3 8 3s8-1.3 8-3v-7" /></>

const amount = (n) => n.toLocaleString('en-US')
const pkr = (n) => `PKR ${amount(n)}`
const toNumber = (price) => Number(String(price).replace(/[^\d]/g, ''))

function savingNote(monthly, yearly, isYearly) {
  const saved = monthly * 12 - yearly
  if (isYearly) return saved > 0 ? `Save ${pkr(saved)} vs monthly billing` : 'Billed annually'
  return saved > 0 ? `${pkr(yearly)}/year · Save ${pkr(saved)}` : `${pkr(yearly)}/year`
}

function Feature({ icon, children, strong }) {
  return (
    <li>
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{icon}</svg>
      <span className={strong ? 'ws-pc-storage' : ''}>{children}</span>
    </li>
  )
}

function Card({ type, name, tag, text, price, yearly, note, storage, details, cta, href, filled, small }) {
  const listId = useId()
  const [open, setOpen] = useState(false)
  return (
    <article className={`ws-pc ${tag ? 'ws-pc-pro' : ''} ${details ? 'ws-pc-team' : ''}`}>
      <p className="ws-pc-type">{type}</p>
      <div className="ws-pc-title">
        <h3>{name}</h3>
        {tag && <span>{tag}</span>}
      </div>
      <p className="ws-pc-text">{text}</p>
      <p className="ws-pc-price" aria-live="polite">
        PKR <strong>{price}</strong> <span>/ {yearly ? 'year' : 'month'}</span>
      </p>
      <p className="ws-pc-note">{note}</p>
      <div className="ws-pc-section ws-pc-core">
        <h4>Core features</h4>
        <ul id={listId} className={open ? 'ws-open' : ''}>
          {features.map(([label, icon]) => <Feature key={label} icon={icon}>{label}</Feature>)}
          <Feature icon={storageIcon} strong>{storage}</Feature>
        </ul>
        <MoreButton
          open={open}
          setOpen={setOpen}
          controls={listId}
          more={<>Show all {features.length + 1} features<span className="ws-sr"> of {name}</span></>}
          less={<>Show fewer features<span className="ws-sr"> of {name}</span></>}
        />
      </div>
      {details}
      <div className="ws-pc-action">
        <a className={filled ? 'ws-pc-filled' : ''} href={href}>{cta}</a>
        <p>{small}</p>
      </div>
    </article>
  )
}

function TeamCard({ yearly }) {
  const id = useId()
  const [text, setText] = useState(String(TEAM_MIN))
  const [seats, setSeats] = useState(TEAM_MIN)
  const valid = /^\d+$/.test(text) && Number(text) >= TEAM_MIN
  const total = seats * (yearly ? TEAM_YEARLY : TEAM_MONTHLY)

  const type = (value) => {
    setText(value)
    if (/^\d+$/.test(value) && Number(value) >= TEAM_MIN) setSeats(Number(value))
  }
  const step = (delta) => type(String(Math.max(TEAM_MIN, seats + delta)))
  const onKeyDown = (event) => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
    event.preventDefault()
    step(event.key === 'ArrowUp' ? 1 : -1)
  }

  return (
    <Card
      type="Law firm"
      name="Team"
      text="One powerful workspace for your entire legal team."
      price={valid ? amount(total) : '—'}
      yearly={yearly}
      note={valid ? savingNote(seats * TEAM_MONTHLY, seats * TEAM_YEARLY, yearly) : `Enter at least ${TEAM_MIN} users`}
      storage="25 GB Storage per User"
      cta="Book Demo"
      href="/website/contact"
      filled
      small="Tailored to your firm"
      details={(
        <div className="ws-pc-section ws-pc-details">
          <h4>Plan details</h4>
          <div className="ws-pc-users">
            <label htmlFor={id}>Users</label>
            <div>
              <div className="ws-pc-stepper">
                <button type="button" aria-label="Remove one user" disabled={seats <= TEAM_MIN} onClick={() => step(-1)}>−</button>
                <input id={id} type="text" inputMode="numeric" autoComplete="off" maxLength={6} value={text} aria-invalid={!valid} aria-describedby={`${id}-hint`} onChange={(event) => type(event.target.value.trim())} onKeyDown={onKeyDown} />
                <button type="button" aria-label="Add one user" onClick={() => step(1)}>+</button>
              </div>
              <p id={`${id}-hint`} className={valid ? '' : 'ws-pc-error'} aria-live="polite">
                {valid ? `Min. ${TEAM_MIN} · No upper limit` : `Enter a whole number of at least ${TEAM_MIN}.`}
              </p>
            </div>
          </div>
          <dl>
            <div><dt>Price per user / {yearly ? 'year' : 'month'}</dt><dd>{pkr(yearly ? TEAM_YEARLY : TEAM_MONTHLY)}</dd></div>
            <div><dt>{yearly ? 'Annual total' : 'Monthly total'}</dt><dd>{valid ? pkr(total) : '—'}</dd></div>
          </dl>
        </div>
      )}
    />
  )
}

export function PlanCards({ yearly }) {
  const plans = usePlans()
  const individual = (name) => {
    const plan = plans.find((p) => p.name === name)
    const monthly = toNumber(plan.monthly)
    const annual = toNumber(plan.yearly)
    return { name, yearly, price: amount(yearly ? annual : monthly), note: savingNote(monthly, annual, yearly) }
  }
  const trial = { type: 'Individual lawyer', cta: 'Start Free Trial', href: links.signUp, small: '7-day free trial · No card required' }
  return (
    <div className="ws-pcs">
      <Card {...trial} {...individual('Basic')} text="Essential tools for everyday legal practice." storage="5 GB Storage" />
      <Card {...trial} {...individual('Pro')} tag="Recommended" text="For lawyers who need greater AI capacity and storage." storage="25 GB Storage" filled />
      <TeamCard yearly={yearly} />
    </div>
  )
}
