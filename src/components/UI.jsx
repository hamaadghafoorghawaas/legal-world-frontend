import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation } from 'react-router-dom'
import { MoreHorizontal, Search } from 'lucide-react'

export function Toolbar({
  placeholder,
  filters = [],
  actions,
  children,
  searchValue,
  onSearchChange,
  filterValues = {},
  onFilterChange,
}) {
  return (
    <div className="toolbar">
      <label className="field search-field">
        <Search size={16} />
        <input
          aria-label={placeholder}
          onChange={(event) => onSearchChange?.(event.target.value)}
          placeholder={placeholder}
          value={searchValue ?? ''}
        />
      </label>
      {filters.map((filter) => (
        <select
          className="select-field"
          key={filter.label}
          onChange={(event) => onFilterChange?.(filter.label, event.target.value)}
          value={filterValues[filter.label] ?? ''}
        >
          <option value="">
            {filter.label}
          </option>
          {filter.options.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      ))}
      {children}
      {actions && <div className="toolbar-actions">{actions}</div>}
    </div>
  )
}

export function Tabs({ tabs, active = 0, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((tab, index) => (
        <button
          aria-selected={index === active}
          className={`tab ${index === active ? 'is-active' : ''}`}
          key={tab}
          onClick={() => onChange?.(index, tab)}
          role="tab"
          type="button"
        >
          {tab}
        </button>
      ))}
    </div>
  )
}

export function Badge({ children, tone = 'neutral' }) {
  return <span className={`badge badge-${tone}`}>{children}</span>
}

