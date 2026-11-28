import { useReducer } from 'react'
import { FaPlus } from 'react-icons/fa6'
import { useApp } from '../context/AppContext'
import MatchList from '../components/MatchList'
import MatchForm from '../components/MatchForm'

const uiReducer = (state, action) => {
  if (action.type === 'TOGGLE_ADD') return { showAdd: !state.showAdd }
  return state
}

export default function UpcomingMatches() {
  const { matches, players } = useApp()
  const [ui, dispatchUi] = useReducer(uiReducer, { showAdd: false })

  const upcoming = matches.filter((m) => m.status === 'upcoming')

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-4 py-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white">Upcoming Matches</h1>
          <p className="text-sm text-slate-500">{upcoming.length} active series.</p>
        </div>
        <button
          type="button"
          onClick={() => dispatchUi({ type: 'TOGGLE_ADD' })}
          className="flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-surface transition hover:bg-accent-dim"
        >
          <FaPlus className="text-xs" />
          Add match
        </button>
      </div>

      {ui.showAdd ? (
        <MatchForm onDone={() => dispatchUi({ type: 'TOGGLE_ADD' })} />
      ) : null}

      <MatchList
        matches={upcoming}
        players={players}
        emptyMessage="No upcoming matches. Create one to start the rotation."
      />
    </div>
  )
}