import { useEffect, useReducer, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bell, Bot, ChevronDown, CreditCard, LogOut, Menu, MessageSquareText, Moon, Palette, Settings, ShieldCheck, SlidersHorizontal, Sun, Lock } from 'lucide-react'
import GlobalSearch from './GlobalSearch'
import { resolveFileUrl } from '../@utils/constants'
import { NEW_CHAT_EVENT } from '../@utils/lexAiEvents'
import { formatDate } from '../utils/datePreferences'
import { clearAccountSession, getCurrentWorkspace, getSubscriptionDetails } from '../data/workspaceAccess'
import { fetchNotifications, markAllNotificationsRead, markNotificationRead } from '../services/notificationService'

const formatNotificationTime = (value) => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000))
  if (seconds < 60) return 'Just now'
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`
  return formatDate(date)
}

const getStoredTheme = () => {
  if (typeof window === 'undefined') return 'dark'

  return window.localStorage.getItem('legal-world-theme') === 'light' ? 'light' : 'dark'
}

function TopBar({ onMenuClick }) {
  const navigate = useNavigate()
  const [openMenu, setOpenMenu] = useState(null)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [notificationsLoading, setNotificationsLoading] = useState(true)
  const [theme, setTheme] = useState(getStoredTheme)
  const [themePanelOpen, setThemePanelOpen] = useState(false)
  const [, refreshWorkspace] = useReducer((version) => version + 1, 0)
  const actionsRef = useRef(null)
  const currentWorkspace = getCurrentWorkspace()
  const subscriptionDetails = getSubscriptionDetails(currentWorkspace)
  const profilePlanLabel = subscriptionDetails.userType && subscriptionDetails.packageName
    ? `${subscriptionDetails.userType} - ${subscriptionDetails.packageName}`
    : subscriptionDetails.currentPlan || currentWorkspace.plan
  const profileImage = resolveFileUrl(currentWorkspace.profileImage)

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

    document.addEventListener('pointerdown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)

    return () => {
      document.removeEventListener('pointerdown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [])

  useEffect(() => {
    let active = true
    const loadNotifications = async () => {
      try {
        const data = await fetchNotifications()
        if (!active) return
        setNotifications(data.results || [])
        setUnreadCount(data.unread_count || 0)
      } catch {
        // Keep the top bar usable when the notification endpoint is unavailable.
      } finally {
        if (active) setNotificationsLoading(false)
      }
    }
    const refreshOnFocus = () => { if (document.visibilityState === 'visible') void loadNotifications() }
    void loadNotifications()
    const intervalId = window.setInterval(loadNotifications, 60_000)
    window.addEventListener('focus', refreshOnFocus)
    // Pages that just created a notification (e.g. a test reminder) ask for a refresh.
    window.addEventListener('notifications:refresh', loadNotifications)
    document.addEventListener('visibilitychange', refreshOnFocus)
    return () => {
      active = false
      window.clearInterval(intervalId)
      window.removeEventListener('focus', refreshOnFocus)
      window.removeEventListener('notifications:refresh', loadNotifications)
      document.removeEventListener('visibilitychange', refreshOnFocus)
    }
  }, [])

  const openNotification = (notification) => {
    setOpenMenu(null)
    if (!notification.is_read) {
      setNotifications((current) => current.map((item) => item.id === notification.id ? { ...item, is_read: true } : item))
      setUnreadCount((current) => Math.max(0, current - 1))
      void markNotificationRead(notification.id)
    }
    navigate(notification.target_url || '/')
  }

  const markAllRead = () => {
    setNotifications((current) => current.map((item) => ({ ...item, is_read: true })))
    setUnreadCount(0)
    void markAllNotificationsRead()
  }

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    window.localStorage.setItem('legal-world-theme', theme)
  }, [theme])

  useEffect(() => {
    const handleWorkspaceChange = () => refreshWorkspace()
    const handleStorageChange = (event) => {
      if (['legal-world-subscription', 'user_data'].includes(event.key)) handleWorkspaceChange()
    }

    window.addEventListener('legal-world-subscription-change', handleWorkspaceChange)
    window.addEventListener('legal-world-profile-change', handleWorkspaceChange)
    window.addEventListener('storage', handleStorageChange)
    return () => {
      window.removeEventListener('legal-world-subscription-change', handleWorkspaceChange)
      window.removeEventListener('legal-world-profile-change', handleWorkspaceChange)
      window.removeEventListener('storage', handleStorageChange)
    }
  }, [])

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button aria-label="Open navigation menu" className="icon-button menu-button" onClick={onMenuClick} type="button">
          <Menu size={20} />
        </button>
        <GlobalSearch />
      </div>

      <div className="topbar-actions" ref={actionsRef}>
        {/* Navigating to the page you are already on re-renders nothing, so
            as a plain link this button did nothing whenever Ask Lex AI was
            already open. It now announces the request and the page starts a
            blank chat wherever it is reached from. */}
        <button
          aria-label="Ask Lex AI"
          className="topbar-ai-button"
          onClick={() => {
            navigate('/ask-lex-ai')
            window.dispatchEvent(new CustomEvent(NEW_CHAT_EVENT))
          }}
          type="button"
        >
          <Bot size={17} /><span className="topbar-ai-label">Ask Lex AI</span>
        </button>
        <div className="notification-menu">
          <button
            aria-expanded={openMenu === 'notifications'}
            aria-label={openMenu === 'notifications' ? 'Close notifications' : 'Open notifications'}
            className="icon-button"
            onClick={() => setOpenMenu((current) => current === 'notifications' ? null : 'notifications')}
            type="button"
          >
            <Bell size={18} />
          </button>
          {unreadCount > 0 && <span className="notification-dot" title={`${unreadCount} unread notifications`} />}
          <div className={`topbar-popover notification-popover ${openMenu === 'notifications' ? 'is-open' : ''}`}>
            <div className="topbar-popover-header">
              <strong>{unreadCount ? `${unreadCount} unread` : 'Notifications'}</strong>
              {unreadCount > 0 && <button className="notification-mark-all" onClick={markAllRead} type="button">Mark all read</button>}
            </div>
            {notificationsLoading && <p className="notification-empty">Loading notifications...</p>}
            {!notificationsLoading && notifications.length === 0 && <p className="notification-empty">You have no notifications.</p>}
            {notifications.map((notification) => (
              <button className={`topbar-result notification-result ${notification.is_read ? '' : 'is-unread'}`} key={notification.id} onClick={() => openNotification(notification)} type="button">
                <Bell size={16} />
                <div>
                  <p>{notification.title}</p>
                  <small>{notification.message}</small>
                  <time>{formatNotificationTime(notification.created_at)}</time>
                </div>
              </button>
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
            <div className="user-chip">{profileImage ? <img alt="" src={profileImage} /> : currentWorkspace.initials}</div>
            <div>
              <strong>{currentWorkspace.userName}</strong>
              <span>{profilePlanLabel}</span>
            </div>
            <ChevronDown size={15} />
          </button>
          <div className={`topbar-popover profile-popover ${openMenu === 'profile' ? 'is-open' : ''}`}>
            <div className="profile-popover-head">
              <div className="user-chip">{profileImage ? <img alt="" src={profileImage} /> : currentWorkspace.initials}</div>
              <div>
                <strong>{currentWorkspace.userName}</strong>
                <span>{currentWorkspace.workspaceName}</span>
                <small>{profilePlanLabel}</small>
              </div>
            </div>
            <Link onClick={() => setOpenMenu(null)} to="/settings"><Settings size={16} />Profile Settings</Link>
            <Link onClick={() => setOpenMenu(null)} to="/settings?tab=security"><ShieldCheck size={16} />Security Settings</Link>
            <Link onClick={() => setOpenMenu(null)} to="/settings?tab=preferences"><SlidersHorizontal size={16} />Preferences</Link>
            <Link onClick={() => setOpenMenu(null)} to="/settings?tab=privacy"><Lock size={16} />Privacy & account</Link>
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
            <Link onClick={() => setOpenMenu(null)} to="/settings?tab=usage"><CreditCard size={16} />Plan and Usage</Link>
            <Link onClick={() => setOpenMenu(null)} to="/feedback"><MessageSquareText size={16} />Feedback</Link>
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
