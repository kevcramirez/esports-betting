import { aggregateFinances, winPercentage } from '../utils/bettingCalculations'

/**
 * Derive all statistics from the current matches array (single source of truth).
 * Nothing here is persisted; everything is recomputed from game settlements.
 */
export function computeStatistics(matches, players) {
  const upcoming = matches.filter((m) => m.status === 'upcoming')
  const done = matches.filter((m) => m.status === 'done')
  const completed = done.filter((m) => m.completion_type === 'completed')
  const archived = done.filter((m) => m.completion_type === 'archived')

  const { total, perPlayer } = aggregateFinances(matches)

  const playerStats = players.map((p) => {
    const s = perPlayer[p.id] || { wagered: 0, payout: 0, net: 0, correct: 0, incorrect: 0, wins: 0, losses: 0 }
    return {
      playerId: p.id,
      displayName: p.display_name,
      correct: s.correct,
      incorrect: s.incorrect,
      wagered: s.wagered,
      payout: s.payout,
      net: s.net,
      winPct: winPercentage(s.correct, s.incorrect),
    }
  })

  return {
    totals: {
      totalMatches: matches.length,
      upcoming: upcoming.length,
      completed: completed.length,
      archived: archived.length,
      gamesPlayed: total.gamesPlayed,
      wagered: total.wagered,
      payout: total.payout,
      net: total.net,
    },
    playerStats,
  }
}