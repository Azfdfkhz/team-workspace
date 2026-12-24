import { notFound } from 'next/navigation';
import MyTasksView from '@/components/MyTasksView';
import SemuaTugasView, { type KartuTugas } from '@/components/SemuaTugasView';
import { bebanPekan, cocokTab, hitungTab, kelompokWaktu, perProject, ringkasanTugasSaya, hariLengkap } from '@/lib/tugas-saya';

// Pratinjau Phase 03 dengan data contoh (tanpa database). Hanya aktif saat pengembangan.
export const dynamic = 'force-dynamic';
const d = (h: number, jam: number) => new Date(Date.now() + h * 864e5 + (jam - 10) * 36e5).toISOString();
const K = (id: string, title: string, status: string, due: number | null, jam: number, proj: string, pic: string[], cek: [number, number] | null = null): KartuTugas =>
  ({ id, title, status, due_at: due === null ? null : d(due, jam), project_id: proj, project_name: proj, pic, cek_done: cek?.[0], cek_total: cek ? cek[1] : 0, updated_at: new Date().toISOString() });
const data: KartuTugas[] = [
  K('1', 'Revisi poster peluncuran', 'revision', -1, 17, 'Peluncuran', ['Nadia A', 'Rani A'], [4, 6]),
  K('2', 'Susun brief kampanye awal tahun', 'in_progress', 0, 16, 'Kampanye Q1', ['Nadia A', 'Dimas M'], [3, 5]),
  K('3', 'Tautkan spreadsheet aset game', 'in_progress', 0, 17, 'Operasional', ['Nadia A']),
  K('4', 'Storyboard video peluncuran', 'in_review', 2, 10, 'Peluncuran', ['Dimas M', 'Nadia A'], [2, 7]),
  K('5', 'Tulis salinan iklan media sosial', 'todo', 3, 12, 'Kampanye Q1', ['Nadia A'], [0, 4]),
  K('6', 'Riset kompetitor sektor game indie', 'todo', 4, 12, 'Kampanye Q1', ['Nadia A', 'Sari Y']),
  K('7', 'Atur jadwal unggah konten Januari', 'todo', 4, 15, 'Operasional', ['Nadia A']),
  K('8', 'Susun daftar media undangan', 'todo', 7, 15, 'Peluncuran', ['Rani A']),
  K('9', 'Rancang halaman pendaratan', 'in_progress', 2, 15, 'Peluncuran', ['Rani A', 'Sari Y']),
  K('10', 'Rekam suara untuk trailer', 'in_progress', 7, 11, 'Peluncuran', ['Dimas M']),
  K('11', 'Revisi logo versi dua', 'in_review', -1, 11, 'Kampanye Q1', ['Rani A']),
  K('12', 'Rapikan folder aset Drive', 'completed', 0, 9, 'Operasional', ['Nadia A']),
  K('13', 'Balas catatan klien', 'completed', 0, 8, 'Kampanye Q1', ['Sari Y']),
  K('14', 'Evaluasi kampanye akhir tahun', 'todo', 15, 9, 'Kampanye Q1', ['Nadia A'], [0, 3]),
];
const KOLOM = [{ status: 'todo', statuses: ['not_started', 'todo'] }, { status: 'in_progress', statuses: ['in_progress'] }, { status: 'in_review', statuses: ['in_review'] }, { status: 'revision', statuses: ['revision'] }, { status: 'completed', statuses: ['completed'] }];

export default async function Phase03(props: { searchParams: Promise<{ v?: string; view?: string }> }) {
  const searchParams = await props.searchParams;
  if (process.env.NODE_ENV === 'production') notFound();
  const chips = ['Semua', 'Menunggu review', 'Terlambat', 'Minggu ini', 'Tanpa PIC'].map((label, i) => ({ label, href: '#', active: i === 0 }));
  const projects = [{ id: '', label: 'Semua', count: 14, href: '#', active: true }, { id: 'Kampanye Q1', label: 'Kampanye Q1', count: 6, href: '#', active: false }, { id: 'Peluncuran', label: 'Peluncuran', count: 5, href: '#', active: false }, { id: 'Operasional', label: 'Operasional', count: 3, href: '#', active: false }];
  return (
    <main className="mx-auto max-w-[1280px] px-6 py-10 md:px-16">
      {searchParams.v === 'semua'
        ? <SemuaTugasView eyebrow="Studio Kreatif · 8 anggota" lead="14 tugas di tiga project. Dua menunggu review, dua terlambat." bisaBuat total={14} chips={chips} projects={projects} panel={<p>Panel filter</p>}
            view={searchParams.view === 'list' ? 'list' : 'board'} viewHref={{ board: '?v=semua', list: '?v=semua&view=list' }} tugas={data} kolom={KOLOM} />
        : <MyTasksView tab="semua" jumlahTab={hitungTab(data)} kelompok={kelompokWaktu(data.filter((t) => cocokTab(t, 'semua')), 'semua')} beban={bebanPekan(data)} project={perProject(data)}
            tanggal={hariLengkap()} ringkasan={ringkasanTugasSaya(data)} bisaBuat />}
    </main>
  );
}
