import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bell,
  Bot,
  CalendarClock,
  ChevronDown,
  CreditCard,
  FileText,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import { currentWorkspace } from '../data/workspaceAccess'

const searchResults = [
  ['Case', 'Khan v Federation', 'Next hearing today at Sindh High Court'],
  ['Client', 'Apex Textiles', '5 open matters, PKR 1.25M outstanding'],
  ['Document', 'Writ petition draft.pdf', 'AI summary ready'],
]

const notifications = [
  ['Hearing in 2 hours', 'Khan v Federation'],
  ['Invoice overdue', 'Ahmed Khan - PKR 420,000'],
  ['Client uploaded document', 'Rahman Estate affidavit'],
]

function TopBar({ onMenuClick }) {
  const [openMenu, setOpenMenu] = useState(null)
  const actionsRef = useRef(null)

  useEffect(() => {
    function handleClickOutside(event) {
      if (!actionsRef.current?.contains(event.target)) {
        setOpenMenu(null)
      }
    }

    function handleEscape(event) {
      if (event.key === 'Escape') {
        setOpenMenu(null)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [])

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button className="icon-button menu-button" onClick={onMenuClick}>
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
              <span>{currentWorkspace.role}</span>
            </div>
            <ChevronDown size={15} />
          </button>
          <div className={`topbar-popover profile-popover ${openMenu === 'profile' ? 'is-open' : ''}`}>
            <div className="profile-popover-head">
              <div className="user-chip">{currentWorkspace.initials}</div>
              <div>
                <strong>{currentWorkspace.userName}</strong>
                <span>{currentWorkspace.workspaceName}</span>
                <small>{currentWorkspace.plan}</small>
              </div>
            </div>
            <Link onClick={() => setOpenMenu(null)} to="/settings"><Settings size={16} />Profile Settings</Link>
            <Link onClick={() => setOpenMenu(null)} to="/settings"><ShieldCheck size={16} />Security Settings</Link>
            <Link onClick={() => setOpenMenu(null)} to="/settings"><CreditCard size={16} />Plan and Usage</Link>
            <Link onClick={() => setOpenMenu(null)} to="/feedback"><Bell size={16} />Feedback</Link>
            <Link className="profile-logout" onClick={() => setOpenMenu(null)} to="/login"><LogOut size={16} />Sign Out</Link>
          </div>
        </div>
      </div>
    </header>
  )
}

export default TopBar
