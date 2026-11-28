import { useReducer } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  FaPen,
  FaBoxArchive,
  FaRotateLeft,
  FaTrash,
  FaArrowLeft,
  FaBroom,
  FaFlagCheckered,
} from 'react-icons/fa6'
import { useApp } from '../context/AppContext'
import { setMatchStatus, deleteMatch } from '../services/matchService'
import { voidGame } from '../services/gameService'
import TeamSelection from '../components/TeamSelection'
import GameCard from '../components/GameCard'
import MatchForm from '../components/MatchForm'
import { computeMatchFinances } from '../utils/bettingCalculations'
import { seriesScore, winsNeeded } from '../utils/seriesCalculations'
import { formatCurrency, formatSigned, formatDateTime } from '../utils/formatCurrency'

const uiReducer = (state, action) => {
  if (action.type === 'TOGGLE_EDIT') return { editing: !state.editing }
  if (action.type === 'CLOSE_EDIT') return { editing: false }
  return state
}

export default function MatchDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { matches, players, currentPlayerId, dispatch, refresh } = useApp()
  const [ui, dispatchUi] = useReducer(uiReducer, { editing: false })

  const match = matches.find((m) => m.id === id)

  if (!match) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 text-center text-sm text-slate-500">
        Match not found or still loading.{' '}
        <Link to="/upcoming" className="text-accent hover:underline">
          Back to matches
        </Link>
      </div>
    )
  }

  const firstPicker = players.find((p) => p.id === match.first_pick_player_id)
  const score = seriesScore(match)
  const needed = winsNeeded(match.series_format)
  const { perPlayer, gamesPlayed } = computeMatchFinances(match)
  const sortedGames = [...(match.games || [])].sort((a, b) => a.game_number - b.game_number)
  const isDone = match.status === 'done'

  async function move(status) {
    try {
      dispatch({ type: 'CLEAR_ERROR' })
      await setMatchStatus(match.id, status)
      await refresh()
      if (status === 'upcoming') navigate('/upcoming')
    } catch (e) {
      dispatch({ type: 'SET_ERROR', payload: e.message })
    }
  }

  async function remove() {
    try {
      dispatch({ type: 'CLEAR_ERROR' })
      await deleteMatch(match.id)
      dispatch({ type: 'DELETE_MATCH', payload: match.id })
      await refresh()
      navigate('/upcoming')
    } catch (e) {
      dispatch({ type: 'SET_ERROR', payload: e.message })
    }
  }

  async function restart() {
    try {
      dispatch({ type: 'CLEAR_ERROR' })
      dispatch({ type: 'SET_LOADING', payload: true })
      for (const g of match.games || []) {
        if (g.status !== 'pending') await voidGame(g.id)
      }
      await setMatchStatus(match.id, 'upcoming')
      await refresh()
    } catch (e) {
      dispatch({ type: 'SET_ERROR', payload: e.message })
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false })
    }
  }

  async function finalize() {
    try {
      dispatch({ type: 'CLEAR_ERROR' })
      await setMatchStatus(match.id, 'done')
      await refresh()
      navigate('/done')
    } catch (e) {
      dispatch({ type: 'SET_ERROR', payload: e.message })
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-6">
      <Link to="/upcoming" className="inline-flex items-center gap-1 text-sm text-slate-400 hover:text-white">
        <FaArrowLeft className="text-xs" />
        Back
      </Link>

      <div className="rounded-xl border border-surface-border bg-surface-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-white">{match.title}</h1>
            <p className="mt-1 text-sm text-slate-500">
              {match.series_format} · Bet {formatCurrency(match.bet_amount)}/game · {match.payout_multiplier}×
              payout
            </p>
            <p className="mt-1 text-xs text-slate-500">
              First pick: <span className="text-slate-300">{firstPicker?.display_name || '—'}</span> · Created{' '}
              {formatDateTime(match.created_at)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => dispatchUi({ type: 'TOGGLE_EDIT' })}
              className="flex items-center gap-1 rounded-lg bg-surface-raised px-3 py-1.5 text-xs text-slate-300 transition hover:text-white"
            >
              <FaPen className="text-[10px]" />
              Edit
            </button>
            {isDone ? (
              <button
                type="button"
                onClick={() => move('upcoming')}
                className="flex items-center gap-1 rounded-lg bg-upcoming/10 px-3 py-1.5 text-xs text-upcoming transition hover:bg-upcoming/20"
              >
                <FaRotateLeft className="text-[10px]" />
                Restore
              </button>
            ) : (
              <button
                type="button"
                onClick={() => move('done')}
                className="flex items-center gap-1 rounded-lg bg-pending/10 px-3 py-1.5 text-xs text-pending transition hover:bg-pending/20"
              >
                <FaBoxArchive className="text-[10px]" />
                Move to Done
              </button>
            )}
            {!isDone && sortedGames.some((g) => g.status !== 'pending') ? (
              <button
                type="button"
                onClick={restart}
                className="flex items-center gap-1 rounded-lg bg-surface-raised px-3 py-1.5 text-xs text-slate-300 transition hover:text-white"
              >
                <FaBroom className="text-[10px]" />
                Restart
              </button>
            ) : null}
            {!isDone ? (
              <button
                type="button"
                onClick={finalize}
                className="flex items-center gap-1 rounded-lg bg-win/10 px-3 py-1.5 text-xs text-win transition hover:bg-win/20"
              >
                <FaFlagCheckered className="text-[10px]" />
                Finalize
              </button>
            ) : null}
            <button
              type="button"
              onClick={remove}
              className="flex items-center gap-1 rounded-lg bg-loss/10 px-3 py-1.5 text-xs text-loss transition hover:bg-loss/20"
            >
              <FaTrash className="text-[10px]" />
              Delete
            </button>
          </div>
        </div>

        {ui.editing ? (
          <div className="mt-4">
            <MatchForm match={match} onDone={() => dispatchUi({ type: 'CLOSE_EDIT' })} />
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <TeamSelection match={match} players={players} currentPlayerId={currentPlayerId} />

        <div className="rounded-xl border border-surface-border bg-surface-card p-4">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">Series Score</h3>
          <div className="mt-3 flex items-center justify-around">
            <div className="text-center">
              <p className="text-xs text-slate-500">{match.team_a}</p>
              <p className="text-3xl font-bold text-white">{score[match.team_a]}</p>
            </div>
            <span className="text-slate-600">:</span>
            <div className="text-center">
              <p className="text-xs text-slate-500">{match.team_b}</p>
              <p className="text-3xl font-bold text-white">{score[match.team_b]}</p>
            </div>
          </div>
          <p className="mt-2 text-center text-[11px] text-slate-500">
            First to {needed} wins · {gamesPlayed} game(s) played
          </p>
        </div>
      </div>

      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-400">Game Results</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {sortedGames.map((g) => (
            <GameCard key={g.id} match={match} game={g} players={players} />
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-surface-border bg-surface-card p-4">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-400">
          Running Financial Total
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {players.map((p) => {
            const s = perPlayer[p.id] || { wagered: 0, payout: 0, net: 0 }
            const tone = s.net > 0 ? 'text-win' : s.net < 0 ? 'text-loss' : 'text-slate-300'
            return (
              <div key={p.id} className="rounded-lg bg-surface-raised p-3">
                <p className="text-sm font-medium text-white">{p.display_name}</p>
                <dl className="mt-2 space-y-0.5 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Wagered</dt>
                    <dd className="text-slate-200">{formatCurrency(s.wagered)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Payout</dt>
                    <dd className="text-slate-200">{formatCurrency(s.payout)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Net</dt>
                    <dd className={`font-semibold ${tone}`}>{formatSigned(s.net)}</dd>
                  </div>
                </dl>
              </div>
            )
          })}
        </div>
        <p className="mt-2 text-[11px] text-slate-600">
          Only settled games count. Pending and voided games are excluded.
        </p>
      </section>
    </div>
  )
}