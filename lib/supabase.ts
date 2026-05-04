import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// Lazy singleton — created on first use, not at module load time.
// This avoids build-time failures when env vars are not yet present.
let _client: SupabaseClient | null = null

export function getSupabase(): SupabaseClient {
  if (!_client) {
    const url = process.env.SUPABASE_URL
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY

    if (!url || !key) {
      throw new Error(
        'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables. ' +
        'Set them in your .env.local (dev) or Vercel/Render dashboard (prod).'
      )
    }

    _client = createClient(url, key, {
      auth: {
        persistSession: false,  // server-side: no session storage needed
        autoRefreshToken: false,
      },
    })
  }
  return _client
}

// Bucket name used for all audio uploads and SRT outputs.
export const STORAGE_BUCKET = process.env.STORAGE_BUCKET_NAME ?? 'murotal-audio'
