import { formatCurrency, formatSigned } from '../utils/formatCurrency'

export default function PlayerStats({ stats, highlight }) {
  if (!stats) return null
  const netTone = stats.net > 0 ? 'text-win' : stats.net < 0 ? 'text-loss' : 'text-slate-300'

  return (
    <div
      className={`rounded-xl border bg-surface-card p-4 ${
        highlight ? 'border-accent/60' : 'border-surface-border'
      }`}
    >
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-white">{stats.displayName}</h3>
        {highlight ? (
          <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-medium text-accent">
            You
          </span>
        ) : null}
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        <div>
          <dt className="text-slate-500">Correct</dt>
          <dd className="font-medium text-win">{stats.correct}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Incorrect</dt>
          <dd className="font-medium text-loss">{stats.incorrect}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Wagered</dt>
          <dd className="font-medium text-slate-200">{formatCurrency(stats.wagered)}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Payout</dt>
          <dd className="font-medium text-slate-200">{formatCurrency(stats.payout)}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Win %</dt>
          <dd className="font-medium text-slate-200">{stats.winPct.toFixed(1)}%</dd>
        </div>
        <div>
          <dt className="text-slate-500">Net</dt>
          <dd className={`font-semibold ${netTone}`}>{formatSigned(stats.net)}</dd>
        </div>
      </dl>
    </div>
  )
}