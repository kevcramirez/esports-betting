import { NavLink, useNavigate } from 'react-router-dom'
import {
  FaGamepad,
  FaListCheck,
  FaCircleCheck,
  FaChartLine,
  FaGear,
  FaRightFromBracket,
} from 'react-icons/fa6'
import { useApp } from '../context/AppContext'
import { signOut } from '../services/authService'

const LINKS = [
  { to: '/', label: 'Dashboard', icon: FaGamepad, end: true },
  { to: '/upcoming', label: 'Upcoming', icon: FaListCheck },
  { to: '/done', label: 'Done', icon: FaCircleCheck },
  { to: '/statistics', label: 'Statistics', icon: FaChartLine },
  { to: '/settings', label: 'Settings', icon: FaGear },
]

export default function Navbar() {
  const { user, players, currentPlayerId, dispatch } = useApp()
  const navigate = useNavigate()
  const me = players.find((p) => p.id === currentPlayerId)
  const displayName = me?.display_name || user?.email?.split('@')[0] || 'Player'

  async function handleLogout() {
    try {
      await signOut()
    } catch (e) {
      dispatch({ type: 'SET_ERROR', payload: e.message })
    }
    navigate('/login', { replace: true })
  }

  return (
    <header className="sticky top-0 z-20 border-b border-surface-border bg-surface/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-accent/15 text-accent">
            <FaGamepad />
          </span>
          <div className="leading-tight">
            <p className="text-sm font-semibold text-white">Esports Tracker</p>
            <p className="text-[11px] text-slate-500">2-player match &amp; betting log</p>
          </div>
        </div>

        <nav className="flex flex-wrap items-center gap-1">
          {LINKS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                [
                  'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition',
                  isActive
                    ? 'bg-accent/15 text-accent'
                    : 'text-slate-400 hover:bg-surface-raised hover:text-white',
                ].join(' ')
              }
            >
              <Icon className="text-xs" />
              <span className="hidden sm:inline">{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center justify-between gap-3 sm:justify-end">
          <span className="rounded-full bg-surface-raised px-3 py-1 text-xs text-slate-300">
            {displayName}
          </span>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-slate-400 transition hover:bg-loss/10 hover:text-loss"
          >
            <FaRightFromBracket className="text-xs" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </div>
    </header>
  )
}