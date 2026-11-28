import { useReducer } from 'react'
import { FaUser, FaDice, FaTriangleExclamation } from 'react-icons/fa6'
import { useApp } from '../context/AppContext'
import { setNextFirstPick, resetAll } from '../services/matchService'

const confirmReducer = (state, action) => {
  if (action.type === 'ARM') return { armed: true }
  if (action.type === 'DISARM') return { armed: false }
  return state
}

export default function Settings() {
  const { players, currentPlayerId, user, matches, dispatch, refresh } = useApp()
  const [confirm, dispatchConfirm] = useReducer(confirmReducer, { armed: false })

  async function choose(playerId) {
    try {
      dispatch({ type: 'CLEAR_ERROR' })
      await setNextFirstPick(playerId)
      await refresh()
    } catch (e) {
      dispatch({ type: 'SET_ERROR', payload: e.message })
    }
  }

  async function doReset() {
    try {
      dispatch({ type: 'CLEAR_ERROR' })
      dispatch({ type: 'SET_LOADING', payload: true })
      await resetAll(matches, players[0]?.id)
      await refresh()
      dispatchConfirm({ type: 'DISARM' })
    } catch (e) {
      dispatch({ type: 'SET_ERROR', payload: e.message })
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false })
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6">
      <div>
        <h1 className="text-xl font-bold text-white">Settings</h1>
        <p className="text-sm text-slate-500">Rotation and account configuration.</p>
      </div>

      <section className="rounded-xl border border-surface-border bg-surface-card p-4">
        <h2 className="mb-1 text-sm font-semibold uppercase tracking-wide text-slate-400">Signed in as</h2>
        <p className="text-sm text-slate-300">{user?.email}</p>
        <p className="mt-1 text-xs text-slate-500">
          Role: <span className="text-slate-300">Player</span> (both players have equal permissions).
        </p>
      </section>

      <section className="rounded-xl border border-surface-border bg-surface-card p-4">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-slate-400">
          <FaDice className="text-accent" />
          First-pick rotation
        </h2>
        <p className="mb-3 text-xs text-slate-500">
          Choose which player gets the first pick on the next created match. This only affects matches created
          after this change; existing assignments never change.
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {players.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => choose(p.id)}
              className="flex items-center justify-between rounded-lg border border-surface-border bg-surface-raised px-3 py-2 text-sm text-slate-200 transition hover:border-accent/60 hover:text-white"
            >
              <span className="flex items-center gap-2">
                <FaUser className="text-xs text-slate-500" />
                {p.display_name}
              </span>
              {p.id === currentPlayerId ? (
                <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] text-accent">You</span>
              ) : null}
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-surface-border bg-surface-card p-4">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-400">Players</h2>
        <ul className="space-y-1 text-sm">
          {players.map((p) => (
            <li key={p.id} className="flex items-center justify-between">
              <span className="text-slate-300">{p.display_name}</span>
              <span className="text-xs text-slate-600">{p.auth_user_id.slice(0, 8)}…</span>
            </li>
          ))}
          {players.length === 0 ? <li className="text-slate-500">No players configured.</li> : null}
        </ul>
      </section>

      <section className="rounded-xl border border-loss/40 bg-surface-card p-4">
        <h2 className="mb-1 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-loss">
          <FaTriangleExclamation />
          Danger zone
        </h2>
        <p className="mb-3 text-xs text-slate-500">
          Permanently delete <span className="text-slate-300">all matches</span> with their selections, games
          and settlements, and reset the first-pick rotation. This cannot be undone.
        </p>
        {confirm.armed ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={doReset}
              className="rounded-lg bg-loss px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
            >
              Yes, reset everything
            </button>
            <button
              type="button"
              onClick={() => dispatchConfirm({ type: 'DISARM' })}
              className="rounded-lg border border-surface-border px-4 py-2 text-sm text-slate-300 transition hover:text-white"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => dispatchConfirm({ type: 'ARM' })}
            className="rounded-lg bg-loss/10 px-4 py-2 text-sm font-semibold text-loss transition hover:bg-loss/20"
          >
            Reset everything…
          </button>
        )}
      </section>
    </div>
  )
}