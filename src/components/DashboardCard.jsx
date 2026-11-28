export default function DashboardCard({ label, value, icon: Icon, tone = 'default', hint }) {
  const toneClass = {
    default: 'text-white',
    win: 'text-win',
    loss: 'text-loss',
    pending: 'text-pending',
    upcoming: 'text-upcoming',
    accent: 'text-accent',
  }[tone]

  return (
    <div className="rounded-xl border border-surface-border bg-surface-card p-4">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
        {Icon ? <Icon className={`text-sm ${toneClass}`} /> : null}
      </div>
      <p className={`mt-2 text-2xl font-bold ${toneClass}`}>{value}</p>
      {hint ? <p className="mt-1 text-[11px] text-slate-500">{hint}</p> : null}
    </div>
  )
}