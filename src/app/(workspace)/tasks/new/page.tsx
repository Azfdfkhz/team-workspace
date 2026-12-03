import Link from 'next/link';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireMember, isMgr } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { ErrorBanner, PRIORITY, arr } from '@/components/ui';
import Avatar from '@/components/Avatar';
import PendingButton from '@/components/PendingButton';
import { inputToIso, wibKey } from '@/lib/datetime';
import { keyValid, tampilanValid } from '@/lib/kalender';
import SheetSyncCard from '@/components/task/SheetSyncCard';
import { syncTaskToSheet, warningOf, sheetWarning } from '@/lib/documents/task-sync';
import { dbMessage } from '@/lib/documents/server';
import { joinTabRef } from '@/lib/documents/task-sheet';

const schema = z.object({
  title: z.string().trim().min(1, 'Judul wajib diisi').max(200, 'Judul maksimal 200 karakter'),
  description: z.string().max(10000, 'Deskripsi terlalu panjang').optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
  due: z.string().optional(), project: z.string().uuid().optional(),
});
const PRIO_CLS: Record<string, string> = {
  low: 'peer-checked:border-line-strong peer-checked:bg-neutral-soft', medium: 'peer-checked:border-primary peer-checked:bg-primary-soft peer-checked:text-primary-dark',
  high: 'peer-checked:border-warn peer-checked:bg-warn-soft peer-checked:text-warn', urgent: 'peer-checked:border-bad peer-checked:bg-bad-soft peer-checked:text-bad',
};

/** Alamat form ini lagi (dengan pesan galat), mempertahankan asal-kalender supaya tanggal tidak hilang. */
const kembaliKeForm = (fd: FormData, error: string): never => {
  const p = new URLSearchParams({ error });
  for (const k of ['dari', 'v', 'tgl', 'project']) { const v = String(fd.get(`_${k}`) ?? ''); if (v) p.set(k, v); }
  redirect(`/tasks/new?${p}`);
};

async function create(fd: FormData) {
  'use server';
  const p = schema.safeParse({ title: fd.get('title'), description: fd.get('description') || undefined, priority: fd.get('priority'),
    due: fd.get('due') || undefined, project: fd.get('project') || undefined });
  if (!p.success) return kembaliKeForm(fd, p.error.issues[0].message);
  const due = inputToIso(p.data.due);
  if (p.data.due && !due) return kembaliKeForm(fd, 'Format deadline tidak valid');
  const checklist = String(fd.get('checklist') ?? '').split('\n').map((s) => s.trim()).filter(Boolean);
  const sb = createClient();
  const { data, error } = await sb.rpc('create_task', {
    p_title: p.data.title, p_description: p.data.description ?? null, p_priority: p.data.priority,
    p_due: due, p_project: p.data.project ?? null,
    p_assignees: fd.getAll('assignees').map(String), p_checklist: checklist });
  if (error) return kembaliKeForm(fd, error.message);
  // Simpan juga ke Spreadsheet (opsional). Tugas sudah tersimpan; kegagalan Google hanya jadi peringatan, tidak membatalkan.
  let warn: string | null = null;
  if (fd.get('sheet_on') === '1') {
    const doc = String(fd.get('sheet_doc') ?? ''); const tabName = String(fd.get('sheet_tab') ?? '').trim();
    const tab = joinTabRef(tabName, String(fd.get('sheet_table') ?? '').trim() || null);   // "Tab" atau "Tab › Tabel" (tab berisi beberapa tabel)
    if (!z.string().uuid().safeParse(doc).success || !tabName) warn = 'Spreadsheet atau tab belum dipilih.';
    else if (tab.length > 100) warn = 'Nama tab + nama tabel terlalu panjang (maksimal 100 huruf). Perpendek judul tabel di sheet.';
    else {
      const l = await sb.rpc('link_task_sheet', { p_task: data, p_document: doc, p_tab: tab });
      warn = l.error ? dbMessage(l.error.message) : warningOf(await syncTaskToSheet(sb, data as string));
    }
  }
  if (warn) redirect(`/tasks/${data}?warn=${encodeURIComponent(sheetWarning(warn))}`);
  // Dibuat dari Kalender -> kembali ke Kalender, di bulan/pekan yang memuat deadline tugas baru.
  if (fd.get('_dari') === 'calendar') { const k = due ? wibKey(due) : keyValid(String(fd.get('_tgl') ?? ''), wibKey(Date.now())); redirect(`/calendar?v=${tampilanValid(String(fd.get('_v') ?? ''))}&d=${k}&p=${k}&dibuat=1`); }
  redirect(`/tasks/${data}`);
}

