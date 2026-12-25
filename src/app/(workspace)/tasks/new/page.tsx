
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireMember, perm } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { ErrorBanner, PRIORITY, arr } from '@/components/ui';
import Icon from '@/components/Icon';
import PendingButton from '@/components/PendingButton';
import { inputToIso, wibKey } from '@/lib/datetime';
import { keyValid, tampilanValid } from '@/lib/kalender';
import SheetSyncCard from '@/components/task/SheetSyncCard';
import ChecklistInput from '@/components/task/ChecklistInput';
import { JudulField, TenggatField, PicPicker } from '@/components/task/BuatTugasFields';
import { sheetWarning } from '@/lib/documents/task-sync';
import { linkTaskSheetFromForm } from '@/lib/documents/task-sheet-link';

const schema = z.object({
  title: z.string().trim().min(1, 'Judul wajib diisi').max(200, 'Judul maksimal 200 karakter'),
  description: z.string().max(10000, 'Deskripsi terlalu panjang').optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
  due: z.string().optional(),
  project: z.string().uuid().optional(),
});

const PRIO_CLS: Record<string, string> = {
  low: 'peer-checked:bg-primary-soft peer-checked:text-primary-dark peer-checked:border-b-primary',
  medium: 'peer-checked:bg-primary-soft peer-checked:text-primary-dark peer-checked:border-b-primary',
  high: 'peer-checked:bg-primary-soft peer-checked:text-primary-dark peer-checked:border-b-primary',
  urgent: 'peer-checked:bg-bad-soft peer-checked:text-bad peer-checked:border-b-bad',
};

/** Kembali ke form dengan mempertahankan konteks kalender dan project. */
const kembaliKeForm = (fd: FormData, error: string): never => {
  const p = new URLSearchParams({ error });

  for (const k of ['dari', 'v', 'tgl', 'project']) {
    const v = String(fd.get(`_${k}`) ?? '');
    if (v) p.set(k, v);
  }

  redirect(`/tasks/new?${p}`);
};

async function create(fd: FormData) {
  'use server';

  const p = schema.safeParse({
    title: fd.get('title'),
    description: fd.get('description') || undefined,
    priority: fd.get('priority'),
    due: fd.get('due') || undefined,
    project: fd.get('project') || undefined,
  });

  if (!p.success) {
    return kembaliKeForm(fd, p.error.issues[0].message);
  }

  const due = inputToIso(p.data.due);

  if (p.data.due && !due) {
    return kembaliKeForm(fd, 'Format deadline tidak valid');
  }

  const checklist = fd
    .getAll('checklist')
    .flatMap((v) => String(v).split('\n'))
    .map((s) => s.trim())
    .filter(Boolean);

  const sb = createClient();

  const { data, error } = await sb.rpc('create_task', {
    p_title: p.data.title,
    p_description: p.data.description ?? null,
    p_priority: p.data.priority,
    p_due: due,
    p_project: p.data.project ?? null,
    p_assignees: fd.getAll('assignees').map(String),
    p_checklist: checklist,
  });

  if (error) {
    return kembaliKeForm(fd, error.message);
  }

  // Sinkronisasi Google Spreadsheet bersifat opsional.
  const warn = await linkTaskSheetFromForm(sb, data as string, fd);

  if (warn) {
    redirect(`/tasks/${data}?warn=${encodeURIComponent(sheetWarning(warn))}`);
  }

  if (fd.get('_dari') === 'calendar') {
    const k = due
      ? wibKey(due)
      : keyValid(String(fd.get('_tgl') ?? ''), wibKey(Date.now()));

    redirect(
      `/calendar?v=${tampilanValid(String(fd.get('_v') ?? ''))}&d=${k}&p=${k}&dibuat=1`
    );
  }

  redirect(`/tasks/${data}`);
}

