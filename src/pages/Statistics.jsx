import { useReducer } from 'react'
import { useApp } from '../context/AppContext'
import PlayerStats from '../components/PlayerStats'
import DashboardCard from '../components/DashboardCard'
import { aggregateFinances, computeMatchFinances } from '../utils/bettingCalculations'
import { formatCurrency, formatSigned, formatDate } from '../utils/formatCurrency'
import { FaCoins, FaArrowTrendUp, FaArrowTrendDown, FaGamepad } from 'react-icons/fa6'

const uiReducer = (state, action) => {
  if (action.type === 'SET_TYPE') return { ...state, type: action.value }
  if (action.type === 'SET_FROM') return { ...state, from: action.value }
  if (action.type === 'SET_TO') return { ...state, to: action.value }
  return state
}

function inRange(match, from, to) {
  if (!from && !to) return true
  const t = new Date(match.created_at).getTime()
  if (from && t < new Date(from).getTime()) return false
  if (to && t > new Date(to).getTime() + 24 * 60 * 60 * 1000 - 1) return false
  return true
}

export default function Statistics() {
  const { matches, players, currentPlayerId, refresh } = useApp()
  const [ui, dispatchUi] = useReducer(uiReducer, { type: 'all', from: '', to: '' })

  const filtered = matches.filter((m) => {
    if (ui.type === 'completed' && m.completion_type !== 'completed') return false
    if (ui.type === 'archived' && m.completion_type !== 'archived') return false
    return inRange(m, ui.from, ui.to)
  })

  const { total, perPlayer } = aggregateFinances(filtered)
  const playerStats = players.map((p) => {
    const s = perPlayer[p.id] || { wagered: 0, payout: 0, net: 0, correct: 0, incorrect: 0 }
    const denom = s.correct + s.incorrect
    return {
      playerId: p.id,
      displayName: p.display_name,
      correct: s.correct,
      incorrect: s.incorrect,
      wagered: s.wagered,
      payout: s.payout,
      net: s.net,
      winPct: denom === 0 ? 0 : (s.correct / denom) * 100,
    }
  })

  const best = playerStats.length === 2
    ? playerStats[0].net === playerStats[1].net
      ? null
      : playerStats[0].net > playerStats[1].net
        ? playerStats[0]
        : playerStats[1]
    : null

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6">
      <div>
        <h1 className="text-xl font-bold text-white">Statistics</h1>
        <p className="text-sm text-slate-500">Computed live from game settlements.</p>
      </div>

      <button
        type="button"
        onClick={() => refresh()}
        className="rounded-lg border border-surface-border bg-surface-raised px-3 py-1.5 text-xs text-slate-300 transition hover:text-white"
      >
        Refresh
      </button>

      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-surface-border bg-surface-card p-4">
        <label className="text-xs text-slate-500">
          <span className="mb-1 block uppercase tracking-wide">Show</span>
          <select
            value={ui.type}
            onChange={(e) => dispatchUi({ type: 'SET_TYPE', value: e.target.value })}
            className="rounded-lg border border-surface-border bg-surface-raised px-3 py-1.5 text-sm text-white outline-none focus:border-accent"
          >
            <option value="all">All matches</option>
            <option value="completed">Completed</option>
            <option value="archived">Archived</option>
          </select>
        </label>
        <label className="text-xs text-slate-500">
          <span className="mb-1 block uppercase tracking-wide">From</span>
          <input
            type="date"
            value={ui.from}
            onChange={(e) => dispatchUi({ type: 'SET_FROM', value: e.target.value })}
            className="rounded-lg border border-surface-border bg-surface-raised px-3 py-1.5 text-sm text-white outline-none focus:border-accent"
          />
        </label>
        <label className="text-xs text-slate-500">
          <span className="mb-1 block uppercase tracking-wide">To</span>
          <input
            type="date"
            value={ui.to}
            onChange={(e) => dispatchUi({ type: 'SET_TO', value: e.target.value })}
            className="rounded-lg border border-surface-border bg-surface-raised px-3 py-1.5 text-sm text-white outline-none focus:border-accent"
          />
        </label>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <DashboardCard label="Matches" value={filtered.length} icon={FaGamepad} />
        <DashboardCard label="Games played" value={total.gamesPlayed} />
        <DashboardCard label="Betting volume" value={formatCurrency(total.wagered)} icon={FaCoins} />
        <DashboardCard
          label="Net"
          value={formatSigned(total.net)}
          icon={total.net >= 0 ? FaArrowTrendUp : FaArrowTrendDown}
          tone={total.net > 0 ? 'win' : total.net < 0 ? 'loss' : 'default'}
        />
      </div>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-400">Player Comparison</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {playerStats.map((s) => (
            <PlayerStats key={s.playerId} stats={s} highlight={s.playerId === currentPlayerId} />
          ))}
        </div>
        {best ? (
          <p className="mt-2 text-sm text-slate-400">
            Best-performing player: <span className="text-win">{best.displayName}</span> (
            {formatSigned(best.net)})
          </p>
        ) : null}
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-400">
          Match-by-match breakdown
        </h2>
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-surface-border bg-surface-card p-6 text-center text-sm text-slate-500">
            No matches match the current filters.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-surface-border">
            <table className="w-full text-sm">
              <thead className="bg-surface-raised text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-2">Match</th>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2 text-right">{players[0]?.display_name || 'P1'}</th>
                  <th className="px-3 py-2 text-right">{players[1]?.display_name || 'P2'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {filtered.map((m) => {
                  const { perPlayer: pp } = computeMatchFinances(m)
                  const a = players[0] ? pp[players[0].id]?.net || 0 : 0
                  const b = players[1] ? pp[players[1].id]?.net || 0 : 0
                  return (
                    <tr key={m.id} className="bg-surface-card">
                      <td className="px-3 py-2 text-white">{m.title}</td>
                      <td className="px-3 py-2 text-slate-500">{formatDate(m.created_at)}</td>
                      <td className={`px-3 py-2 text-right ${a > 0 ? 'text-win' : a < 0 ? 'text-loss' : 'text-slate-400'}`}>
                        {formatSigned(a)}
                      </td>
                      <td className={`px-3 py-2 text-right ${b > 0 ? 'text-win' : b < 0 ? 'text-loss' : 'text-slate-400'}`}>
                        {formatSigned(b)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}