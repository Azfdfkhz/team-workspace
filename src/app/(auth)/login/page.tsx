'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { safeNext } from '@/lib/safe-next';
import HeroArt from '@/components/HeroArt';
import Icon from '@/components/Icon';

type Tab = 'masuk' | 'daftar';
type Via = 'password' | 'kode';

/** Pesan galat Supabase (Inggris) -> kalimat yang jelas untuk pengguna. */
function pesan(m: string): string {
  if (/invalid login credentials/i.test(m)) return 'Email atau password salah. Periksa lagi, atau pilih “Masuk dengan kode lewat email”.';
  if (/email not confirmed/i.test(m)) return 'Email Anda belum dikonfirmasi. Buka inbox (atau folder Spam) dan klik tautan konfirmasi.';
  if (/already registered|already been registered/i.test(m)) return 'Email ini sudah terdaftar. Buka tab “Masuk” untuk masuk.';
  if (/rate limit|too many|security purposes/i.test(m)) return 'Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.';
  if (/password should be at least|weak password/i.test(m)) return 'Password terlalu pendek atau mudah ditebak. Pakai minimal 6 karakter.';
  if (/token has expired|otp.*(expired|invalid)|invalid.*otp/i.test(m)) return 'Kode salah atau sudah kedaluwarsa. Minta kode baru lalu coba lagi.';
  if (/invalid email|unable to validate email/i.test(m)) return 'Format email tidak benar. Contoh: nama@email.com';
  if (/signups? not allowed|signup is disabled/i.test(m)) return 'Pendaftaran akun baru sedang ditutup. Minta undangan dari Leader.';
  if (/failed to fetch|network/i.test(m)) return 'Tidak bisa terhubung. Periksa koneksi internet lalu coba lagi.';
  return m;
}

const GoogleLogo = () => (
  <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden>
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
  </svg>
);

const FIELD = 'input min-h-12 text-base';
const LABEL = 'mb-1.5 block text-sm font-semibold text-ink';

