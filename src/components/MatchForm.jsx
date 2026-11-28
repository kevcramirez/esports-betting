import { useApp } from '../context/AppContext'
import { createMatch, updateMatch } from '../services/matchService'

const FORMATS = ['Bo1', 'Bo3', 'Bo5']

export default function MatchForm({ match, onDone }) {
  const { currentPlayerId, dispatch, refresh } = useApp()
  const editing = Boolean(match)

  async function handleSubmit(e) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const payload = {
      title: String(fd.get('title') || '').trim(),
      teamA: String(fd.get('teamA') || '').trim(),
      teamB: String(fd.get('teamB') || '').trim(),
      seriesFormat: String(fd.get('seriesFormat') || 'Bo3'),
      betAmount: Number(fd.get('betAmount') || 0),
      payoutMultiplier: Number(fd.get('payoutMultiplier') || 2),
    }

    try {
      dispatch({ type: 'CLEAR_ERROR' })
      dispatch({ type: 'SET_LOADING', payload: true })
      if (editing) {
        await updateMatch({ id: match.id, ...payload })
      } else {
        await createMatch({ ...payload, createdBy: currentPlayerId })
      }
      await refresh()
      if (onDone) onDone()
    } catch (err) {
      dispatch({ type: 'SET_ERROR', payload: err.message || 'Failed to save match' })
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false })
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="grid grid-cols-1 gap-3 rounded-xl border border-surface-border bg-surface-card p-4 sm:grid-cols-2"
    >
      <label className="sm:col-span-2">
        <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">Match title</span>
        <input
          name="title"
          required
          defaultValue={match?.title || ''}
          placeholder="T1 vs Gen.G"
          className="w-full rounded-lg border border-surface-border bg-surface-raised px-3 py-2 text-sm text-white outline-none focus:border-accent"
        />
      </label>

      <label>
        <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">Team A</span>
        <input
          name="teamA"
          required
          defaultValue={match?.team_a || ''}
          placeholder="T1"
          className="w-full rounded-lg border border-surface-border bg-surface-raised px-3 py-2 text-sm text-white outline-none focus:border-accent"
        />
      </label>

      <label>
        <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">Team B</span>
        <input
          name="teamB"
          required
          defaultValue={match?.team_b || ''}
          placeholder="Gen.G"
          className="w-full rounded-lg border border-surface-border bg-surface-raised px-3 py-2 text-sm text-white outline-none focus:border-accent"
        />
      </label>

      <label>
        <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">Series format</span>
        <select
          name="seriesFormat"
          defaultValue={match?.series_format || 'Bo3'}
          className="w-full rounded-lg border border-surface-border bg-surface-raised px-3 py-2 text-sm text-white outline-none focus:border-accent"
        >
          {FORMATS.map((f) => (
            <option key={f} value={f}>
              Best of {f.slice(2)}
            </option>
          ))}
        </select>
      </label>

      <label>
        <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">Bet per game ($)</span>
        <input
          name="betAmount"
          type="number"
          min="0"
          step="0.01"
          required
          defaultValue={match?.bet_amount ?? 20}
          className="w-full rounded-lg border border-surface-border bg-surface-raised px-3 py-2 text-sm text-white outline-none focus:border-accent"
        />
      </label>

      <label>
        <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">Payout multiplier</span>
        <input
          name="payoutMultiplier"
          type="number"
          min="1"
          step="0.1"
          required
          defaultValue={match?.payout_multiplier ?? 2}
          className="w-full rounded-lg border border-surface-border bg-surface-raised px-3 py-2 text-sm text-white outline-none focus:border-accent"
        />
      </label>

      <div className="mt-1 flex gap-2 sm:col-span-2">
        <button
          type="submit"
          className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-surface transition hover:bg-accent-dim"
        >
          {editing ? 'Save changes' : 'Create match'}
        </button>
        {onDone ? (
          <button
            type="button"
            onClick={onDone}
            className="rounded-lg border border-surface-border px-4 py-2 text-sm text-slate-300 transition hover:text-white"
          >
            Cancel
          </button>
        ) : null}
      </div>
    </form>
  )
}