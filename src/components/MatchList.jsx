import MatchCard from './MatchCard'

export default function MatchList({ matches, players, emptyMessage }) {
  if (!matches || matches.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-surface-border bg-surface-card p-10 text-center text-sm text-slate-500">
        {emptyMessage || 'No matches here yet.'}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {matches.map((m) => (
        <MatchCard key={m.id} match={m} players={players} />
      ))}
    </div>
  )
}