import { Navigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'

export default function ProtectedRoute({ children }) {
  const { user, initialized } = useApp()

  if (!initialized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface text-slate-400">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-surface-border border-t-accent" />
      </div>
    )
  }

  if (!user) return <Navigate to="/login" replace />

  return children
}