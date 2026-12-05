import Link from 'next/link';
import { requireMember } from '@/lib/auth/session';
import { ErrorBanner } from '@/components/ui';
import TimerCard, { FokusHariIni } from '@/components/waktu/TimerCard';
import TimerKontrol from '@/components/waktu/TimerKontrol';
import { StatusBadge } from '@/components/ui';
import { ambilTimer, sesiRentang, sesiTerbuka, type Kandidat } from '@/lib/waktu-data';
import { batasIso, perHari } from '@/lib/waktu';
import { todayKey } from '@/lib/datetime';
import { tambahHari } from '@/lib/kalender';
import { colorFor } from '@/lib/activity';

const URUT = ['in_progress', 'revision', 'todo', 'not_started'];

/** Focus — satu tugas dalam satu waktu. Jam hitung-maju tanpa batas, tanpa target; pilih tugas lain bila ingin berpindah. */
export default async function Focus({ searchParams }: { searchParams: { error?: string } }) {
  const { sb, user } = await requireMember();
  const { data, error } = await sb.from('task_assignees')
    .select('tasks!inner(id,title,status,archived_at,project_id,projects(name))').eq('user_id', user.id);
  if (error) throw new Error(`Gagal membaca tugas: ${error.message}`);
  type TugasFokus = { id: string; judul: string; status: string; project_id: string | null; project: string | null };
  const tugas: TugasFokus[] = ((data ?? []) as any[]).map((r: any) => r.tasks).filter((t: any) => t && !t.archived_at && URUT.includes(t.status))
    .sort((a: any, b: any) => URUT.indexOf(a.status) - URUT.indexOf(b.status))
    .map((t: any) => ({ id: t.id as string, judul: t.title as string, status: t.status as string, project_id: t.project_id as string | null,
      project: ((Array.isArray(t.projects) ? t.projects[0]?.name : t.projects?.name) ?? null) as string | null }));
  const kandidat: Kandidat[] = tugas.map(({ id, judul, project }) => ({ id, judul, project }));
  const hari = todayKey(); const { dariIso, sampaiIso } = batasIso(tambahHari(hari, -4), hari);
  const [timer, terbuka, sesi5] = await Promise.all([ambilTimer(sb, kandidat), sesiTerbuka(sb), sesiRentang(sb, dariIso, sampaiIso)]);
  const aktif = terbuka ? { task_id: terbuka.task_id, kind: terbuka.kind } : null;
  const lain = tugas.filter((t) => t.id !== timer.tugas?.id);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[26px] font-semibold tracking-tight text-ink">Focus</h1>
        <p className="mt-1 text-sm leading-6 text-muted">Satu tugas dalam satu waktu. Waktu dicatat tanpa batas dan tanpa target — berhenti kapan pun kamu perlu.</p>
      </div>
      <ErrorBanner msg={searchParams.error} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        <TimerCard s={timer} back="/focus" />
        <FokusHariIni hari={perHari(sesi5, tambahHari(hari, -4), hari)} />
      </div>
      {lain.length > 0 && (
        <section className="rounded-[28px] bg-surface p-6 shadow-card" aria-labelledby="h-pilih">
          <h2 id="h-pilih" className="mb-1 !text-lg !font-bold">{timer.tugas ? 'Tugas lain' : 'Pilih tugas'}</h2>
          <p className="mb-3 text-xs text-muted">{timer.aktif ? 'Memulai tugas lain akan menghentikan timer yang sedang berjalan.' : 'Tugas yang ditugaskan kepadamu dan bisa dikerjakan sekarang.'}</p>
          <ul className="divide-y divide-line">
            {lain.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-3 py-3.5">
                <div className="min-w-0 flex-1 basis-48">
                  <Link href={`/tasks/${t.id}`} className="block truncate text-sm font-semibold text-ink hover:underline">{t.judul}</Link>
                  {t.project && <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted"><span aria-hidden className="h-1.5 w-1.5 rounded-full" style={{ background: colorFor(t.project_id) }} />{t.project}</p>}
                </div>
                <StatusBadge s={t.status} />
                <TimerKontrol aktif={aktif} taskId={t.id} back="/focus" ukuran="kecil" labelMulai={aktif ? 'Pindah ke sini' : 'Mulai fokus'} />
              </li>))}
          </ul>
        </section>)}
      {!tugas.length && !timer.tugas && <p className="text-sm text-muted">Tidak ada tugas yang bisa dikerjakan saat ini. Tugas yang sedang direview atau sudah selesai tidak memakai timer.</p>}
    </div>);
}
