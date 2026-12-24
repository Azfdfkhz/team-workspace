import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireMember, isMgr, perm } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import KalenderView from '@/components/KalenderView';
import Kesibukan from '@/components/Kesibukan';
import { inputToIso, todayKey } from '@/lib/datetime';
import { awalBulan, awalPekan, awalWibIso, kisiBulan, keyValid, tambahHari, tampilanValid } from '@/lib/kalender';
import { bagiTugas, type Tugas } from '@/lib/tugas';
import { arr } from '@/components/ui';
import { linkTaskSheetFromForm } from '@/lib/documents/task-sheet-link';
import { sheetWarning } from '@/lib/documents/task-sync';

const KOLOM = 'id,title,status,due_at,project_id,updated_at,projects(name),task_assignees(user_id,profiles!user_id(display_name))';
const ke = (t: any): Tugas => ({
  id: t.id, title: t.title, status: t.status, due_at: t.due_at, project_id: t.project_id, updated_at: t.updated_at,
  project_name: (Array.isArray(t.projects) ? t.projects[0]?.name : t.projects?.name) ?? null,
  pic: arr<any>(t.task_assignees).map((a) => arr<any>(a.profiles)[0]?.display_name ?? a.profiles?.display_name).filter(Boolean) as string[],
});

const schema = z.object({
  title: z.string().trim().min(1, 'Judul wajib diisi').max(200, 'Judul maksimal 200 karakter'),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
  tgl: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), jam: z.string().regex(/^\d{2}:\d{2}$/, 'Jam tidak valid'),
  project: z.string().uuid().optional(),
});
/** Tambah tugas langsung dari panel tanggal di Kalender (Leader/Management; otorisasi dicek di database). */
async function tambah(fd: FormData) {
  'use server';
  const v = tampilanValid(String(fd.get('v') ?? '')); const d = String(fd.get('d') ?? ''); const tgl = String(fd.get('tgl') ?? '');
  const balik = (extra: string): never => redirect(`/calendar?v=${v}&d=${keyValid(d, tgl)}&p=${keyValid(tgl, todayKey())}&${extra}`);
  const p = schema.safeParse({ title: fd.get('title'), priority: fd.get('priority'), tgl, jam: fd.get('jam') || '17:00', project: fd.get('project') || undefined });
  if (!p.success) return balik(`error=${encodeURIComponent(p.error.issues[0].message)}`);
  const due = inputToIso(`${p.data.tgl}T${p.data.jam}`);
  if (!due) return balik('error=' + encodeURIComponent('Tanggal/jam tidak valid'));
  const sb = createClient();
  const { data: baru, error } = await sb.rpc('create_task', {
    p_title: p.data.title, p_description: null, p_priority: p.data.priority, p_due: due, p_project: p.data.project ?? null,
    p_assignees: fd.getAll('assignees').map(String), p_checklist: [] });
  if (error) return balik('error=' + encodeURIComponent(/Not allowed/.test(error.message) ? 'Hanya Leader/Management yang boleh membuat tugas.' : error.message));
  // Simpan ke Google Spreadsheet (opsional). Tugas sudah jadi; kegagalan Google hanya jadi peringatan.
  const warn = await linkTaskSheetFromForm(sb, baru as string, fd);
  revalidatePath('/calendar'); revalidatePath('/tasks'); revalidatePath('/');
  if (warn) return balik('error=' + encodeURIComponent(sheetWarning(warn)));
  return balik('dibuat=1');
}

