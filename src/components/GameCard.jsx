import { useReducer } from 'react'
import { FaCheck, FaPen, FaRotateLeft, FaBan } from 'react-icons/fa6'
import { useApp } from '../context/AppContext'
import { recordGameResult, correctGameResult, voidGame } from '../services/gameService'
import { formatSigned } from '../utils/formatCurrency'
import { nextPendingGame, isSeriesComplete } from '../utils/seriesCalculations'

const uiReducer = (state, action) => {
  if (action.type === 'TOGGLE_CORRECT') return { correct: !state.correct }
  return state
}

export default function GameCard({ match, game, players }) {
  const { dispatch, refresh } = useApp()
  const [ui, dispatchUi] = useReducer(uiReducer, { correct: false })

  const isPending = game.status === 'pending'
  const isVoided = game.status === 'voided'
  const isNext = isPending && nextPendingGame(match)?.id === game.id
  const seriesDone = isSeriesComplete(match) || match.status === 'done'
  const canRecord = isNext && !seriesDone

  async function run(fn) {
    try {
      dispatch({ type: 'CLEAR_ERROR' })
      await fn()
      dispatchUi({ type: 'TOGGLE_CORRECT' })
      await refresh()
    } catch (e) {
      dispatch({ type: 'SET_ERROR', payload: e.message })
    }
  }

  const settlements = game.game_settlements || []

  return (
    <div className="rounded-lg border border-surface-border bg-surface-raised p-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-white">Game {game.game_number}</p>
        {isPending ? (
          <span className="rounded-full bg-pending/15 px-2 py-0.5 text-[10px] text-pending">Pending</span>
        ) : isVoided ? (
          <span className="rounded-full bg-surface-border px-2 py-0.5 text-[10px] text-slate-400">Voided</span>
        ) : (
          <span className="rounded-full bg-win/15 px-2 py-0.5 text-[10px] text-win">Final</span>
        )}
      </div>

      {!isPending && !isVoided ? (
        <p className="mt-1 text-xs text-slate-400">
          Winner: <span className="font-medium text-white">{game.winning_team}</span>
        </p>
      ) : null}
      {isVoided ? <p className="mt-1 text-xs text-slate-500">Refunded — no stakes counted.</p> : null}

      {settlements.length > 0 ? (
        <ul className="mt-2 space-y-0.5 text-xs">
          {settlements.map((st) => {
            const p = players.find((x) => x.id === st.player_id)
            const net = Number(st.net_profit_loss) || 0
            const tone = net > 0 ? 'text-win' : net < 0 ? 'text-loss' : 'text-slate-400'
            return (
              <li key={st.id} className="flex justify-between">
                <span className="text-slate-400">{p?.display_name || 'Player'}</span>
                <span className={tone}>{formatSigned(net)}</span>
              </li>
            )
          })}
        </ul>
      ) : null}

      {canRecord ? (
        <div className="mt-3 flex gap-2">
          {[match.team_a, match.team_b].map((team) => (
            <button
              key={team}
              type="button"
              onClick={() => run(() => recordGameResult(match.id, game.game_number, team))}
              className="flex flex-1 items-center justify-center gap-1 rounded-md bg-accent/15 px-2 py-1.5 text-xs font-medium text-accent transition hover:bg-accent/25"
            >
              <FaCheck className="text-[10px]" />
              {team}
            </button>
          ))}
        </div>
      ) : null}

      {isPending && !isNext && !seriesDone ? (
        <p className="mt-2 text-[11px] text-slate-500">Waiting for the previous game.</p>
      ) : null}

      {!isPending ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {ui.correct ? (
            <>
              {[match.team_a, match.team_b].map((team) => (
                <button
                  key={team}
                  type="button"
                  onClick={() => run(() => correctGameResult(game.id, team))}
                  className="rounded-md bg-upcoming/15 px-2 py-1 text-[11px] font-medium text-upcoming transition hover:bg-upcoming/25"
                >
                  Set {team}
                </button>
              ))}
              <button
                type="button"
                onClick={() => dispatchUi({ type: 'TOGGLE_CORRECT' })}
                className="rounded-md px-2 py-1 text-[11px] text-slate-400 hover:text-white"
              >
                Cancel
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => dispatchUi({ type: 'TOGGLE_CORRECT' })}
                className="flex items-center gap-1 rounded-md bg-surface-border px-2 py-1 text-[11px] text-slate-300 transition hover:text-white"
              >
                <FaPen className="text-[10px]" />
                Correct
              </button>
              {!isVoided ? (
                <button
                  type="button"
                  onClick={() => run(() => voidGame(game.id))}
                  className="flex items-center gap-1 rounded-md bg-loss/10 px-2 py-1 text-[11px] text-loss transition hover:bg-loss/20"
                >
                  <FaBan className="text-[10px]" />
                  Void
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => dispatchUi({ type: 'TOGGLE_CORRECT' })}
                  className="flex items-center gap-1 rounded-md bg-upcoming/10 px-2 py-1 text-[11px] text-upcoming transition hover:bg-upcoming/20"
                >
                  <FaRotateLeft className="text-[10px]" />
                  Re-record
                </button>
              )}
            </>
          )}
        </div>
      ) : null}
    </div>
  )
}