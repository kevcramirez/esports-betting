/**
 * Supabase Client Configuration
 *
 * Creates and exports a single Supabase client instance used by every service
 * (auth, matches, selections, games, statistics).
 *
 * Environment Variables Required:
 * - VITE_SUPABASE_URL: Your Supabase project URL
 * - VITE_SUPABASE_PUBLISHABLE_KEY: Your Supabase publishable (public) key
 *
 * Note: Vite only exposes variables prefixed with VITE_ to the client.
 * The service_role (secret) key should NEVER be used in frontend code.
 */

import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);

if (!isSupabaseConfigured) {
  console.warn(
    "Supabase credentials not found. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in your .env file. " +
      "The UI will load but all data operations will fail until configured."
  );
}

// Fall back to placeholders so createClient never throws at import time; the
// app still renders (login screen) and surfaces a clear error on first request.
export const supabase = createClient(
  supabaseUrl || "https://placeholder.supabase.co",
  supabasePublishableKey || "public-publishable-key"
);