import type { Session } from '@supabase/supabase-js';
export const sessionOut = (s: Session) => ({
  access_token: s.access_token, refresh_token: s.refresh_token,
  expires_at: s.expires_at ?? Math.floor(Date.now() / 1000) + (s.expires_in ?? 3600),
  user: { id: s.user.id, email: s.user.email ?? '' },
});

/** Map GoTrue errors to specific, user-facing messages (so login failures are diagnosable). */
export function authFail(error: { message?: string; code?: string; status?: number } | null, fallback: string) {
  const c = error?.code ?? ''; const m = error?.message ?? '';
  if (c === 'invalid_credentials' || /invalid login credentials/i.test(m))
    return { status: 401, text: 'Email atau password salah. Jika akun dibuat lewat Google/tautan email, akun itu belum punya password: gunakan kode OTP.' };
  if (c === 'email_not_confirmed' || /not confirmed/i.test(m)) return { status: 401, text: 'Email belum dikonfirmasi. Buka email konfirmasi dari Supabase lebih dulu.' };
  if (c === 'otp_disabled' || /signups not allowed/i.test(m)) return { status: 422, text: 'Email ini belum terdaftar di Supabase Auth. Login sekali lewat website agar akun dibuat.' };
  if (/rate limit|too many|over_email_send_rate_limit|over_request_rate_limit/i.test(c + m) || error?.status === 429)
    return { status: 429, text: 'Terlalu banyak permintaan email/login. Tunggu beberapa menit lalu coba lagi.' };
  if (c === 'otp_expired' || /expired|invalid/i.test(m)) return { status: 401, text: 'Kode salah atau sudah kedaluwarsa. Minta kode baru.' };
  console.error('[desktop-auth]', c, m);
  return { status: 400, text: `${fallback}${m ? ` (${m})` : ''}` };
}
