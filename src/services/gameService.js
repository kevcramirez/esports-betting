import { supabase } from './supabase'

export async function recordGameResult(matchId, gameNumber, winningTeam) {
  const { error } = await supabase.rpc('record_game_result', {
    p_match_id: matchId,
    p_game_number: gameNumber,
    p_winning_team: winningTeam,
  })
  if (error) throw error
}

export async function correctGameResult(gameId, newWinningTeam) {
  const { error } = await supabase.rpc('correct_game_result', {
    p_game_id: gameId,
    p_new_winning_team: newWinningTeam,
  })
  if (error) throw error
}

export async function voidGame(gameId) {
  const { error } = await supabase.rpc('void_game', { p_game_id: gameId })
  if (error) throw error
}