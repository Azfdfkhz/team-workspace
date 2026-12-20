import { sanitizePrefs } from './apply';
import { DEFAULT_PREFS, type ThemePrefs } from './types';

/** Baca preferensi milik pengguna sendiri (RLS membatasi ke baris sendiri). Gagal/tabel belum ada = bawaan Sage. */
export async function loadPrefs(sb: any, userId: string): Promise<ThemePrefs> {
  try {
    const { data, error } = await sb.from('user_appearance').select('prefs').eq('user_id', userId).maybeSingle();
    if (error || !data) return DEFAULT_PREFS;
    return sanitizePrefs(data.prefs);
  } catch { return DEFAULT_PREFS; }
}
