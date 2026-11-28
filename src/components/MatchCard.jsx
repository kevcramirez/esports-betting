import { Link } from 'react-router-dom'
import { FaChevronRight } from 'react-icons/fa6'
import { formatCurrency } from '../utils/formatCurrency'
import { seriesScore, gamesPlayed, gamesNeeded } from '../utils/seriesCalculations'

function StatusBadge({ match }) {
  if (match.status === 'upcoming') {
    return <span className="rounded-full bg-upcoming/15 px-2 py-0.5 text-[10px] font-medium text-upcoming">Upcoming</span>
  }
  if (match.completion_type === 'completed') {
    return <span className="rounded-full bg-win/15 px-2 py-0.5 text-[10px] font-medium text-win">Completed</span>
  }
  return <span className="rounded-full bg-surface-border px-2 py-0.5 text-[10px] font-medium text-slate-400">Archived</span>
}

export default function MatchCard({ match, players }) {
  const firstPicker = players.find((p) => p.id === match.first_pick_player_id)
  const score = seriesScore(match)
  const played = gamesPlayed(match)
  const total = gamesNeeded(match.series_format)

  const selectionFor = (playerId) =>
    (match.match_selections || []).find((s) => s.player_id === playerId)?.selected_team || '—'

  return (
    <Link
      to={`/match/${match.id}`}
      className="group block rounded-xl border border-surface-border bg-surface-card p-4 transition hover:border-accent/50"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold text-white group-hover:text-accent">{match.title}</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            {match.series_format} · {formatCurrency(match.bet_amount)}/game · {match.payout_multiplier}×
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge match={match} />
          <FaChevronRight className="text-slate-600 group-hover:text-accent" />
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-lg bg-surface-raised px-3 py-2">
          <p className="text-slate-500">First pick</p>
          <p className="font-medium text-slate-200">{firstPicker?.display_name || '—'}</p>
        </div>
        <div className="rounded-lg bg-surface-raised px-3 py-2">
          <p className="text-slate-500">Series</p>
          <p className="font-medium text-slate-200">
            {score[match.team_a]} – {score[match.team_b]}
            <span className="ml-1 text-slate-500">({played}/{total})</span>
          </p>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-400">
        {players.map((p) => (
          <span key={p.id}>
            {p.display_name}: <span className="text-slate-200">{selectionFor(p.id)}</span>
          </span>
        ))}
      </div>
    </Link>
  )
}