import { Link } from 'react-router-dom'
import {
  FaGamepad,
  FaListCheck,
  FaCircleCheck,
  FaBoxArchive,
  FaCoins,
  FaArrowTrendUp,
  FaArrowTrendDown,
  FaTrophy,
} from 'react-icons/fa6'
import { useApp } from '../context/AppContext'
import DashboardCard from '../components/DashboardCard'
import PlayerStats from '../components/PlayerStats'
import { formatCurrency, formatSigned, formatDate } from '../utils/formatCurrency'
import { seriesScore } from '../utils/seriesCalculations'

export default function Dashboard() {
  const { statistics, matches, currentPlayerId } = useApp()

  const totals = statistics?.totals || {
    totalMatches: 0,
    upcoming: 0,
    completed: 0,
    archived: 0,
    gamesPlayed: 0,
    wagered: 0,
    payout: 0,
    net: 0,
  }
  const playerStats = statistics?.playerStats || []

  const recent = matches
    .filter((m) => m.completion_type === 'completed')
    .slice(0, 5)

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6">
      <div>
        <h1 className="text-xl font-bold text-white">Dashboard</h1>
        <p className="text-sm text-slate-500">Shared overview for both players.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <DashboardCard label="Total matches" value={totals.totalMatches} icon={FaGamepad} />
        <DashboardCard label="Upcoming" value={totals.upcoming} icon={FaListCheck} tone="upcoming" />
        <DashboardCard label="Completed" value={totals.completed} icon={FaCircleCheck} tone="win" />
        <DashboardCard label="Archived" value={totals.archived} icon={FaBoxArchive} />
        <DashboardCard label="Games played" value={totals.gamesPlayed} icon={FaGamepad} />
        <DashboardCard label="Total wagered" value={formatCurrency(totals.wagered)} icon={FaCoins} />
        <DashboardCard label="Total payouts" value={formatCurrency(totals.payout)} icon={FaArrowTrendUp} />
        <DashboardCard
          label="Overall net"
          value={formatSigned(totals.net)}
          icon={totals.net >= 0 ? FaArrowTrendUp : FaArrowTrendDown}
          tone={totals.net > 0 ? 'win' : totals.net < 0 ? 'loss' : 'default'}
        />
      </div>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-400">Player Comparison</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {playerStats.map((s) => (
            <PlayerStats key={s.playerId} stats={s} highlight={s.playerId === currentPlayerId} />
          ))}
        </div>
        {playerStats.length === 2 ? (
          <div className="mt-3 rounded-xl border border-surface-border bg-surface-card p-4 text-sm">
            <div className="flex items-center gap-2 text-slate-300">
              <FaTrophy className="text-pending" />
              <span className="font-medium">Head-to-head</span>
            </div>
            <p className="mt-1 text-slate-400">
              {playerStats[0].displayName} {formatSigned(playerStats[0].net)} · {playerStats[1].displayName}{' '}
              {formatSigned(playerStats[1].net)} —{' '}
              <span className="text-white">
                {playerStats[0].net === playerStats[1].net
                  ? 'All square'
                  : `${(playerStats[0].net > playerStats[1].net ? playerStats[0] : playerStats[1]).displayName} leads`}
              </span>
            </p>
          </div>
        ) : null}
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-400">Recent Completed</h2>
        {recent.length === 0 ? (
          <div className="rounded-xl border border-dashed border-surface-border bg-surface-card p-6 text-center text-sm text-slate-500">
            No completed series yet.
          </div>
        ) : (
          <ul className="space-y-2">
            {recent.map((m) => {
              const score = seriesScore(m)
              return (
                <li key={m.id}>
                  <Link
                    to={`/match/${m.id}`}
                    className="flex items-center justify-between rounded-lg border border-surface-border bg-surface-card px-4 py-3 transition hover:border-accent/50"
                  >
                    <div>
                      <p className="font-medium text-white">{m.title}</p>
                      <p className="text-xs text-slate-500">
                        {m.series_format} · {formatDate(m.completed_at)}
                      </p>
                    </div>
                    <span className="rounded-md bg-win/15 px-2 py-1 text-sm font-semibold text-win">
                      {score[m.team_a]} – {score[m.team_b]}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}