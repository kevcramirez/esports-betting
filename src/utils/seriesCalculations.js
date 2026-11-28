export const SERIES_GAMES = { Bo1: 1, Bo3: 3, Bo5: 5 }
export const SERIES_WINS = { Bo1: 1, Bo3: 2, Bo5: 3 }

export function gamesNeeded(seriesFormat) {
  return SERIES_GAMES[seriesFormat] || 1
}

export function winsNeeded(seriesFormat) {
  return SERIES_WINS[seriesFormat] || 1
}

export function settledGames(match) {
  return (match.games || []).filter((g) => g.status === 'settled')
}

export function seriesScore(match) {
  const score = { [match.team_a]: 0, [match.team_b]: 0 }
  for (const g of settledGames(match)) {
    if (g.winning_team in score) score[g.winning_team] += 1
  }
  return score
}

export function isSeriesComplete(match) {
  const needed = winsNeeded(match.series_format)
  const score = seriesScore(match)
  return score[match.team_a] >= needed || score[match.team_b] >= needed
}

export function nextPendingGame(match) {
  const games = [...(match.games || [])].sort((a, b) => a.game_number - b.game_number)
  return games.find((g) => g.status === 'pending') || null
}

export function gamesPlayed(match) {
  return settledGames(match).length
}