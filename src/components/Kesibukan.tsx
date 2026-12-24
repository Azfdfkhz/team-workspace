import { revalidatePath } from 'next/cache';
import { requireMember } from '@/lib/auth/session';

const JENIS: Record<string, string> = { ujian: 'Ujian', tugas_mapel: 'Tugas mapel lain', lainnya: 'Lainnya' };

async function tambah(fd: FormData) {
  'use server';
  const { sb } = await requireMember();
  const { error } = await sb.from('personal_events').insert({ event_date: fd.get('date'), kind: fd.get('kind'), title: String(fd.get('title') ?? '').trim() });
  if (error) throw new Error(`Gagal menyimpan jadwal: ${error.message}`);
  revalidatePath('/calendar');
}
async function hapus(id: string) {
  'use server';
  const { sb } = await requireMember();
  const { error } = await sb.from('personal_events').delete().eq('id', id);
  if (error) throw new Error(`Gagal menghapus jadwal: ${error.message}`);
  revalidatePath('/calendar');
}

export default async function Kesibukan({ tanggal }: { tanggal: string }) {
  const { sb, user } = await requireMember();
  const { data, error } = await sb.from('personal_events').select('id,title,kind,user_id,event_date,profiles(display_name)').gte('event_date', tanggal).order('event_date').limit(30);
  if (error) return <p className="card mt-6 text-sm text-warn">Kesibukan belum bisa dimuat. Pastikan migration 0022 sudah dijalankan.</p>;
  const hari = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  return (
    <section className="card mt-6" aria-labelledby="h-sibuk">
      <h2 id="h-sibuk" className="font-serif text-2xl text-ink">Kesibukan mulai {hari(tanggal)}</h2>
      <p className="text-sm text-muted">Klik tanggal di kalender untuk memilih hari. Jadwal ini terlihat oleh teman satu workspace.</p>
      <form action={tambah} key={tanggal} className="my-4 flex flex-wrap gap-2">
        <input className="input !w-auto" type="date" name="date" defaultValue={tanggal} required aria-label="Tanggal" />
        <select className="input !w-auto" name="kind" aria-label="Jenis">{Object.entries(JENIS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <input className="input min-w-0 flex-1 basis-48" name="title" required maxLength={120} placeholder="Contoh: Ujian Matematika" aria-label="Keterangan" />
        <button className="btn btn-primary">Tambah</button>
      </form>
      <ul className="divide-y divide-line">
        {(data ?? []).map((e: any) => (
          <li key={e.id} className={`flex items-center gap-3 py-3 text-sm ${e.event_date === tanggal ? 'font-semibold' : ''}`}>
            <span className="w-24 shrink-0 text-muted">{hari(e.event_date)}</span>
            <span className="badge bg-warn-soft text-warn">{JENIS[e.kind]}</span>
            <span className="min-w-0 flex-1 break-words">{e.title} <span className="font-normal text-muted">· {(Array.isArray(e.profiles) ? e.profiles[0] : e.profiles)?.display_name}</span></span>
            {e.user_id === user.id && <form action={hapus.bind(null, e.id)}><button className="text-muted hover:text-bad">Hapus</button></form>}
          </li>))}
        {!data?.length && <li className="py-3 text-sm text-muted">Belum ada kesibukan.</li>}
      </ul>
    </section>
  );
}