export default async function NewTask(
  props: {
    searchParams: Promise<{
      error?: string;
      dari?: string;
      tgl?: string;
      v?: string;
      project?: string;
    }>;
  }
) {
  const q = await props.searchParams;
  const { sb, member } = await requireMember();

  if (!perm(member, 'create')) redirect('/my-tasks');

  const [
    { data: members },
    { data: projects },
    { data: sheets },
    { data: drive },
  ] = await Promise.all([
    sb
      .from('workspace_members')
      .select('user_id,role,profiles(display_name,email)')
      .eq('status', 'active')
      .eq('workspace_id', member.workspace_id),

    sb
      .from('projects')
      .select('id,name')
      .order('name'),

    sb
      .from('documents')
      .select('id,title,doc_type')
      .eq('kind', 'sheet')
      .order('updated_at', { ascending: false })
      .limit(100),

    sb.rpc('drive_status'),
  ]);

  const driveConnected = !!arr<any>(drive)[0]?.connected;
  const dariKalender = q.dari === 'calendar';

  const tgl =
    q.tgl && /^\d{4}-\d{2}-\d{2}$/.test(q.tgl)
      ? q.tgl
      : '';

  const proyekAwal = (projects ?? []).some(
    (p: any) => p.id === q.project
  )
    ? q.project
    : '';

  const batal = dariKalender
    ? `/calendar?v=${tampilanValid(q.v)}&d=${tgl || wibKey(Date.now())}&p=${tgl || wibKey(Date.now())}`
    : '/tasks';

  const anggota = (members ?? []).map((m: any) => {
    const pr = arr<any>(m.profiles)[0];
    return { id: m.user_id as string, nama: (pr?.display_name || pr?.email || 'Tanpa nama') as string, email: (pr?.email || '') as string, role: m.role as string };
  });
  const errJudul = q.error?.startsWith('Judul') ? q.error : undefined;

  return (
    <form action={create}>
      {dariKalender && (
        <>
          <input type="hidden" name="_dari" value="calendar" />
          <input type="hidden" name="_v" value={tampilanValid(q.v)} />
          <input type="hidden" name="_tgl" value={tgl} />
        </>
      )}
      {q.project && <input type="hidden" name="_project" value={q.project} />}

      <header className="border-b-2 border-ink pb-6">
        <nav aria-label="Jejak halaman" className="flex items-center gap-2 text-sm text-muted">
          <Link href={dariKalender ? batal : '/my-tasks'} className="hover:text-ink hover:underline">{dariKalender ? 'Kalender' : 'Tugas Saya'}</Link>
          <span aria-hidden>/</span><span className="text-ink">Buat tugas</span>
        </nav>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <h1 className="page-title">Tugas baru</h1>
          <Link href="/import" className="btn"><Icon name="upload" className="h-4 w-4" /> Import banyak tugas</Link>
        </div>
        {tgl && <p className="page-sub mt-2">Tenggat sudah diisi dari tanggal yang Anda pilih di Kalender. Bisa diubah.</p>}
      </header>

      <div className="mt-6"><ErrorBanner msg={errJudul ? undefined : q.error} /></div>

      <div className="mt-8 grid min-w-0 items-start gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-14">
        <div className="min-w-0 space-y-10">
          <JudulField serverError={errJudul} />

          <div className="min-w-0">
            <label className="label" htmlFor="description">Deskripsi <span className="font-normal text-faint">(opsional)</span></label>
            <textarea id="description" name="description" rows={6} placeholder="Tujuan, acuan, dan hasil yang diharapkan" className="input mt-1" />
          </div>

          <section aria-labelledby="sec-cek" className="min-w-0">
            <h2 id="sec-cek" className="label">Daftar periksa <span className="font-normal text-faint">— satu langkah per baris</span></h2>
            <div className="mt-3"><ChecklistInput /></div>
          </section>
        </div>

        <aside className="min-w-0 rounded-lg border border-line bg-surface p-6" aria-labelledby="sec-rincian">
          <h2 id="sec-rincian" className="section-title-sm">Rincian</h2>
          <div className="mt-5 space-y-6">
            <div>
              <label className="label" htmlFor="project">Project</label>
              <select id="project" name="project" defaultValue={proyekAwal} className="input mt-1">
                <option value="">Tanpa project</option>
                {(projects ?? []).map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              {!projects?.length && <p className="field-hint mt-1.5">Belum ada project. <Link href="/projects" className="underline">Buat project</Link></p>}
            </div>

            <PicPicker anggota={anggota} />

            <TenggatField defaultDate={tgl} />

            <fieldset>
              <legend className="label">Prioritas</legend>
              <div className="mt-1 grid grid-cols-4 overflow-hidden rounded border border-line">
                {Object.entries(PRIORITY).map(([k, v]) => (
                  <label key={k} className="min-w-0 cursor-pointer border-l border-line first:border-l-0">
                    <input type="radio" name="priority" value={k} defaultChecked={k === 'medium'} className="peer sr-only" />
                    <span className={`flex h-10 items-center justify-center border-b-2 border-transparent bg-surface px-1 text-sm font-medium text-muted transition-colors hover:bg-sunken peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:-outline-offset-2 peer-focus-visible:outline-primary ${PRIO_CLS[k]}`}>{v}</span>
                  </label>))}
              </div>
            </fieldset>

            <div className="border-t border-line pt-6">
              <SheetSyncCard editorial bare
                docs={(sheets ?? []).map((d: any) => ({ id: d.id, title: d.title, docType: d.doc_type }))}
                driveConnected={driveConnected} />
            </div>
          </div>
        </aside>
      </div>

      <div className="mt-10 flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-line pt-6">
        <PendingButton className="btn btn-primary btn-lg px-8 max-sm:w-full" pendingText="Menyimpan…">Buat tugas</PendingButton>
        <Link href={batal} className="btn btn-ghost btn-lg max-sm:w-full">Batal</Link>
        <p className="text-sm text-muted sm:ml-auto">PIC akan mendapat notifikasi. Tugas muncul di Tugas Saya dan Semua Tugas.</p>
      </div>
    </form>
  );
}
