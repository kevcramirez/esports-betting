import { supabase } from './supabase'

export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data.user
}

export async function signOut() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

export async function getSession() {
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  return data.session
}

export function onAuthStateChange(callback) {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session)
  })
  return () => data.subscription.unsubscribe()
}

export async function fetchPlayers() {
  const { data, error } = await supabase
    .from('players')
    .select('id, auth_user_id, display_name, created_at')
    .order('created_at', { ascending: true })
  if (error) throw error
  return data || []
}

export async function ensureMyPlayer() {
  const { data, error } = await supabase.rpc('ensure_my_player')
  if (error) throw error
  return data
}