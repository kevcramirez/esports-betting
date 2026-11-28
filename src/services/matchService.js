import { supabase } from './supabase'

const MATCH_SELECT = `
  *,
  match_selections (*),
  games (
    *,
    game_settlements (*)
  )
`

export async function fetchMatches() {
  const { data, error } = await supabase
    .from('matches')
    .select(MATCH_SELECT)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data || []
}

export async function fetchMatch(id) {
  const { data, error } = await supabase
    .from('matches')
    .select(MATCH_SELECT)
    .eq('id', id)
    .single()
  if (error) throw error
  return data
}

export async function createMatch({ title, teamA, teamB, seriesFormat, betAmount, payoutMultiplier, createdBy }) {
  const { data, error } = await supabase.rpc('create_match', {
    p_title: title,
    p_team_a: teamA,
    p_team_b: teamB,
    p_series_format: seriesFormat,
    p_bet_amount: betAmount,
    p_payout_multiplier: payoutMultiplier,
    p_created_by: createdBy,
  })
  if (error) throw error
  return data
}

export async function updateMatch({ id, title, teamA, teamB, seriesFormat, betAmount, payoutMultiplier }) {
  const { error } = await supabase.rpc('update_match', {
    p_match_id: id,
    p_title: title,
    p_team_a: teamA,
    p_team_b: teamB,
    p_series_format: seriesFormat,
    p_bet_amount: betAmount,
    p_payout_multiplier: payoutMultiplier,
  })
  if (error) throw error
}

export async function setMatchStatus(id, status) {
  const { error } = await supabase.rpc('set_match_status', {
    p_match_id: id,
    p_status: status,
  })
  if (error) throw error
}

export async function deleteMatch(id) {
  const { error } = await supabase.rpc('delete_match', { p_match_id: id })
  if (error) throw error
}

export async function setNextFirstPick(playerId) {
  const { error } = await supabase.rpc('set_next_first_pick', { p_player_id: playerId })
  if (error) throw error
}

export async function resetAll(matches, firstPlayerId) {
  // Delete every match (cascades selections/games/settlements) using the
  // existing delete_match function, then reset the rotation to Player 1.
  for (const m of matches) {
    const { error } = await supabase.rpc('delete_match', { p_match_id: m.id })
    if (error) throw error
  }
  if (firstPlayerId) {
    const { error } = await supabase.rpc('set_next_first_pick', { p_player_id: firstPlayerId })
    if (error) throw error
  }
}

/**
 * Subscribe to realtime changes on every mutation table. Any change triggers
 * `onChange`; the caller decides to re-fetch authoritative state (debounced).
 */
export function subscribeToMatches(onChange) {
  const channel = supabase
    .channel('matches-realtime')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'matches' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'match_selections' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'games' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'game_settlements' }, onChange)
    .subscribe()

  return () => {
    supabase.removeChannel(channel)
  }
}