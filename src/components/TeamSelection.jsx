import { useApp } from '../context/AppContext'
import { setSelection } from '../services/selectionService'

export default function TeamSelection({ match, players, currentPlayerId }) {
  const { dispatch, refresh } = useApp()

  const selections = match.match_selections || []
  const firstPicker = players.find((p) => p.id === match.first_pick_player_id)
  const isFirstPicker = currentPlayerId === match.first_pick_player_id
  const hasSelection = selections.length > 0
  const locked = match.status === 'done' || (match.games || []).some((g) => g.status === 'settled')

  const mySelection = selections.find((s) => s.player_id === currentPlayerId)
  const canPick = !locked && (!hasSelection ? isFirstPicker : true)

  async function pick(team) {
    try {
      dispatch({ type: 'CLEAR_ERROR' })
      await setSelection(match.id, team)
      await refresh()
    } catch (e) {
      dispatch({ type: 'SET_ERROR', payload: e.message })
    }
  }

  function selectionFor(playerId) {
    return selections.find((s) => s.player_id === playerId)?.selected_team || null
  }

  return (
    <div className="rounded-xl border border-surface-border bg-surface-card p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">Team Selection</h3>
        {locked ? (
          <span className="rounded-full bg-surface-raised px-2 py-0.5 text-[10px] text-slate-400">
            Locked
          </span>
        ) : null}
      </div>

      <p className="mt-1 text-xs text-slate-500">
        First pick: <span className="text-slate-300">{firstPicker?.display_name || '—'}</span>
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {[match.team_a, match.team_b].map((team) => {
          const mine = mySelection?.selected_team === team
          return (
            <button
              key={team}
              type="button"
              disabled={!canPick}
              onClick={() => pick(team)}
              className={[
                'rounded-lg border px-3 py-2 text-sm font-medium transition',
                mine
                  ? 'border-accent bg-accent/15 text-accent'
                  : 'border-surface-border bg-surface-raised text-slate-300 hover:border-accent/50 hover:text-white',
                !canPick ? 'cursor-not-allowed opacity-60' : '',
              ].join(' ')}
            >
              {team}
            </button>
          )
        })}
      </div>

      {!hasSelection && !isFirstPicker && !locked ? (
        <p className="mt-2 text-[11px] text-pending">Waiting for the first picker to choose.</p>
      ) : null}

      <ul className="mt-3 space-y-1 text-sm">
        {players.map((p) => {
          const team = selectionFor(p.id)
          return (
            <li key={p.id} className="flex items-center justify-between">
              <span className="text-slate-400">{p.display_name}</span>
              <span className={team ? 'font-medium text-white' : 'text-slate-600'}>
                {team || 'No pick yet'}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}