export default async function Calendar(
  props: { searchParams: Promise<{ saya?: string; x?: string; v?: string; d?: string; p?: string; error?: string; dibuat?: string }> }
) {
  const searchParams = await props.searchParams;
  const { sb, user, member } = await requireMember();
  const mgr = isMgr(member.role);const bisaTambah = perm(member, 'create');
  const hariIni = todayKey();
  const v = tampilanValid(searchParams.v);
  const d = keyValid(searchParams.d, hariIni);
  const pilih = keyValid(searchParams.p, hariIni);   // tanggal yang diklik; bawaan = hari ini

  // Rentang yang ditampilkan (kisi bulan / satu pekan / satu bulan untuk agenda) -> hanya ambil tugas di rentang itu.
  const mulai = v === 'pekan' ? awalPekan(d) : v === 'bulan' ? kisiBulan(d)[0][0] : awalBulan(d);
  const akhir = v === 'pekan' ? tambahHari(mulai, 7) : tambahHari(kisiBulan(d).at(-1)![6], 1);
  const aktifSaja = (q: any) => q.is('archived_at', null).not('status', 'in', '(completed,cancelled)');
  const [{ data, error }, { data: hariPilihan }, { data: anggota }, { data: proyek }, { data: sheets }, { data: drive }, { data: proyekSemua }, { data: sesi }] = await Promise.all([
    sb.from('tasks').select(KOLOM).is('archived_at', null).neq('status', 'cancelled').gte('due_at', awalWibIso(mulai)).lt('due_at', awalWibIso(akhir)).order('due_at').limit(400),
    // Panel tanggal yang diklik: SEMUA tugas (apa pun statusnya) yang deadline-nya di tanggal itu.
    sb.from('tasks').select(KOLOM).is('archived_at', null).gte('due_at', awalWibIso(pilih)).lt('due_at', awalWibIso(tambahHari(pilih, 1))).order('due_at').limit(100),
    mgr ? sb.from('workspace_members').select('user_id,profiles(display_name)').eq('status', 'active').eq('workspace_id', member.workspace_id) : Promise.resolve({ data: [] as any[] }),
    mgr ? sb.from('projects').select('id,name').order('name') : Promise.resolve({ data: [] as any[] }),
    // Untuk kartu "Simpan ke Spreadsheet" di panel tambah tugas.
    mgr ? sb.from('documents').select('id,title,doc_type').eq('kind', 'sheet').order('updated_at', { ascending: false }).limit(100) : Promise.resolve({ data: [] as any[] }),
    mgr ? sb.rpc('drive_status') : Promise.resolve({ data: [] as any[] }),
    sb.from('projects').select('id,name').order('name'),
    v === 'pekan' ? sb.from('time_sessions').select('id,task_id,started_at,ended_at,tasks(title,project_id,projects(name))').eq('user_id', user.id).eq('kind', 'focus')
      .gte('started_at', awalWibIso(mulai)).lt('started_at', awalWibIso(akhir)).order('started_at').limit(500) : Promise.resolve({ data: [] as any[] }),
  ]);
  if (error) throw new Error(`Gagal membaca kalender: ${error.message}`);
  const sembunyi = (searchParams.x ?? '').split(',').filter(Boolean);
  const saya = searchParams.saya === '1';
  const lolos = (t: any) => !sembunyi.includes(t.project_id) && (!saya || arr<any>(t.task_assignees).some((a) => a.user_id === user.id));
  const panel = ((hariPilihan ?? []) as any[]).filter(lolos).map(ke);
  const fokus = ((sesi ?? []) as any[]).map((x) => {
    const t = arr<any>(x.tasks)[0];
    return { id: x.id as string, taskId: x.task_id as string, judul: (t?.title ?? 'Tugas') as string, projectId: (t?.project_id ?? null) as string | null,
      project: (arr<any>(t?.projects)[0]?.name ?? null) as string | null, mulai: x.started_at as string, selesai: x.ended_at as string | null };
  }).filter((f) => !f.projectId || !sembunyi.includes(f.projectId));
  return <><KalenderView v={v} d={d} hariIni={hariIni} pilih={pilih} tugas={((data ?? []) as any[]).filter(lolos).map(ke)} fokus={fokus} sembunyi={sembunyi} saya={saya}
    daftarProyek={((proyekSemua ?? []) as any[]).map((p) => ({ id: p.id as string, nama: p.name as string }))} panel={panel} error={searchParams.error}
    notice={searchParams.dibuat ? 'Tugas berhasil dibuat.' : undefined}
    form={bisaTambah ? { action: tambah, anggota: ((anggota ?? []) as any[]).map((m) => ({ id: m.user_id as string, nama: (arr<any>(m.profiles)[0]?.display_name ?? '—') as string })),
      proyek: ((proyek ?? []) as any[]).map((p) => ({ id: p.id as string, nama: p.name as string })),
      sheets: ((sheets ?? []) as any[]).map((d) => ({ id: d.id as string, title: d.title as string, docType: d.doc_type as string })),
      driveConnected: !!arr<any>(drive)[0]?.connected } : undefined} /><Kesibukan tanggal={pilih} /></>;
}
