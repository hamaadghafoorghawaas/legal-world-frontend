import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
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
          {filter.options.map((option) => (typeof option === 'object' && option !== null
            ? <option key={option.value} value={option.value}>{option.label}</option>
            : <option key={option}>{option}</option>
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

// Only one ActionMenu may be open at a time. Opening a menu closes the one
// open before it directly, without depending on a pointer event reaching it.
let closeOpenActionMenu = null

export function ActionMenu({ items, onAction, itemRoutes = {}, placement = 'left', disabledItems = {} }) {
  const location = useLocation()
  const triggerRef = useRef(null)
  const popoverRef = useRef(null)
  const keyboardOpenRef = useRef(false)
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

  // Menus are rendered in fixed popovers, so two independently-open rows can
  // otherwise remain above a modal. Opening or using one menu closes every
  // other ActionMenu before the next UI (including a dialog) is shown.
  useEffect(() => {
    const closeForAnotherMenu = (event) => {
      if (event.detail !== triggerRef.current) setIsOpen(false)
    }
    window.addEventListener('legalworld:action-menu-open', closeForAnotherMenu)
    return () => window.removeEventListener('legalworld:action-menu-open', closeForAnotherMenu)
  }, [])

  const closeThisMenu = useCallback(() => setIsOpen(false), [])

  const announceMenuOpen = () => {
    if (closeOpenActionMenu && closeOpenActionMenu !== closeThisMenu) closeOpenActionMenu()
    window.dispatchEvent(new CustomEvent('legalworld:action-menu-open', { detail: triggerRef.current }))
  }

  useEffect(() => {
    if (!isOpen) return undefined
    closeOpenActionMenu = closeThisMenu
    return () => { if (closeOpenActionMenu === closeThisMenu) closeOpenActionMenu = null }
  }, [isOpen, closeThisMenu])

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

  useEffect(() => {
    if (!isOpen) return undefined
    const handlePointerDown = (event) => {
      if (!triggerRef.current?.contains(event.target) && !popoverRef.current?.contains(event.target)) setIsOpen(false)
    }
    // Scrolling inside the menu itself must not close it.
    const handleViewportChange = (event) => {
      if (event?.type === 'scroll' && popoverRef.current?.contains(event.target)) return
      setIsOpen(false)
    }
    // Escape closes the menu wherever focus is, not only inside the popover.
    const handleEscape = (event) => {
      if (event.key !== 'Escape') return
      setIsOpen(false)
      if (popoverRef.current?.contains(document.activeElement)) triggerRef.current?.focus()
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('click', handlePointerDown)
    document.addEventListener('keydown', handleEscape)
    window.addEventListener('resize', handleViewportChange)
    window.addEventListener('scroll', handleViewportChange, true)
    if (keyboardOpenRef.current) {
      window.requestAnimationFrame(() => popoverRef.current?.querySelector('[role="menuitem"]:not(:disabled)')?.focus())
    }
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('click', handlePointerDown)
      document.removeEventListener('keydown', handleEscape)
      window.removeEventListener('resize', handleViewportChange)
      window.removeEventListener('scroll', handleViewportChange, true)
    }
  }, [isOpen])

  const renderItems = () => items.map((item) => {
    const target = itemRoutes[item] ?? actionRoutes[item]
    const disabledReason = disabledItems[item]
    const handleAction = () => {
      setIsOpen(false)
      announceMenuOpen()
      onAction?.(item, triggerRef.current)
    }

    if (disabledReason) {
      return <button aria-disabled="true" className="action-menu-item-disabled" key={item} onClick={(event) => event.preventDefault()} role="menuitem" title={disabledReason} type="button">{item}</button>
    }

    if (onAction && target === location.pathname) {
      return <button key={item} onClick={handleAction} role="menuitem" type="button">{item}</button>
    }

    return target && target !== location.pathname ? (
      <Link key={item} onClick={() => setIsOpen(false)} role="menuitem" to={target}>{item}</Link>
    ) : (
      <button key={item} onClick={handleAction} role="menuitem" type="button">{item}</button>
    )
  })

  const handleMenuKeyDown = (event) => {
    const options = [...popoverRef.current.querySelectorAll('[role="menuitem"]:not(:disabled)')]
    const currentIndex = options.indexOf(document.activeElement)
    if (event.key === 'Escape') {
      event.preventDefault()
      setIsOpen(false)
      triggerRef.current?.focus()
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      options[(currentIndex + 1) % options.length]?.focus()
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      options[(currentIndex - 1 + options.length) % options.length]?.focus()
    } else if (event.key === 'Home') {
      event.preventDefault()
      options[0]?.focus()
    } else if (event.key === 'End') {
      event.preventDefault()
      options[options.length - 1]?.focus()
    } else if (event.key === 'Tab') {
      setIsOpen(false)
    }
  }

  return (
    // Click-only: hovering never opens or closes the menu. (Hover-open made the
    // first click close an already open menu, and the close timer on leaving
    // the trigger could shut the menu before an item's click landed.)
    <div className={`action-menu action-menu--${placement}`}>
      <button
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-label="Open actions"
        className="icon-button action-trigger"
        onClick={() => {
          keyboardOpenRef.current = false
          if (!isOpen) announceMenuOpen()
          setIsOpen(!isOpen)
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            keyboardOpenRef.current = true
            announceMenuOpen()
            setIsOpen(true)
          } else if (event.key === 'Escape') {
            setIsOpen(false)
          }
        }}
        ref={triggerRef}
        type="button"
      >
        <MoreHorizontal size={17} />
      </button>
      {isOpen && createPortal(
        <div
          className={`action-popover action-popover--portal ${items.some((item) => item === 'Analyze with Ask Lex AI' || item === 'View Details & Activity') ? 'action-popover--wide' : ''}`}
          onKeyDown={handleMenuKeyDown}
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
