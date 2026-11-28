import { settledGames } from './seriesCalculations'

function emptyPlayer() {
  return { wagered: 0, payout: 0, net: 0, correct: 0, incorrect: 0, wins: 0, losses: 0 }
}

/**
 * Compute per-player finances for a single match from the authoritative
 * per-game settlement rows. Only settled games contribute; pending/voided
 * games are ignored so nothing is double counted or pre-settled.
 */
export function computeMatchFinances(match) {
  const perPlayer = {}
  const ensure = (id) => (perPlayer[id] ||= emptyPlayer())

  for (const s of match.match_selections || []) ensure(s.player_id)

  let gamesPlayed = 0
  for (const g of settledGames(match)) {
    gamesPlayed += 1
    for (const st of g.game_settlements || []) {
      const p = ensure(st.player_id)
      p.wagered += Number(st.stake) || 0
      p.payout += Number(st.payout) || 0
      p.net += Number(st.net_profit_loss) || 0
    }
    for (const s of match.match_selections || []) {
      const p = ensure(s.player_id)
      if (s.selected_team === g.winning_team) {
        p.correct += 1
        p.wins += 1
      } else {
        p.incorrect += 1
        p.losses += 1
      }
    }
  }

  return { perPlayer, gamesPlayed }
}

/**
 * Aggregate finances across a set of matches (already filtered by the caller).
 * Each match contributes exactly once, so completed/archived are never counted
 * twice.
 */
export function aggregateFinances(matches) {
  const total = { wagered: 0, payout: 0, net: 0, correct: 0, incorrect: 0, gamesPlayed: 0 }
  const perPlayer = {}

  for (const m of matches) {
    const { perPlayer: pp, gamesPlayed } = computeMatchFinances(m)
    total.gamesPlayed += gamesPlayed
    for (const [id, v] of Object.entries(pp)) {
      const t = (perPlayer[id] ||= emptyPlayer())
      t.wagered += v.wagered
      t.payout += v.payout
      t.net += v.net
      t.correct += v.correct
      t.incorrect += v.incorrect
      t.wins += v.wins
      t.losses += v.losses
      total.wagered += v.wagered
      total.payout += v.payout
      total.net += v.net
      total.correct += v.correct
      total.incorrect += v.incorrect
    }
  }

  return { total, perPlayer }
}

export function winPercentage(correct, incorrect) {
  const denom = correct + incorrect
  if (denom === 0) return 0
  return (correct / denom) * 100
}