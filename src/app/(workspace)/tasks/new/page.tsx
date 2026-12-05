
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireMember, perm } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { ErrorBanner, PRIORITY, arr } from '@/components/ui';
import Avatar from '@/components/Avatar';
import PendingButton from '@/components/PendingButton';
import { inputToIso, wibKey } from '@/lib/datetime';
import { keyValid, tampilanValid } from '@/lib/kalender';
import SheetSyncCard from '@/components/task/SheetSyncCard';
import {
  syncTaskToSheet,
  warningOf,
  sheetWarning,
} from '@/lib/documents/task-sync';
import { dbMessage } from '@/lib/documents/server';
import { joinTabRef } from '@/lib/documents/task-sheet';

const schema = z.object({
  title: z.string().trim().min(1, 'Judul wajib diisi').max(200, 'Judul maksimal 200 karakter'),
  description: z.string().max(10000, 'Deskripsi terlalu panjang').optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
  due: z.string().optional(),
  project: z.string().uuid().optional(),
});

const PRIO_CLS: Record<string, string> = {
  low: 'peer-checked:border-line-strong peer-checked:bg-neutral-soft',
  medium: 'peer-checked:border-primary peer-checked:bg-primary-soft peer-checked:text-primary-dark',
  high: 'peer-checked:border-warn peer-checked:bg-warn-soft peer-checked:text-warn',
  urgent: 'peer-checked:border-bad peer-checked:bg-bad-soft peer-checked:text-bad',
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

  const checklist = String(fd.get('checklist') ?? '')
    .split('\n')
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
  let warn: string | null = null;

  if (fd.get('sheet_on') === '1') {
    const doc = String(fd.get('sheet_doc') ?? '');
    const tabName = String(fd.get('sheet_tab') ?? '').trim();

    const tab = joinTabRef(
      tabName,
      String(fd.get('sheet_table') ?? '').trim() || null
    );

    if (!z.string().uuid().safeParse(doc).success || !tabName) {
      warn = 'Spreadsheet atau tab belum dipilih.';
    } else if (tab.length > 100) {
      warn = 'Nama tab + nama tabel terlalu panjang (maksimal 100 huruf). Perpendek judul tabel di sheet.';
    } else {
      const l = await sb.rpc('link_task_sheet', {
        p_task: data,
        p_document: doc,
        p_tab: tab,
      });

      warn = l.error
        ? dbMessage(l.error.message)
        : warningOf(await syncTaskToSheet(sb, data as string));
    }
  }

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

export default async function NewTask({
  searchParams: q,
}: {
  searchParams: {
    error?: string;
    dari?: string;
    tgl?: string;
    v?: string;
    project?: string;
  };
}) {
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

  return (
    <form action={create}>
      {dariKalender && (
        <>
          <input type="hidden" name="_dari" value="calendar" />
          <input type="hidden" name="_v" value={tampilanValid(q.v)} />
          <input type="hidden" name="_tgl" value={tgl} />
        </>
      )}

      {q.project && (
        <input type="hidden" name="_project" value={q.project} />
      )}

      {/* HEADER */}
      <div className="mb-6">
        <Link
          href={batal}
          className="text-xs font-medium text-muted transition hover:text-ink"
        >
          ← {dariKalender ? 'Kembali ke Kalender' : 'Semua Tugas'}
        </Link>

        <h1 className="mt-2 text-[26px] font-semibold tracking-tight text-ink">
          Buat tugas
        </h1>

        <p className="mt-1 text-sm text-muted">
          {tgl
            ? 'Deadline sudah diisi dari tanggal yang Anda pilih di Kalender — bisa diubah.'
            : 'Isi detail tugas, tentukan deadline, lalu pilih siapa yang mengerjakan.'}
        </p>
      </div>

      <ErrorBanner msg={q.error} />

      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">

        {/* KOLOM KIRI */}
        <div className="min-w-0 space-y-4">

          {/* DETAIL TUGAS */}
          <section className="card min-w-0 space-y-5" aria-labelledby="sec-detail">
            <h2 id="sec-detail" className="text-sm font-semibold text-ink">
              Detail tugas
            </h2>

            <div className="min-w-0">
              <label className="label" htmlFor="title">
                Judul *
              </label>

              <input
                id="title"
                name="title"
                required
                maxLength={200}
                autoFocus
                placeholder="Apa yang harus dikerjakan?"
                className="input !min-h-12 text-base font-medium"
              />
            </div>

            <div className="min-w-0">
              <label className="label" htmlFor="description">
                Deskripsi / brief
              </label>

              <textarea
                id="description"
                name="description"
                rows={6}
                placeholder="Tujuan, acuan, dan hasil yang diharapkan"
                className="input"
              />
            </div>
          </section>

          {/* CHECKLIST */}
          <section className="card min-w-0 space-y-3" aria-labelledby="sec-cek">
            <div>
              <h2 id="sec-cek" className="text-sm font-semibold text-ink">
                Checklist
              </h2>

              <p className="mt-0.5 text-xs text-muted">
                Opsional. Satu langkah per baris.
              </p>
            </div>

            <textarea
              id="checklist"
              name="checklist"
              rows={4}
              aria-labelledby="sec-cek"
              placeholder={'Riset referensi\nBuat draf\nRevisi & kirim'}
              className="input"
            />
          </section>
        </div>

        {/* KOLOM KANAN */}
        <div className="min-w-0 space-y-4">

          {/* PENGATURAN */}
          <section className="card min-w-0 space-y-5" aria-labelledby="sec-atur">
            <h2 id="sec-atur" className="text-sm font-semibold text-ink">
              Pengaturan
            </h2>

            <fieldset>
              <legend className="label">Prioritas</legend>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
                {Object.entries(PRIORITY).map(([k, v]) => (
                  <label key={k} className="min-w-0 cursor-pointer">
                    <input
                      type="radio"
                      name="priority"
                      value={k}
                      defaultChecked={k === 'medium'}
                      className="peer sr-only"
                    />

                    <span
                      className={`flex h-10 items-center justify-center rounded-xl border border-line bg-surface text-xs font-medium text-muted transition peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-primary ${PRIO_CLS[k]}`}
                    >
                      {v}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div>
              <label className="label" htmlFor="due">
                Deadline (WIB)
              </label>

              <input
                id="due"
                name="due"
                type="datetime-local"
                defaultValue={tgl ? `${tgl}T17:00` : undefined}
                className="input"
              />
            </div>

            <div>
              <label className="label" htmlFor="project">
                Project
              </label>

              <select
                id="project"
                name="project"
                defaultValue={proyekAwal}
                className="input"
              >
                <option value="">Tanpa project</option>

                {(projects ?? []).map((p: any) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>

              {!projects?.length && (
                <p className="mt-1.5 text-xs text-muted">
                  Belum ada project.{' '}
                  <Link href="/projects" className="underline">
                    Buat project
                  </Link>
                </p>
              )}
            </div>
          </section>

          {/* PIC */}
          <section
            className="card min-w-0 space-y-4"
            aria-labelledby="sec-pic"
          >
            <div className="flex min-w-0 items-start justify-between gap-3">
              <div className="min-w-0">
                <h2
                  id="sec-pic"
                  className="text-sm font-semibold text-ink"
                >
                  PIC
                </h2>

                <p className="mt-1 text-xs text-muted">
                  Pilih satu atau lebih anggota yang bertanggung jawab.
                </p>
              </div>

              <span className="shrink-0 rounded-full bg-primary-soft px-2.5 py-1 text-xs font-medium text-primary">
                Anggota
              </span>
            </div>

            {/* PENCARIAN PIC */}
            <div className="relative min-w-0">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m16 16 4 4" />
              </svg>

              <input
                type="search"
                placeholder="Cari anggota..."
                className="input !min-h-10 pl-9 text-sm"
                aria-label="Cari anggota PIC"
                disabled
              />
            </div>

            <fieldset className="min-w-0 space-y-2">
              <legend className="mb-2 text-xs font-medium text-muted">
                Daftar anggota tim
              </legend>

              <div className="max-h-80 min-w-0 space-y-2 overflow-y-auto overflow-x-hidden pr-1">
                {(members ?? []).map((m: any) => {
                  const pr = arr<any>(m.profiles)[0];

                  return (
                    <label
                      key={m.user_id}
                      className="
                        group flex min-w-0 w-full cursor-pointer
                        items-center gap-3 rounded-xl
                        border border-line bg-surface p-3
                        transition-colors
                        hover:border-primary/50 hover:bg-sunken
                        has-[:checked]:border-primary
                        has-[:checked]:bg-primary-soft/50
                      "
                    >
                      <input
                        type="checkbox"
                        name="assignees"
                        value={m.user_id}
                        className="
                          h-4 w-4 shrink-0 cursor-pointer
                          accent-[rgb(var(--primary-deep))]
                        "
                      />

                      <div className="shrink-0">
                        <Avatar
                          name={pr?.display_name}
                          size="sm"
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink">
                          {pr?.display_name || 'Tanpa nama'}
                        </p>

                        <p className="truncate text-xs text-muted">
                          {pr?.email || '-'}
                        </p>
                      </div>

                      {m.role !== 'member' && (
                        <span
                          className="
                            max-w-24 shrink-0 truncate
                            rounded-md bg-sunken px-2 py-1
                            text-[10px] font-medium text-muted
                          "
                        >
                          {m.role === 'leader'
                            ? 'Leader'
                            : m.role === 'management'
                              ? 'Management'
                              : m.role}
                        </span>
                      )}
                    </label>
                  );
                })}

                {!members?.length && (
                  <div className="rounded-xl border border-dashed border-line p-5 text-center">
                    <p className="text-sm font-medium text-ink">
                      Belum ada anggota aktif
                    </p>

                    <p className="mt-1 text-xs text-muted">
                      Undang anggota melalui halaman Team.
                    </p>
                  </div>
                )}
              </div>
            </fieldset>

            <p className="text-xs leading-relaxed text-muted">
              Kamu bisa memilih lebih dari satu anggota untuk mengerjakan tugas ini.
            </p>
          </section>

          {/* GOOGLE SHEET */}
          <SheetSyncCard
            docs={(sheets ?? []).map((d: any) => ({
              id: d.id,
              title: d.title,
              docType: d.doc_type,
            }))}
            driveConnected={driveConnected}
          />

          {/* ACTION */}
          <div className="flex items-center justify-end gap-2 lg:sticky lg:bottom-4">
            <Link href={batal} className="btn">
              Batal
            </Link>

            <PendingButton
              className="btn btn-primary px-6"
              pendingText="Menyimpan…"
            >
              Simpan tugas
            </PendingButton>
          </div>
        </div>
      </div>
    </form>
  );
}
