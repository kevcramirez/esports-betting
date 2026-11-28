import { Navigate, useNavigate } from 'react-router-dom'
import { FaGamepad } from 'react-icons/fa6'
import { useApp } from '../context/AppContext'
import { signIn } from '../services/authService'

export default function Login() {
  const { user, dispatch } = useApp()
  const navigate = useNavigate()

  if (user) return <Navigate to="/" replace />

  async function handleSubmit(e) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const email = String(fd.get('email') || '').trim()
    const password = String(fd.get('password') || '')
    try {
      dispatch({ type: 'CLEAR_ERROR' })
      dispatch({ type: 'SET_LOADING', payload: true })
      await signIn(email, password)
      navigate('/', { replace: true })
    } catch (err) {
      dispatch({ type: 'SET_ERROR', payload: err.message || 'Login failed' })
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false })
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4">
      <div className="w-full max-w-sm rounded-2xl border border-surface-border bg-surface-card p-6">
        <div className="mb-6 flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-accent/15 text-accent">
            <FaGamepad />
          </span>
          <div>
            <h1 className="text-lg font-bold text-white">Esports Tracker</h1>
            <p className="text-xs text-slate-500">Sign in to your shared match log</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <label className="block">
            <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">Email</span>
            <input
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="player1@example.com"
              className="w-full rounded-lg border border-surface-border bg-surface-raised px-3 py-2 text-sm text-white outline-none focus:border-accent"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">Password</span>
            <input
              name="password"
              type="password"
              required
              autoComplete="current-password"
              placeholder="••••••••"
              className="w-full rounded-lg border border-surface-border bg-surface-raised px-3 py-2 text-sm text-white outline-none focus:border-accent"
            />
          </label>
          <button
            type="submit"
            className="w-full rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-surface transition hover:bg-accent-dim"
          >
            Sign in
          </button>
        </form>

        <p className="mt-4 text-center text-[11px] text-slate-600">
          Accounts are created manually in Supabase. No public registration.
        </p>
      </div>
    </div>
  )
}