import { createClient } from '@supabase/supabase-js';

/** Klien service role: MELEWATI RLS. Hanya untuk kode server, dan hanya setelah hak pengguna sudah diperiksa. */
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error('SUPABASE_SERVICE_ROLE_KEY belum diisi di server.');
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