export default function Login() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('masuk');
  const [via, setVia] = useState<Via>('password');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [lihat, setLihat] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlError = params.get('error');
    if (urlError) setErr(pesan(urlError));
    if (params.get('mode') === 'daftar') setTab('daftar');
  }, []);

  const getNext = () => (typeof window !== 'undefined' ? safeNext(new URLSearchParams(window.location.search).get('next'), window.location.origin) : '/');
  const redirectTo = () => `${window.location.origin}/auth/callback?next=${encodeURIComponent(getNext())}`;
  const reset = () => { setErr(''); setInfo(''); };
  const ganti = (t: Tab) => { setTab(t); setVia('password'); setOtpSent(false); setOtpCode(''); setPassword(''); setPassword2(''); setLihat(false); reset(); };
  const selesai = () => { router.push(getNext()); router.refresh(); };

  const google = async () => {
    reset(); setLoading(true);
    const { error } = await createClient().auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirectTo() } });
    if (error) { setErr(pesan(error.message)); setLoading(false); }
  };

  const sendOtp = async (e: React.FormEvent) => {
    e.preventDefault(); reset(); setLoading(true);
    const { error } = await createClient().auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: redirectTo() } });
    setLoading(false);
    if (error) { setErr(pesan(error.message)); return; }
    setOtpSent(true);
    setInfo(`Kode dan tautan masuk sudah dikirim ke ${email.trim()}.`);
  };

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault(); reset(); setLoading(true);
    const { error } = await createClient().auth.verifyOtp({ email: email.trim(), token: otpCode.trim(), type: 'email' });
    setLoading(false);
    if (error) { setErr(pesan(error.message)); return; }
    selesai();
  };

  const submitPassword = async (e: React.FormEvent) => {
    e.preventDefault(); reset();
    const daftar = tab === 'daftar';
    if (daftar && password !== password2) { setErr('Password dan konfirmasi password tidak sama.'); return; }
    setLoading(true);
    const sb = createClient();
    if (daftar) {
      const { data, error } = await sb.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: redirectTo() } });
      setLoading(false);
      if (error) { setErr(pesan(error.message)); return; }
      if (data.user && data.user.identities?.length === 0) { setErr(pesan('User already registered')); return; }   // email sudah terdaftar (Supabase tidak mengirim galat)
      if (data.session) { selesai(); return; }
      setInfo(`Akun dibuat. Kami mengirim email konfirmasi ke ${email.trim()}. Klik tautan di email itu, lalu kembali ke sini untuk masuk.`);
      return;
    }
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    setLoading(false);
    if (error) { setErr(pesan(error.message)); return; }
    selesai();
  };

  const daftar = tab === 'daftar';
  const emailField = (id: string) => (
    <div>
      <label className={LABEL} htmlFor={id}>Email</label>
      <input id={id} type="email" autoComplete="email" required className={FIELD} placeholder="nama@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
    </div>
  );
  const passwordField = (id: string, label: string, value: string, set: (v: string) => void, auto: string, hint?: string) => (
    <div>
      <label className={LABEL} htmlFor={id}>{label}</label>
      <div className="relative">
        <input id={id} type={lihat ? 'text' : 'password'} autoComplete={auto} required minLength={6} className={`${FIELD} pr-24`} placeholder="Minimal 6 karakter" value={value} onChange={(e) => set(e.target.value)} />
        <button type="button" onClick={() => setLihat(!lihat)} aria-pressed={lihat} className="absolute right-2 top-1/2 h-9 -translate-y-1/2 rounded-lg px-3 text-sm font-semibold text-primary-dark hover:bg-sunken">
          {lihat ? 'Sembunyikan' : 'Tampilkan'}
        </button>
      </div>
      {hint && <p className="mt-1.5 text-sm text-muted">{hint}</p>}
    </div>
  );
  const submitBtn = (text: string, busy: string) => (
    <button className="btn btn-primary min-h-12 w-full text-base font-semibold" disabled={loading} aria-busy={loading}>{loading ? busy : text}</button>
  );

  return (
    <main className="grid min-h-screen bg-canvas lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      {/* Panel merek: hanya di layar lebar */}
      <aside className="relative hidden overflow-hidden bg-hero-a lg:flex lg:flex-col lg:justify-between lg:p-12" aria-hidden>
        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-deep text-2xl font-bold text-on-primary">T</span>
            <span className="text-xl font-bold text-ink">Team Workspace</span>
          </div>
          <h2 className="mt-14 max-w-md text-4xl font-bold leading-tight tracking-tight text-ink">Semua tugas tim, dalam satu tempat.</h2>
          <ul className="mt-8 space-y-4 text-lg text-ink">
            {['Bagi tugas dan pantau progresnya', 'Dokumen dan Spreadsheet tersinkron otomatis', 'Catat waktu kerja dengan Timer Focus'].map((t) => (
              <li key={t} className="flex items-start gap-3"><span className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-deep text-on-primary"><Icon name="check" className="h-3.5 w-3.5" /></span>{t}</li>))}
          </ul>
        </div>
        <HeroArt variant="wide" className="pointer-events-none absolute inset-x-0 bottom-0 h-72 w-full" />
      </aside>

      <section className="flex items-center justify-center px-4 py-8 sm:px-8">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center lg:hidden">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-deep text-3xl font-bold text-on-primary shadow">T</div>
            <p className="text-lg font-bold text-ink">Team Workspace</p>
          </div>

          <div>
            <h1 className="text-[28px] font-bold leading-tight text-ink">{daftar ? 'Buat akun baru' : 'Masuk ke akun Anda'}</h1>
            <p className="mt-1.5 text-base text-muted">{daftar ? 'Isi data di bawah. Hanya butuh satu menit.' : 'Selamat datang kembali. Masuk untuk melanjutkan.'}</p>
          </div>

          {/* Pilihan utama: Masuk atau Daftar */}
          <div role="tablist" aria-label="Masuk atau daftar" className="grid grid-cols-2 gap-1 rounded-2xl border border-line bg-surface p-1.5">
            {([['masuk', 'Masuk'], ['daftar', 'Daftar']] as const).map(([k, l]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => ganti(k)}
                className={`min-h-11 rounded-xl text-base font-semibold transition-colors ${tab === k ? 'bg-primary-deep text-on-primary border border-line' : 'text-ink/70 hover:bg-sunken hover:text-ink'}`}>{l}</button>))}
          </div>

          {err && <div role="alert" className="banner banner-bad text-sm leading-6">{err}</div>}
          {info && <div role="status" className="banner banner-ok text-sm leading-6">{info}</div>}

          <button type="button" onClick={google} disabled={loading} aria-busy={loading}
            className="btn min-h-12 w-full gap-3 border-line-strong text-base font-semibold">
            <GoogleLogo />{daftar ? 'Daftar dengan Google' : 'Masuk dengan Google'}
          </button>

          <div className="flex items-center gap-3 text-sm text-muted" aria-hidden>
            <span className="h-px flex-1 bg-line-strong" />atau pakai email<span className="h-px flex-1 bg-line-strong" />
          </div>

          {via === 'kode' && !daftar ? (
            !otpSent ? (
              <form onSubmit={sendOtp} className="card space-y-4 !p-6">
                <p className="text-sm leading-6 text-muted">Kami kirim kode 6 digit ke email Anda. Tidak perlu password.</p>
                {emailField('email-otp')}
                {submitBtn('Kirim kode ke email', 'Mengirim…')}
              </form>
            ) : (
              <form onSubmit={verifyOtp} className="card space-y-4 !p-6">
                <ol className="space-y-1.5 text-sm leading-6 text-ink">
                  <li><b>1.</b> Buka email di <b className="break-all">{email}</b> (cek juga folder Spam).</li>
                  <li><b>2.</b> Masukkan kode 6 digit dari email itu di bawah, atau klik tautan di dalamnya.</li>
                </ol>
                <div>
                  <label className={LABEL} htmlFor="otp">Kode 6 digit</label>
                  <input id="otp" type="text" inputMode="numeric" autoComplete="one-time-code" required className={`${FIELD} text-center font-mono text-xl tracking-[0.4em]`} placeholder="123456" value={otpCode} onChange={(e) => setOtpCode(e.target.value)} />
                </div>
                {submitBtn('Masuk', 'Memverifikasi…')}
                <div className="flex items-center justify-between text-sm">
                  <button type="button" className="min-h-10 font-semibold text-primary-dark hover:underline disabled:opacity-40" disabled={loading} onClick={sendOtp}>Kirim ulang kode</button>
                  <button type="button" className="min-h-10 text-ink/70 hover:text-ink hover:underline" onClick={() => { setOtpSent(false); setOtpCode(''); reset(); }}>Ganti email</button>
                </div>
              </form>
            )
          ) : (
            <form onSubmit={submitPassword} className="card space-y-4 !p-6">
              {emailField('email-pw')}
              {passwordField('pw', 'Password', password, setPassword, daftar ? 'new-password' : 'current-password')}
              {daftar && passwordField('pw2', 'Ulangi password', password2, setPassword2, 'new-password', 'Ketik password yang sama sekali lagi.')}
              {submitBtn(daftar ? 'Buat akun' : 'Masuk', 'Memproses…')}
            </form>
          )}

          <div className="space-y-2 text-center text-sm text-ink/80">
            {!daftar && (via === 'password'
              ? <p>Lupa password atau tidak mau pakai password? <button type="button" className="font-semibold text-primary-dark hover:underline" onClick={() => { setVia('kode'); setOtpSent(false); reset(); }}>Masuk dengan kode lewat email</button></p>
              : <p><button type="button" className="font-semibold text-primary-dark hover:underline" onClick={() => { setVia('password'); setOtpSent(false); reset(); }}>← Kembali masuk dengan password</button></p>)}
            <p>{daftar ? 'Sudah punya akun?' : 'Belum punya akun?'}{' '}
              <button type="button" className="font-semibold text-primary-dark hover:underline" onClick={() => ganti(daftar ? 'masuk' : 'daftar')}>{daftar ? 'Masuk di sini' : 'Daftar sekarang'}</button></p>
          </div>
        </div>
      </section>
    </main>
  );
}