export default async function NewTask({ searchParams: q }: { searchParams: { error?: string; dari?: string; tgl?: string; v?: string; project?: string } }) {
  const { sb, member } = await requireMember();
  if (!isMgr(member.role)) redirect('/my-tasks');
  const [{ data: members }, { data: projects }, { data: sheets }, { data: drive }] = await Promise.all([
    sb.from('workspace_members').select('user_id,role,profiles(display_name,email)').eq('status', 'active'),
    sb.from('projects').select('id,name').order('name'),
    sb.from('documents').select('id,title,doc_type').eq('kind', 'sheet').order('updated_at', { ascending: false }).limit(100),
    sb.rpc('drive_status')]);
  const driveConnected = !!arr<any>(drive)[0]?.connected;
  const dariKalender = q.dari === 'calendar';
  const tgl = q.tgl && /^\d{4}-\d{2}-\d{2}$/.test(q.tgl) ? q.tgl : '';
  const proyekAwal = (projects ?? []).some((p: any) => p.id === q.project) ? q.project : '';
  const batal = dariKalender ? `/calendar?v=${tampilanValid(q.v)}&d=${tgl || wibKey(Date.now())}&p=${tgl || wibKey(Date.now())}` : '/tasks';
  return (
    <form action={create}>
      {dariKalender && <><input type="hidden" name="_dari" value="calendar" /><input type="hidden" name="_v" value={tampilanValid(q.v)} /><input type="hidden" name="_tgl" value={tgl} /></>}
      {q.project && <input type="hidden" name="_project" value={q.project} />}
      <div className="mb-6">
        <Link href={batal} className="text-xs font-medium text-muted hover:text-ink">← {dariKalender ? 'Kembali ke Kalender' : 'Semua Tugas'}</Link>
        <h1 className="mt-2 text-[26px] font-semibold tracking-tight text-ink">Buat tugas</h1>
        <p className="mt-1 text-sm text-muted">{tgl ? 'Deadline sudah diisi dari tanggal yang Anda pilih di Kalender — bisa diubah.' : 'Isi detail tugas, tentukan deadline, lalu pilih siapa yang mengerjakan.'}</p>
      </div>
      <ErrorBanner msg={q.error} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-4">
          <section className="card space-y-5" aria-labelledby="sec-detail">
            <h2 id="sec-detail" className="text-sm font-semibold text-ink">Detail tugas</h2>
            <div><label className="label" htmlFor="title">Judul *</label><input id="title" name="title" required maxLength={200} autoFocus placeholder="Apa yang harus dikerjakan?" className="input !min-h-12 text-base font-medium" /></div>
            <div><label className="label" htmlFor="description">Deskripsi / brief</label><textarea id="description" name="description" rows={6} placeholder="Tujuan, acuan, dan hasil yang diharapkan" className="input" /></div>
          </section>
          <section className="card space-y-3" aria-labelledby="sec-cek">
            <div><h2 id="sec-cek" className="text-sm font-semibold text-ink">Checklist</h2><p className="mt-0.5 text-xs text-muted">Opsional. Satu langkah per baris.</p></div>
            <textarea id="checklist" name="checklist" rows={4} aria-labelledby="sec-cek" placeholder={'Riset referensi\nBuat draf\nRevisi & kirim'} className="input" />
          </section>
        </div>

        <div className="space-y-4">
          <section className="card space-y-5" aria-labelledby="sec-atur">
            <h2 id="sec-atur" className="text-sm font-semibold text-ink">Pengaturan</h2>
            <fieldset><legend className="label">Prioritas</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
                {Object.entries(PRIORITY).map(([k, v]) => (
                  <label key={k} className="cursor-pointer"><input type="radio" name="priority" value={k} defaultChecked={k === 'medium'} className="peer sr-only" />
                    <span className={`flex h-10 items-center justify-center rounded-xl border border-line bg-surface text-xs font-medium text-muted transition peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-primary ${PRIO_CLS[k]}`}>{v}</span></label>))}
              </div></fieldset>
            <div><label className="label" htmlFor="due">Deadline (WIB)</label><input id="due" name="due" type="datetime-local" defaultValue={tgl ? `${tgl}T17:00` : undefined} className="input" /></div>
            <div><label className="label" htmlFor="project">Project</label><select id="project" name="project" defaultValue={proyekAwal} className="input"><option value="">Tanpa project</option>
              {(projects ?? []).map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
              {!projects?.length && <p className="mt-1.5 text-xs text-muted">Belum ada project. <Link href="/projects" className="underline">Buat project</Link></p>}</div>
          </section>

          <section className="card" aria-labelledby="sec-pic">
            <h2 id="sec-pic" className="text-sm font-semibold text-ink">PIC <span className="font-normal text-muted">· pilih satu atau lebih</span></h2>
            <fieldset className="mt-3"><legend className="sr-only">PIC</legend>
              <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                {(members ?? []).map((m: any) => { const pr = arr<any>(m.profiles)[0]; return (
                  <label key={m.user_id} className="flex cursor-pointer items-center gap-3 rounded-xl border border-line px-3 py-2 transition hover:bg-sunken has-[:checked]:border-primary has-[:checked]:bg-primary-soft">
                    <input type="checkbox" name="assignees" value={m.user_id} className="h-4 w-4 accent-[rgb(var(--primary-deep))]" />
                    <Avatar name={pr?.display_name} size="sm" />
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-ink">{pr?.display_name}</span><span className="block truncate text-xs text-muted">{pr?.email}{m.role === 'leader' ? ' · Leader' : m.role === 'management' ? ' · Management' : ''}</span></span>
                  </label>); })}
                {!members?.length && <p className="rounded-xl bg-sunken p-4 text-center text-sm text-muted">Belum ada anggota aktif. Undang dari halaman Team.</p>}
              </div></fieldset>
          </section>

          <SheetSyncCard docs={(sheets ?? []).map((d: any) => ({ id: d.id, title: d.title, docType: d.doc_type }))} driveConnected={driveConnected} />

          <div className="flex items-center justify-end gap-2 lg:sticky lg:bottom-4">
            <Link href={batal} className="btn">Batal</Link>
            <PendingButton className="btn btn-primary px-6" pendingText="Menyimpan…">Simpan tugas</PendingButton>
          </div>
        </div>
      </div>
    </form>
  );
}
