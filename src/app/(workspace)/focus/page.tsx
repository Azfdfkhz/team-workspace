import Link from 'next/link';
import { requireMember } from '@/lib/auth/session';
import { ErrorBanner } from '@/components/ui';
import Icon from '@/components/Icon';
import FokusKartu, { type TugasPilihan } from '@/components/waktu/FokusKartu';
import { CatatanSesi, DaftarPeriksa, TargetHarian } from '@/components/waktu/FokusKlien';
import { ambilTimer, cekTugas, sesiRentang, sesiTerakhir, sesiTerbuka, type Kandidat } from '@/lib/waktu-data';
import { DURASI_BLOK, TARGET_HARIAN_DETIK, batasIso, blokSelesai, blokValid, detik, jam, jamMenit, jenisBlok, sisaBlok } from '@/lib/waktu';
import { DAYS_ID, MONTHS_ID, todayKey, wibKey } from '@/lib/datetime';

const URUT = ['in_progress', 'revision', 'todo', 'not_started'];
const H2 = 'font-serif text-[28px] font-normal leading-[34px] tracking-[-0.01em] text-ink';

/** Fokus (desain Phase 05) — satu tugas dalam satu waktu. Blok hitung-mundur 25/5/15 menit; waktu tetap dicatat per sesi dan bisa dijeda kapan pun. */
export default async function Focus({ searchParams }: { searchParams: { error?: string; mode?: string; task?: string } }) {
  const { sb, user } = await requireMember();
  const { data, error } = await sb.from('task_assignees')
    .select('tasks!inner(id,title,status,archived_at,project_id,projects(name))').eq('user_id', user.id);
  if (error) throw new Error(`Gagal membaca tugas: ${error.message}`);
  const tugas: TugasPilihan[] = ((data ?? []) as any[]).map((r: any) => r.tasks).filter((t: any) => t && !t.archived_at && URUT.includes(t.status))
    .sort((a: any, b: any) => URUT.indexOf(a.status) - URUT.indexOf(b.status))
    .map((t: any) => ({ id: t.id as string, judul: t.title as string, projectId: (t.project_id ?? null) as string | null,
      project: ((Array.isArray(t.projects) ? t.projects[0]?.name : t.projects?.name) ?? null) as string | null }));
  const kandidat: Kandidat[] = tugas.map(({ id, judul, project }) => ({ id, judul, project }));
  const hari = todayKey(); const { dariIso, sampaiIso } = batasIso(hari, hari);
  const [timer, terbuka, terakhir, sesiHariIni] = await Promise.all([ambilTimer(sb, kandidat), sesiTerbuka(sb), sesiTerakhir(sb), sesiRentang(sb, dariIso, sampaiIso)]);

  // Tugas yang ditampilkan: yang sedang berjalan; bila diam → pilihan lewat ?task=, lalu saran timer (tugas dijeda / prioritas tertinggi).
  const pilihan = tugas.find((t) => t.id === searchParams.task);
  const dasar: TugasPilihan | null = terbuka
    ? (tugas.find((t) => t.id === terbuka.task_id) ?? { id: terbuka.task_id, judul: terbuka.task_title ?? 'Tugas', project: terbuka.project_name ?? null, projectId: terbuka.project_id ?? null })
    : (pilihan ?? (timer.tugas ? (tugas.find((t) => t.id === timer.tugas!.id) ?? { ...timer.tugas, projectId: null }) : null));
  const d = new Date(`${hari}T00:00:00Z`); const tanggal = `${DAYS_ID[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS_ID[d.getUTCMonth()]}`;

  const kepala = (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-base text-muted">{tanggal}</p><h1 className="page-title">Fokus</h1></div>
      <Link href="/time" className="inline-flex h-11 items-center rounded-full border border-line-strong bg-surface px-5 text-sm font-semibold text-ink hover:bg-sunken">Riwayat sesi</Link>
    </div>);
  if (!dasar) return (
    <div className="space-y-8 lg:pr-5">{kepala}<ErrorBanner msg={searchParams.error} />
      <section className="flex min-h-[220px] flex-col justify-center rounded-[28px] border border-line bg-surface p-8" aria-label="Timer fokus">
        <p className="font-serif text-2xl text-ink">Belum ada tugas untuk difokuskan</p>
        <p className="mt-2 max-w-xl text-base leading-7 text-muted">Saat ada tugas yang ditugaskan kepadamu, kamu bisa mulai mencatat waktu kerjanya di sini. Tugas yang sedang direview atau sudah selesai tidak memakai timer.</p>
        <Link href="/my-tasks?tab=semua" className="mt-5 text-sm font-semibold text-primary-dark hover:underline">Buka Tugas Saya<Icon name="arrow" className="ml-1 inline h-4 w-4 align-[-3px]" /></Link>
      </section></div>);

  const berjalan = terbuka ? { jenis: jenisBlok(terbuka.kind, terbuka.planned_seconds), since: terbuka.started_at, rencana: terbuka.planned_seconds ?? DURASI_BLOK[terbuka.kind === 'focus' ? 'focus' : 'break'] } : null;
  const sisaJeda = terbuka ? null : sisaBlok(terakhir, dasar.id);
  const cek = await cekTugas(sb, dasar.id);
  const selesaiFokus = sesiHariIni.filter((s) => s.kind === 'focus' && s.ended_at).reduce((a, s) => a + detik(s), 0);
  const fokusHariIni = sesiHariIni.filter((s) => s.kind === 'focus').sort((a, b) => a.started_at.localeCompare(b.started_at));
  const total = selesaiFokus + (terbuka?.kind === 'focus' ? detik(terbuka) : 0);

  return (
    <div className="space-y-8 lg:pr-5">
      {kepala}
      <ErrorBanner msg={searchParams.error} />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px]">
        <FokusKartu tugas={dasar} lain={tugas.filter((t) => t.id !== dasar.id)} berjalan={berjalan} mode={blokValid(searchParams.mode)} sisaJeda={sisaJeda} blokSelesai={blokSelesai(sesiHariIni)} back="/focus" />
        <aside className="space-y-0 divide-y divide-line [&>section]:py-7 [&>section:first-child]:pt-1 [&>section:last-child]:pb-0" aria-label="Ringkasan fokus">
          <section aria-labelledby="h-target">
            <h2 id="h-target" className={H2}>Target hari ini</h2>
            <TargetHarian dasar={selesaiFokus} since={terbuka?.kind === 'focus' ? terbuka.started_at : null} target={TARGET_HARIAN_DETIK} />
          </section>
          <section aria-labelledby="h-cek">
            <div className="flex items-baseline justify-between gap-3"><h2 id="h-cek" className={H2}>Daftar periksa</h2>{cek.length > 0 && <span className="text-sm text-muted">{cek.filter((c) => c.selesai).length} dari {cek.length}</span>}</div>
            {cek.length ? <DaftarPeriksa item={cek} /> : <p className="mt-4 text-sm leading-6 text-muted">Tugas ini belum punya daftar periksa. Tambahkan dari <Link href={`/tasks/${dasar.id}`} className="font-medium text-primary-dark hover:underline">detail tugas</Link>.</p>}
          </section>
          <section aria-labelledby="h-cat">
            <h2 id="h-cat" className={H2}>Catatan sesi</h2>
            <CatatanSesi sesiId={terbuka?.id ?? null} awal={terbuka?.note ?? ''} />
          </section>
          <section aria-labelledby="h-sesi">
            <div className="flex items-baseline justify-between gap-3"><h2 id="h-sesi" className={H2}>Sesi hari ini</h2><span className="text-sm text-muted">{Math.round(total / 60)} menit</span></div>
            {fokusHariIni.length ? (
              <ul className="mt-4 divide-y divide-line border-t border-line">
                {fokusHariIni.map((s) => (
                  <li key={s.id} className="flex items-center gap-4 py-3.5 text-base"><span className="w-14 shrink-0 text-sm tabular-nums text-muted">{jamMenit(s.started_at)}</span>
                    <span className="min-w-0 flex-1 truncate text-ink">{s.task_title ?? 'Tugas'}</span><span className="shrink-0 tabular-nums text-ink">{s.ended_at ? jam(detik(s)) : 'berjalan'}</span></li>))}
              </ul>) : <p className="mt-4 text-sm leading-6 text-muted">Belum ada sesi hari ini. Tekan tombol mulai untuk memulai sesi pertama.</p>}
          </section>
        </aside>
      </div>
    </div>);
}