export function ActionMenu({ items, onAction, itemRoutes = {}, placement = 'left' }) {
  const location = useLocation()
  const triggerRef = useRef(null)
  const popoverRef = useRef(null)
  const closeTimerRef = useRef(null)
  const [isOpen, setIsOpen] = useState(false)
  const [position, setPosition] = useState({ left: 0, top: 0 })
  const actionRoutes = {
    Open: location.pathname,
    Edit: location.pathname.endsWith('/clients') ? '/clients/new' : location.pathname.endsWith('/cases') ? '/cases/new' : location.pathname,
    Archive: location.pathname,
    Preview: '/billing/new',
    'Record Payment': '/billing/payment',
    'Send Reminder': '/billing',
    Download: location.pathname,
    'Export PDF': location.pathname,
    'Assign Reviewer': '/team/assign-work',
    Approve: '/approvals',
    Decline: location.pathname,
    'View Profile': '/team/new',
    'Edit Member': '/team/new',
    'Assign Work': '/team/assign-work',
    Permissions: '/team/permissions',
    Deactivate: location.pathname,
    'Open Review': '/approvals',
    'Request Changes': '/feedback',
    'Lock Final': '/approvals',
    Reject: '/approvals',
    'Add Outcome': '/court-deadlines/new',
    'Set Next Date': '/court-deadlines/new',
    'Upload Order': '/documents/upload',
    'Create Task': '/calendar/new',
    'Add Reminder': '/calendar/new',
    'Assign Task': '/calendar/new',
    'Mark Filed': '/court-deadlines/checklist',
    Rename: '/documents/create-folder',
    Move: '/documents/create-folder',
    Delete: location.pathname,
    Invoice: '/billing/new',
    'View Ledger': '/billing/ledger',
    'Apply to Invoice': '/billing/new',
    'Record Refund': '/billing/payment',
    'Export Statement': '/billing/ledger',
    'Attach Receipt': '/documents/upload',
    'Bill to Client': '/billing/new',
    'Mark Non-reimbursable': '/accounting',
    'View Details': '/audit-trail',
    'Mark Reviewed': '/audit-trail',
    'Export Entry': '/audit-trail',
    'Create Security Task': '/calendar/new',
    'Open Portal View': '/client-portal/view',
    'Edit Access': '/client-portal/access',
    'Send Invite': '/client-portal/invite',
    'Reset 2FA': '/client-portal/reset-2fa',
    'Suspend Access': '/client-portal/suspend',
    'Open Note': '/communications',
    'Create Follow-up': '/calendar/new',
    'Link Document': '/documents/upload',
    'Ask AI Summary': '/ask-lex-ai',
    'Share with Team': '/team/assign-work',
    'Book Consultation': '/calendar/new',
    'Run Conflict Check': '/conflict-check/run',
    'Generate Engagement Letter': '/documents/create-folder',
    'Request Retainer': '/billing/new',
    'Convert to Case': '/cases/new',
    'Reject Inquiry': '/intake',
    Complete: '/calendar',
    Reassign: '/team/assign-work',
  }

  const keepOpen = () => {
    window.clearTimeout(closeTimerRef.current)
    setIsOpen(true)
  }

  const closeSoon = () => {
    closeTimerRef.current = window.setTimeout(() => setIsOpen(false), 120)
  }

  useLayoutEffect(() => {
    if (!isOpen || !triggerRef.current || !popoverRef.current) return

    const trigger = triggerRef.current.getBoundingClientRect()
    const popover = popoverRef.current.getBoundingClientRect()
    const gap = 8
    const preferredLeft = placement === 'left'
      ? trigger.left - popover.width - gap
      : trigger.right - popover.width
    const left = Math.max(gap, Math.min(preferredLeft, window.innerWidth - popover.width - gap))
    const preferredTop = placement === 'left' ? trigger.top : trigger.bottom + gap
    const top = preferredTop + popover.height > window.innerHeight - gap
      ? Math.max(gap, trigger.bottom - popover.height)
      : preferredTop

    setPosition({ left, top })
  }, [isOpen, placement, items.length])

  const renderItems = () => items.map((item) => {
    const target = itemRoutes[item] ?? actionRoutes[item]
    const handleAction = () => {
      setIsOpen(false)
      onAction?.(item)
    }

    if (onAction && target === location.pathname) {
      return <button key={item} onClick={handleAction} type="button">{item}</button>
    }

    return target && target !== location.pathname ? (
      <Link key={item} onClick={() => setIsOpen(false)} to={target}>{item}</Link>
    ) : (
      <button key={item} onClick={handleAction} type="button">{item}</button>
    )
  })

  return (
    <div className={`action-menu action-menu--${placement}`} onMouseEnter={keepOpen} onMouseLeave={closeSoon}>
      <button
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-label="Open actions"
        className="icon-button action-trigger"
        onClick={() => setIsOpen((open) => !open)}
        ref={triggerRef}
        type="button"
      >
        <MoreHorizontal size={17} />
      </button>
      {isOpen && createPortal(
        <div
          className={`action-popover action-popover--portal ${items.some((item) => item === 'Analyze with Ask Lex AI' || item === 'View Details & Activity') ? 'action-popover--wide' : ''}`}
          onFocus={keepOpen}
          onMouseEnter={keepOpen}
          onMouseLeave={closeSoon}
          ref={popoverRef}
          role="menu"
          style={position}
        >
          {renderItems()}
        </div>,
        document.body,
      )}
    </div>
  )
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="empty-state">
      {Icon && (
        <div className="empty-icon">
          <Icon size={22} />
        </div>
      )}
      <strong>{title}</strong>
      <p>{description}</p>
      {action}
    </div>
  )
}

export function ViewToggle({ value = 'list', onChange }) {
  useEffect(() => {
    const media = window.matchMedia('(max-width: 760px)')
    const enforceGridOnMobile = () => {
      if (media.matches && value !== 'grid') onChange?.('grid')
    }
    enforceGridOnMobile()
    media.addEventListener('change', enforceGridOnMobile)
    return () => media.removeEventListener('change', enforceGridOnMobile)
  }, [onChange, value])

  return (
    <div className="segmented-control" aria-label="View mode">
      <button
        aria-pressed={value === 'list'}
        className={value === 'list' ? 'is-active' : ''}
        onClick={() => onChange?.('list')}
        type="button"
      >
        List
      </button>
      <button
        aria-pressed={value === 'grid'}
        className={value === 'grid' ? 'is-active' : ''}
        onClick={() => onChange?.('grid')}
        type="button"
      >
        Grid
      </button>
    </div>
  )
}
