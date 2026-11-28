import { Link } from 'react-router-dom'
import { FaRotateLeft, FaTrash } from 'react-icons/fa6'
import { useApp } from '../context/AppContext'
import { setMatchStatus, deleteMatch } from '../services/matchService'
import { formatCurrency, formatDate } from '../utils/formatCurrency'
import { seriesScore, gamesPlayed } from '../utils/seriesCalculations'

export default function DoneMatches() {
  const { matches, players, dispatch, refresh } = useApp()

  const done = matches.filter((m) => m.status === 'done')

  async function restore(id) {
    try {
      dispatch({ type: 'CLEAR_ERROR' })
      await setMatchStatus(id, 'upcoming')
      await refresh()
    } catch (e) {
      dispatch({ type: 'SET_ERROR', payload: e.message })
    }
  }

  async function remove(id) {
    try {
      dispatch({ type: 'CLEAR_ERROR' })
      await deleteMatch(id)
      dispatch({ type: 'DELETE_MATCH', payload: id })
      await refresh()
    } catch (e) {
      dispatch({ type: 'SET_ERROR', payload: e.message })
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-4 py-6">
      <div>
        <h1 className="text-xl font-bold text-white">Done Matches</h1>
        <p className="text-sm text-slate-500">{done.length} archived or completed series.</p>
      </div>

      {done.length === 0 ? (
        <div className="rounded-xl border border-dashed border-surface-border bg-surface-card p-10 text-center text-sm text-slate-500">
          Nothing here yet. Move a match to Done from its details page.
        </div>
      ) : (
        <ul className="space-y-3">
          {done.map((m) => {
            const score = seriesScore(m)
            const firstPicker = players.find((p) => p.id === m.first_pick_player_id)
            const typeLabel = m.completion_type === 'completed' ? 'Completed' : 'Archived'
            const typeClass =
              m.completion_type === 'completed'
                ? 'bg-win/15 text-win'
                : 'bg-surface-border text-slate-400'
            return (
              <li
                key={m.id}
                className="rounded-xl border border-surface-border bg-surface-card p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <Link to={`/match/${m.id}`} className="font-semibold text-white hover:text-accent">
                      {m.title}
                    </Link>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {m.series_format} · {formatCurrency(m.bet_amount)}/game · First pick:{' '}
                      {firstPicker?.display_name || '—'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${typeClass}`}>
                      {typeLabel}
                    </span>
                    <span className="rounded-md bg-surface-raised px-2 py-1 text-sm font-semibold text-white">
                      {score[m.team_a]} – {score[m.team_b]}
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span>
                    {gamesPlayed(m)} game(s) played ·{' '}
                    {m.completion_type === 'completed'
                      ? `Completed ${formatDate(m.completed_at)}`
                      : `Archived ${formatDate(m.archived_at)}`}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => restore(m.id)}
                      className="flex items-center gap-1 rounded-md bg-upcoming/10 px-2 py-1 text-[11px] font-medium text-upcoming transition hover:bg-upcoming/20"
                    >
                      <FaRotateLeft className="text-[10px]" />
                      Restore to Upcoming
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(m.id)}
                      className="flex items-center gap-1 rounded-md bg-loss/10 px-2 py-1 text-[11px] font-medium text-loss transition hover:bg-loss/20"
                    >
                      <FaTrash className="text-[10px]" />
                      Delete
                    </button>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}