import { HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import { FaXmark } from 'react-icons/fa6'
import { AppProvider, useApp } from './context/AppContext'
import { isSupabaseConfigured } from './services/supabase'
import ProtectedRoute from './components/ProtectedRoute'
import Navbar from './components/Navbar'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import UpcomingMatches from './pages/UpcomingMatches'
import DoneMatches from './pages/DoneMatches'
import MatchDetails from './pages/MatchDetails'
import Statistics from './pages/Statistics'
import Settings from './pages/Settings'

function ErrorToast() {
  const { error, dispatch } = useApp()
  if (!error) return null
  return (
    <div className="fixed bottom-4 left-1/2 z-50 w-[92%] max-w-md -translate-x-1/2">
      <div className="flex items-start gap-2 rounded-lg border border-loss/40 bg-surface-raised px-4 py-3 text-sm text-loss shadow-lg">
        <span className="flex-1">{error}</span>
        <button
          type="button"
          onClick={() => dispatch({ type: 'CLEAR_ERROR' })}
          className="text-slate-400 hover:text-white"
          aria-label="Dismiss error"
        >
          <FaXmark className="text-xs" />
        </button>
      </div>
    </div>
  )
}

function Shell() {
  const { user } = useApp()
  return (
    <div className="min-h-screen bg-surface text-slate-200">
      {!isSupabaseConfigured ? (
        <div className="bg-loss/15 px-4 py-2 text-center text-xs text-loss">
          Supabase is not configured — set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY (repo Secrets) and
          re-run the deploy workflow.
        </div>
      ) : null}
      {user ? <Navbar /> : null}
      <main>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/upcoming"
            element={
              <ProtectedRoute>
                <UpcomingMatches />
              </ProtectedRoute>
            }
          />
          <Route
            path="/done"
            element={
              <ProtectedRoute>
                <DoneMatches />
              </ProtectedRoute>
            }
          />
          <Route
            path="/match/:id"
            element={
              <ProtectedRoute>
                <MatchDetails />
              </ProtectedRoute>
            }
          />
          <Route
            path="/statistics"
            element={
              <ProtectedRoute>
                <Statistics />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <Settings />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <ErrorToast />
    </div>
  )
}

export default function App() {
  return (
    <AppProvider>
      <HashRouter>
        <Shell />
      </HashRouter>
    </AppProvider>
  )
}