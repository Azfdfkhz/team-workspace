'use server';
import { createClient } from '@/lib/supabase/server';
import { sanitizePrefs } from '@/lib/theme/apply';

/** Simpan preferensi tampilan milik pengguna yang sedang masuk. Nilai dibersihkan di sini dan divalidasi lagi oleh set_appearance. */
export async function simpanTampilan(raw: unknown): Promise<{ ok: boolean }> {
  const { error } = await createClient().rpc('set_appearance', { p_prefs: sanitizePrefs(raw) });
  return { ok: !error };
}
