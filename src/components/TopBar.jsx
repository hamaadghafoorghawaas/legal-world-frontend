import { useEffect, useReducer, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bell,
  Bot,
  CalendarClock,
  ChevronDown,
  CreditCard,
  FileText,
  KeyRound,
  LogOut,
  Menu,
  Moon,
  Palette,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  UserRound,
} from 'lucide-react'
import { baseUrl, isLoggedIn } from '../@utils/constants'
import { clearAccountSession, getCurrentWorkspace, getSubscriptionDetails } from '../data/workspaceAccess'

const searchResults = [
  // ['Case', 'Khan v Federation', 'Next hearing today at Sindh High Court'],
  // ['Client', 'Apex Textiles', '5 open matters, PKR 1.25M outstanding'],
  // ['Document', 'Writ petition draft.pdf', 'AI summary ready'],
]

const notifications = [
  // ['Hearing in 2 hours', 'Khan v Federation'],
  // ['Invoice overdue', 'Ahmed Khan - PKR 420,000'],
  // ['Client uploaded document', 'Rahman Estate affidavit'],
]

const getStoredTheme = () => {
  if (typeof window === 'undefined') return 'dark'

  return window.localStorage.getItem('legal-world-theme') === 'light' ? 'light' : 'dark'
}

function TopBar({ onMenuClick }) {
  const [openMenu, setOpenMenu] = useState(null)
  const [theme, setTheme] = useState(getStoredTheme)
  const [themePanelOpen, setThemePanelOpen] = useState(false)
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false)
  const [twoFactorSaving, setTwoFactorSaving] = useState(false)
  const [twoFactorError, setTwoFactorError] = useState('')
  const [, refreshSubscription] = useReducer((version) => version + 1, 0)
  const actionsRef = useRef(null)
  const currentWorkspace = getCurrentWorkspace()
  const subscriptionDetails = getSubscriptionDetails(currentWorkspace)
  const profilePlanLabel = subscriptionDetails.userType && subscriptionDetails.packageName
    ? `${subscriptionDetails.userType} - ${subscriptionDetails.packageName}`
    : subscriptionDetails.currentPlan || currentWorkspace.plan

  const accountSettingsRequest = async (options = {}) => {
    const token = isLoggedIn()
    const response = await fetch(`${baseUrl}/account/settings/`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    })
    const data = await response.json().catch(() => ({}))

    if (!response.ok) {
      const message = data.detail || data.message || data.error || Object.values(data).flat?.()[0]
      throw new Error(typeof message === 'string' ? message : 'Unable to update two-factor authentication.')
    }

    return data
  }

  useEffect(() => {
    function handleClickOutside(event) {
      if (!actionsRef.current?.contains(event.target)) {
        setOpenMenu(null)
      }
    }

    function handleEscape(event) {
      if (event.key === 'Escape') {
        setOpenMenu(null)
        setThemePanelOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    window.localStorage.setItem('legal-world-theme', theme)
  }, [theme])

  useEffect(() => {
    if (!isLoggedIn()) return

    accountSettingsRequest()
      .then((data) => {
        setTwoFactorEnabled(Boolean(data.mfa_enabled))
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    const handleSubscriptionChange = () => refreshSubscription()
    const handleStorageChange = (event) => {
      if (event.key === 'legal-world-subscription') handleSubscriptionChange()
    }

    window.addEventListener('legal-world-subscription-change', handleSubscriptionChange)
    window.addEventListener('storage', handleStorageChange)
    return () => {
      window.removeEventListener('legal-world-subscription-change', handleSubscriptionChange)
      window.removeEventListener('storage', handleStorageChange)
    }
  }, [])

  const updateTwoFactor = async (enabled) => {
    const previousValue = twoFactorEnabled
    setTwoFactorEnabled(enabled)
    setTwoFactorSaving(true)
    setTwoFactorError('')

    try {
      const data = await accountSettingsRequest({
        method: 'PATCH',
        body: JSON.stringify({ mfa_enabled: enabled }),
      })
      setTwoFactorEnabled(Boolean(data.mfa_enabled))
    } catch (error) {
      setTwoFactorEnabled(previousValue)
      setTwoFactorError(error.message || 'Unable to update two-factor authentication.')
    } finally {
      setTwoFactorSaving(false)
    }
  }

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button aria-label="Open navigation menu" className="icon-button menu-button" onClick={onMenuClick} type="button">
          <Menu size={20} />
        </button>
        <label className="search-box">
          <Search size={17} />
          <input placeholder="Search cases, clients, documents..." />
          <kbd>Ctrl + K</kbd>
          <div className="topbar-popover search-popover">
            <strong>Universal search</strong>
            {searchResults.map(([type, title, detail]) => (
              <div className="topbar-result" key={title}>
                {type === 'Case' && <CalendarClock size={16} />}
                {type === 'Client' && <UserRound size={16} />}
                {type === 'Document' && <FileText size={16} />}
                <div>
                  <span>{type}</span>
                  <p>{title}</p>
                  <small>{detail}</small>
                </div>
              </div>
            ))}
          </div>
        </label>
      </div>

      <div className="topbar-actions" ref={actionsRef}>
        <Link className="topbar-ai-button" to="/ask-lex-ai"><Bot size={17} />Ask Lex AI</Link>
        <div className="notification-menu">
          <button
            aria-expanded={openMenu === 'notifications'}
            aria-label="Open notifications"
            className="icon-button"
            onClick={() => setOpenMenu(openMenu === 'notifications' ? null : 'notifications')}
            type="button"
          >
            <Bell size={18} />
          </button>
          <span className="notification-dot" />
          <div className={`topbar-popover notification-popover ${openMenu === 'notifications' ? 'is-open' : ''}`}>
            <div className="topbar-popover-header">
              <strong>Needs attention</strong>
              <Link onClick={() => setOpenMenu(null)} to="/calendar">View all</Link>
            </div>
            {notifications.map(([title, detail]) => (
              <Link className="topbar-result" key={title} onClick={() => setOpenMenu(null)} to="/calendar">
                <Bell size={16} />
                <div>
                  <p>{title}</p>
                  <small>{detail}</small>
                </div>
              </Link>
            ))}
          </div>
        </div>
        <div className="profile-menu">
          <button
            aria-expanded={openMenu === 'profile'}
            className="topbar-profile"
            onClick={() => setOpenMenu(openMenu === 'profile' ? null : 'profile')}
            type="button"
          >
            <div className="user-chip">{currentWorkspace.initials}</div>
            <div>
              <strong>{currentWorkspace.userName}</strong>
              <span>{profilePlanLabel}</span>
            </div>
            <ChevronDown size={15} />
          </button>
          <div className={`topbar-popover profile-popover ${openMenu === 'profile' ? 'is-open' : ''}`}>
            <div className="profile-popover-head">
              <div className="user-chip">{currentWorkspace.initials}</div>
              <div>
                <strong>{currentWorkspace.userName}</strong>
                <span>{currentWorkspace.workspaceName}</span>
                <small>{profilePlanLabel}</small>
              </div>
            </div>
            <Link onClick={() => setOpenMenu(null)} to="/settings"><Settings size={16} />Profile Settings</Link>
            <Link onClick={() => setOpenMenu(null)} to="/settings"><ShieldCheck size={16} />Security Settings</Link>
            <button
              className="profile-menu-action"
              onClick={() => {
                setOpenMenu(null)
                setThemePanelOpen(true)
              }}
              type="button"
            >
              <Palette size={16} />Theme Settings
            </button>
            <label className="profile-two-factor-toggle">
              <span><KeyRound size={16} />Two-factor authentication</span>
              <input
                aria-label="Two-factor authentication"
                checked={twoFactorEnabled}
                disabled={twoFactorSaving}
                onChange={(event) => updateTwoFactor(event.target.checked)}
                type="checkbox"
              />
              <span className="profile-toggle-track" aria-hidden="true" />
            </label>
            {twoFactorError && <small className="profile-menu-error">{twoFactorError}</small>}
            <Link onClick={() => setOpenMenu(null)} to="/settings"><CreditCard size={16} />Plan and Usage</Link>
            <Link onClick={() => setOpenMenu(null)} to="/feedback"><Bell size={16} />Feedback</Link>
            <Link className="profile-logout" onClick={() => { clearAccountSession(); setOpenMenu(null) }} to="/login"><LogOut size={16} />Sign Out</Link>
          </div>
        </div>
      </div>

      {themePanelOpen && (
        <div className="action-modal-backdrop theme-modal-backdrop" onClick={(event) => event.target === event.currentTarget && setThemePanelOpen(false)} role="presentation">
          <section className="action-modal theme-settings-modal" aria-label="Theme Settings" aria-modal="true" role="dialog">
            <div className="action-modal-heading">
              <span className="action-modal-icon"><Palette size={21} /></span>
              <div>
                <strong>Appearance</strong>
              </div>
            </div>
            <div className="theme-option-list" role="radiogroup" aria-label="Appearance">
              <label className={`theme-option ${theme === 'dark' ? 'is-selected' : ''}`}>
                <input checked={theme === 'dark'} name="legal-world-theme" onChange={() => setTheme('dark')} type="radio" />
                <span><Moon size={18} />Dark Theme</span>
              </label>
              <label className={`theme-option ${theme === 'light' ? 'is-selected' : ''}`}>
                <input checked={theme === 'light'} name="legal-world-theme" onChange={() => setTheme('light')} type="radio" />
                <span><Sun size={18} />Light Theme</span>
              </label>
            </div>
            <div className="action-modal-actions">
              <button className="secondary-button" onClick={() => setThemePanelOpen(false)} type="button">Close</button>
            </div>
          </section>
        </div>
      )}
    </header>
  )
}

export default TopBar
