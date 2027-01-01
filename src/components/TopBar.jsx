import { useEffect, useReducer, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Bell, Bug, CreditCard, LogOut, MessageSquareText, Palette, Settings, ShieldCheck, SlidersHorizontal, Lock } from 'lucide-react'
import GlobalSearch from './GlobalSearch'
import Sym from './Sym'
import { getCreateActions } from '../data/createActions'
import { resolveFileUrl } from '../@utils/constants'
import { NEW_CHAT_EVENT } from '../@utils/lexAiEvents'
import { REPORT_EVENT } from '../pages/feedback/feedbackData'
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

function TopBar({ activeLabel, onMenuClick, showMenuButton }) {
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  // Not on the feedback form, which is the same form, nor in the admin area.
  const canReport = !pathname.startsWith('/super-admin') && !(pathname === '/feedback' && new URLSearchParams(search).has('new'))
  const [openMenu, setOpenMenu] = useState(null)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [notificationsLoading, setNotificationsLoading] = useState(true)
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
        // Focus goes back to the button of the menu that closes.
        actionsRef.current?.querySelector('[aria-expanded="true"]')?.focus()
        setOpenMenu(null)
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
    <>
    <header className="lw-top">
      <div className="lw-top-title">
        {showMenuButton
          ? <button aria-label="Open navigation menu" className="lw-icon-btn" onClick={onMenuClick} type="button"><Sym name="menu" /></button>
          : <img alt="" className="lw-logo" src="/legal-world-logo.jpg" />}
        <span>{activeLabel}</span>
      </div>
      <GlobalSearch />

      <div className="lw-top-actions" ref={actionsRef}>
        {/* Navigating to the page you are already on re-renders nothing, so
            as a plain link this button did nothing whenever Ask Lex AI was
            already open. It now announces the request and the page starts a
            blank chat wherever it is reached from. */}
        <button
          aria-label="Ask Lex AI"
          className="lw-btn is-tonal lw-top-lex"
          onClick={() => {
            navigate('/ask-lex-ai')
            window.dispatchEvent(new CustomEvent(NEW_CHAT_EVENT))
          }}
          type="button"
        >
          <Sym name="auto_awesome" size={20} /><span>Ask Lex AI</span>
        </button>
        <div className="lw-menu lw-top-create">
          <button
            aria-expanded={openMenu === 'create'}
            aria-label="Create new"
            className="lw-icon-btn is-tonal"
            onClick={() => setOpenMenu((current) => current === 'create' ? null : 'create')}
            type="button"
          >
            <Sym name="add" />
          </button>
          {openMenu === 'create' && (
            <div className="lw-pop lw-pop-menu">
              {getCreateActions().map(({ label, to, icon }) => (
                <Link key={to} onClick={() => setOpenMenu(null)} to={to}><Sym name={icon} size={20} />{label}</Link>
              ))}
            </div>
          )}
        </div>
        <div className="lw-menu">
          <button
            aria-expanded={openMenu === 'notifications'}
            aria-label={openMenu === 'notifications' ? 'Close notifications' : 'Open notifications'}
            className="lw-icon-btn"
            onClick={() => setOpenMenu((current) => current === 'notifications' ? null : 'notifications')}
            type="button"
          >
            <Sym name="notifications" />
            {unreadCount > 0 && <span className="lw-count" title={`${unreadCount} unread notifications`}>{unreadCount > 99 ? '99+' : unreadCount}</span>}
          </button>
          {openMenu === 'notifications' && <div className="lw-pop lw-pop-notifications">
            <div className="lw-pop-head">
              <strong>{unreadCount ? `${unreadCount} unread` : 'Notifications'}</strong>
              {unreadCount > 0 && <button className="lw-link" onClick={markAllRead} type="button">Mark all read</button>}
            </div>
            {notificationsLoading && <p className="lw-pop-empty">Loading notifications...</p>}
            {!notificationsLoading && notifications.length === 0 && <p className="lw-pop-empty">You have no notifications.</p>}
            {notifications.map((notification) => (
              <button className={`lw-result ${notification.is_read ? '' : 'is-unread'}`} key={notification.id} onClick={() => openNotification(notification)} type="button">
                <Bell size={16} />
                <div>
                  <p>{notification.title}</p>
                  <small>{notification.message}</small>
                  <time>{formatNotificationTime(notification.created_at)}</time>
                </div>
              </button>
            ))}
          </div>}
        </div>
        <div className="lw-menu">
          <button
            aria-expanded={openMenu === 'profile'}
            aria-label="Open account menu"
            className="lw-avatar"
            onClick={() => setOpenMenu(openMenu === 'profile' ? null : 'profile')}
            type="button"
          >
            {profileImage ? <img alt="" src={profileImage} /> : currentWorkspace.initials}
          </button>
          {openMenu === 'profile' && <div className="lw-pop lw-pop-menu">
            <div className="lw-pop-user">
              <span className="lw-avatar">{profileImage ? <img alt="" src={profileImage} /> : currentWorkspace.initials}</span>
              <div>
                <b>{currentWorkspace.userName}</b>
                <span>{currentWorkspace.workspaceName}</span>
                <span>{profilePlanLabel}</span>
              </div>
            </div>
            <Link onClick={() => setOpenMenu(null)} to="/settings"><Settings size={16} />Profile Settings</Link>
            <Link onClick={() => setOpenMenu(null)} to="/settings?tab=security"><ShieldCheck size={16} />Security Settings</Link>
            <Link onClick={() => setOpenMenu(null)} to="/settings?tab=preferences"><SlidersHorizontal size={16} />Preferences</Link>
            <Link onClick={() => setOpenMenu(null)} to="/settings?tab=privacy"><Lock size={16} />Privacy & account</Link>
            <Link onClick={() => setOpenMenu(null)} to="/settings?tab=preferences#appearance"><Palette size={16} />Theme Settings</Link>
            <Link onClick={() => setOpenMenu(null)} to="/settings?tab=usage"><CreditCard size={16} />Plan and Usage</Link>
            <Link onClick={() => setOpenMenu(null)} to="/feedback"><MessageSquareText size={16} />Feedback</Link>
            {canReport && <button onClick={() => { setOpenMenu(null); window.dispatchEvent(new Event(REPORT_EVENT)) }} title="Shift + ?" type="button"><Bug size={16} />Report a problem</button>}
            <Link className="is-danger" onClick={() => { clearAccountSession(); setOpenMenu(null) }} to="/login"><LogOut size={16} />Sign Out</Link>
          </div>}
        </div>
      </div>
    </header>
    </>
  )
}

export default TopBar
