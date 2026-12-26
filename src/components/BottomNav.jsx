import { NavLink } from 'react-router-dom'
import { canAccessRoute } from '../data/workspaceAccess'
import Sym from './Sym'

const items = [
  ['dashboard', 'Dashboard', 'dashboard'],
  ['cases', 'Cases', 'work'],
  ['court-deadlines', 'Hearings', 'calendar_month'],
  ['calendar', 'Tasks', 'task_alt'],
]

/** Phone navigation: the four main pages, and More for everything else. */
function BottomNav({ onMore }) {
  return (
    <nav aria-label="Main pages" className="lw-bottom">
      {items.filter(([path]) => canAccessRoute(path)).map(([path, label, icon]) => (
        <NavLink className={({ isActive }) => (isActive ? 'is-active' : '')} key={path} to={`/${path}`}>
          <span className="lw-bottom-icon"><Sym name={icon} size={22} /></span>{label}
        </NavLink>
      ))}
      <button onClick={onMore} type="button"><span className="lw-bottom-icon"><Sym name="menu" size={22} /></span>More</button>
    </nav>
  )
}

export default BottomNav
