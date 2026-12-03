import { requireMember, isMgr } from '@/lib/auth/session';
import KalenderView from '@/components/KalenderView';
import { todayKey } from '@/lib/datetime';
import { awalBulan, awalPekan, awalWibIso, kisiBulan, keyValid, tambahHari, tampilanValid } from '@/lib/kalender';
import { bagiTugas, type Tugas } from '@/lib/tugas';

const KOLOM = 'id,title,status,due_at,project_id,updated_at,projects(name)';
const ke = (t: any): Tugas => ({
  id: t.id, title: t.title, status: t.status, due_at: t.due_at, project_id: t.project_id, updated_at: t.updated_at,
  project_name: (Array.isArray(t.projects) ? t.projects[0]?.name : t.projects?.name) ?? null,
});

export default async function Calendar({ searchParams }: { searchParams: { v?: string; d?: string; error?: string; dibuat?: string } }) {
  const { sb, member } = await requireMember();
  const hariIni = todayKey();
  const v = tampilanValid(searchParams.v);
  const d = keyValid(searchParams.d, hariIni);

  // Rentang yang ditampilkan (kisi bulan / satu pekan / satu bulan untuk agenda) -> hanya ambil tugas di rentang itu.
  const mulai = v === 'pekan' ? awalPekan(d) : v === 'bulan' ? kisiBulan(d)[0][0] : awalBulan(d);
  const akhir = v === 'pekan' ? tambahHari(mulai, 7) : v === 'bulan' ? tambahHari(kisiBulan(d).at(-1)![6], 1) : tambahHari(kisiBulan(d).at(-1)![6], 1);
  const [{ data, error }, { data: dekat }] = await Promise.all([
    sb.from('tasks').select(KOLOM).is('archived_at', null).not('status', 'in', '(completed,cancelled)')
      .gte('due_at', awalWibIso(mulai)).lt('due_at', awalWibIso(akhir)).order('due_at').limit(400),
    // Panel "Agenda hari ini": tugas aktif yang sudah/akan jatuh tempo dalam 3 hari (tidak ikut berpindah bulan).
    sb.from('tasks').select(KOLOM).is('archived_at', null).not('status', 'in', '(completed,cancelled)')
      .not('due_at', 'is', null).lt('due_at', awalWibIso(tambahHari(hariIni, 4))).order('due_at').limit(60),
  ]);
  if (error) throw new Error(`Gagal membaca kalender: ${error.message}`);
  const panel = bagiTugas(((dekat ?? []) as any[]).map(ke), 'hari-ini').flatMap((b) => b.items).slice(0, 6);
  return <KalenderView v={v} d={d} hariIni={hariIni} tugas={((data ?? []) as any[]).map(ke)} hariIniList={panel} error={searchParams.error} bisaBuat={isMgr(member.role)} notice={searchParams.dibuat ? 'Tugas berhasil dibuat.' : undefined} />;
}