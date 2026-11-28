import { supabase } from './supabase'

export async function setSelection(matchId, team) {
  const { error } = await supabase.rpc('set_selection', {
    p_match_id: matchId,
    p_team: team,
  })
  if (error) throw error
}