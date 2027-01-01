import { Check, Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'
import { applyTheme, setTheme } from '../utils/theme'
import phoneDark from '../website/assets/pages/phone-dashboard-dark.webp'
import phoneLight from '../website/assets/pages/phone-dashboard-light.webp'
import '../styles/auth-figma.css'

const points = [
  'Every hearing and cause list in one calendar',
  'Ask Lex AI for research and first drafts',
  'Your files secure in My Briefcase',
]

// Sign-in screens are light until the visitor picks a theme.
function startingTheme() {
  const saved = window.localStorage.getItem('legal-world-theme')
  if (saved === 'system') return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
  return saved === 'dark' ? 'dark' : 'light'
}

/** Layout shared by the sign-in, sign-up and code screens: form on the left, product preview on the right. */
function AuthShell({ children, label, overlay }) {
  const [theme, setShown] = useState(startingTheme)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  // Leaving these screens gives the app its own theme back.
  useEffect(() => applyTheme, [])

  const choose = (next) => {
    setTheme(next)
    setShown(next)
  }

  return (
    <section className="lwa" aria-label={label}>
      <div className="lwa-pane">
        <div className="lwa-column">
          <div className="lwa-theme" role="group" aria-label="Theme">
            {[['light', Sun], ['dark', Moon]].map(([id, Icon]) => (
              <button aria-label={`${id} theme`} aria-pressed={theme === id} key={id} onClick={() => choose(id)} type="button"><Icon size={16} /></button>
            ))}
          </div>
          {children}
        </div>
      </div>
      <aside className="lwa-preview" aria-label="Product preview">
        <img src={theme === 'dark' ? phoneDark : phoneLight} alt="Legal World dashboard on a phone" />
        <ul>
          {points.map((point) => <li key={point}><Check size={16} />{point}</li>)}
        </ul>
      </aside>
      {overlay}
    </section>
  )
}

export default AuthShell
