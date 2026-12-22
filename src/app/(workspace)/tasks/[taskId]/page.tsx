import TaskTabs from '@/components/TaskTabs';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { requireMember, isMgr, perm } from '@/lib/auth/session';
import { StatusBadge, ErrorBanner, NoticeBanner, Preview, PRIORITY, fmt, arr, isOverdue } from '@/components/ui';
import { whyTransitionBlocked, type TaskStatus, type Role } from '@/lib/permissions/task-status';
import { FileUploader, SubmitButton } from '@/components/UploadBox';
import { setStatus, toggleItem, addComment, submit, review, updateTask, setAssignees, setArchived, deleteTask, addItem, renameItem, deleteItem, editComment, deleteComment, resyncSheet, linkSheet, reviseOwn } from './actions';
import { googleUrl } from '@/lib/documents/link';
import { isoToInput } from '@/lib/datetime';
import DriveFolderLink from '@/components/DriveFolderLink';
import PendingButton from '@/components/PendingButton';
import Avatar, { AvatarMore } from '@/components/Avatar';
import CheckMark, { PeerCheck } from '@/components/CheckMark';
import TautkanSheet from '@/components/task/TautkanSheet';
import Icon from '@/components/Icon';
import TaskStepper from '@/components/task/TaskStepper';
import { ago, colorFor, shortActivity } from '@/lib/activity';
import { tanggalPanjang, tenggatPanjang } from '@/lib/tugas-saya';
import { jenisFile, ukuranFile, SUMBER_FILE } from '@/lib/task-detail';
import WaktuTugasCard, { ReferensiWaktu } from '@/components/waktu/WaktuTugasCard';
import { sesiTerbuka, sesiUntukTugas } from '@/lib/waktu-data';

const H2 = 'section-title-sm';
const SUMMARY = 'cursor-pointer list-none [&::-webkit-details-marker]:hidden';
const MENU_ITEM = 'flex min-h-9 w-full items-center rounded px-3 text-left text-sm font-medium text-ink hover:bg-sunken';

/** Judul bagian: serif besar + keterangan kecil + garis tegas di bawahnya. */
function Judul({ id, title, count, aksi }: { id: string; title: string; count?: string; aksi?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-ink pb-3">
      <div className="flex min-w-0 items-baseline gap-3"><h2 id={id} className="section-title">{title}</h2>{count && <span className="num text-sm text-faint">{count}</span>}</div>
      {aksi && <div className="shrink-0 text-sm font-medium text-primary-dark underline underline-offset-4">{aksi}</div>}
    </div>
  );
}

/** Satu baris pada panel Rincian: label di kiri, nilai di kanan. Bila `edit` diisi, nilai membuka kotak kecil untuk mengubahnya. */
function Baris({ label, children, edit, wide }: { label: string; children: ReactNode; edit?: ReactNode; wide?: boolean }) {
  return (
    <div className="grid grid-cols-[96px_minmax(0,1fr)] items-center gap-3 border-b border-line py-2 text-sm">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0">
        {edit ? (
          <details className="group relative">
            <summary className={`${SUMMARY} -mx-1.5 flex min-h-8 items-center gap-2 rounded px-1.5 hover:bg-sunken group-open:bg-sunken`}>{children}<Icon name="chevron" className="ml-auto h-4 w-4 shrink-0 text-faint" /></summary>
            <div className={`absolute left-0 top-full z-20 mt-2 rounded-lg border border-line bg-surface p-3 shadow-pop ${wide ? 'w-72' : 'w-64'}`}>{edit}</div>
          </details>
        ) : <div className="flex min-h-8 items-center gap-2">{children}</div>}
      </dd>
    </div>
  );
}

/** Baris berkas: kotak jenis, nama, info, tombol Buka. */
function FileRow({ v, url, by }: { v: any; url?: string | null; by?: string | null }) {
  const nama = v.external_url ? v.external_url : v.file_name;
  const info = [SUMBER_FILE(v), ukuranFile(v.file_size), by].filter(Boolean).join(' · ');
  return (
    <div className="flex items-center gap-4 py-3">
      <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded border border-line-strong bg-surface text-xs font-semibold text-ink">{jenisFile(v)}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-base font-medium text-ink" title={nama}>{nama}</p>
        {info && <p className="truncate text-sm text-muted">{info}</p>}
      </div>
      {url ? <a href={url} target="_blank" rel="noopener noreferrer" className="btn btn-sm shrink-0">Buka</a> : <span className="shrink-0 text-xs text-muted">Tidak tersedia</span>}
    </div>
  );
}

/** Tumpukan avatar PIC (maks. 3) + sisa. */
function TumpukPic({ names }: { names: (string | undefined)[] }) {
  return (
    <span className="flex -space-x-1.5" aria-hidden>
      {names.slice(0, 3).map((n, i) => <Avatar key={i} name={n} size="sm" className="ring-2 ring-canvas" />)}
      {names.length > 3 && <AvatarMore n={names.length - 3} className="ring-2 ring-canvas" />}
    </span>
  );
}

export default async function TaskDetail({ params, searchParams }: { params: { taskId: string }; searchParams: { error?: string; warn?: string; tab?: string; sheet?: string } }) {
  const { sb, user, member } = await requireMember();
  const id = params.taskId; const role = member.role as Role; const mgr = isMgr(role); const bisaHapus = perm(member, 'delete');
  const { data: t, error: tErr } = await sb.from('tasks').select('*, projects(name), task_assignees(user_id,profiles!user_id(display_name))').eq('id', id).maybeSingle();
  if (tErr) throw new Error(`Gagal membaca tugas: ${tErr.message}`);   // error asli ditampilkan, bukan disamarkan jadi 404
  if (!t) notFound();   // RLS hides tasks the user may not see (AC-05)
  const [{ data: items }, { data: comments }, { data: subs }, { data: ds }, { data: memberRows }, { data: projectRows }, { data: logs }, { data: sheetLink }] = await Promise.all([
    sb.from('task_checklist_items').select('*').eq('task_id', id).order('position'),
    sb.from('task_comments').select('*, profiles:author_id(display_name)').eq('task_id', id).order('created_at'),
    sb.from('task_submissions').select('*, profiles:submitted_by(display_name), task_reviews(*, profiles:reviewer_id(display_name)), submission_attachments(attachment_versions(*))')
      .eq('task_id', id).order('submission_number', { ascending: false }),
    sb.rpc('drive_status'),   // apakah Google Drive sudah terhubung?
    mgr ? sb.from('workspace_members').select('user_id,profiles(display_name,email)').eq('status', 'active').eq('workspace_id', member.workspace_id) : Promise.resolve({ data: [] as any[] }),
    mgr ? sb.from('projects').select('id,name').order('name') : Promise.resolve({ data: [] as any[] }),
    sb.from('activity_logs').select('id,event_type,metadata,created_at,profiles:actor_id(display_name)').eq('resource_type', 'task').eq('resource_id', id).order('created_at', { ascending: false }).limit(8),
    sb.from('task_sheet_links').select('tab_title,row_number,last_error,documents(title,provider_file_id)').eq('task_id', id).maybeSingle(),
  ]);
  // Tugas yang belum ditautkan ke Spreadsheet: siapkan daftar sheet supaya bisa ditambahkan belakangan (Leader/Management).
  const bisaTautSheet = mgr && !t.archived_at && !sheetLink;
  const { data: sheetDocs } = bisaTautSheet ? await sb.from('documents').select('id,title,doc_type').eq('kind', 'sheet').order('updated_at', { ascending: false }).limit(100) : { data: [] as any[] };
  const archived = !!t.archived_at;
  // PIC saat ini selalu ikut tampil (tercentang) walau sudah bukan role Member, agar tidak terlepas tanpa sengaja saat disimpan.
  const assigneeOptions = new Map<string, string>();
  for (const a of arr<any>(t.task_assignees)) assigneeOptions.set(a.user_id, a.profiles?.display_name ?? a.user_id);
  for (const m of (memberRows ?? []) as any[]) if (!assigneeOptions.has(m.user_id)) assigneeOptions.set(m.user_id, m.profiles?.display_name ?? m.user_id);
  const currentAssignees = new Set(arr<any>(t.task_assignees).map((a) => a.user_id as string));

  const driveReady = !!(ds as { connected: boolean }[] | null)?.[0]?.connected;
  const signed = async (v: any) => v.provider_file_id ? `/api/files/${v.id}` : v.storage_path ? (await sb.storage.from('task-files').createSignedUrl(v.storage_path, 300)).data?.signedUrl : v.external_url;
  const isAssignee = arr<any>(t.task_assignees).some((a) => a.user_id === user.id);
  // Calm Productivity: waktu tercatat & referensi hanya untuk PIC tugas ini (waktu bersifat pribadi).
  // Catatan tipe: cabang kosong dianotasi sebagai tuple eksplisit (bukan `as const`) agar `sesiTugas`
  // tetap bertipe Sesi[] dan kompatibel dengan prop WaktuTugasCard.
  const [sesiTugas, sesiBerjalan, refRes] = isAssignee
    ? await Promise.all([sesiUntukTugas(sb, id), sesiTerbuka(sb), sb.rpc('time_reference', { p_task: id })])
    : ([[], null, { data: null }] as [any[], null, { data: null }]);
  const ref = ((refRes as { data: { stage: string; n: number; avg_seconds: number | null }[] | null }).data ?? [])[0];
  const bolehCatat = isAssignee && !archived && ['not_started', 'todo', 'in_progress', 'revision'].includes(t.status);
  const canSubmit = !archived && (isAssignee || mgr) && ['in_progress', 'revision'].includes(t.status);
  const doneCount = (items ?? []).filter((i: any) => i.done).length;
  const pending = (subs ?? []).find((s: any) => !arr(s.task_reviews).length);
  const cards = await Promise.all((subs ?? []).map(async (s: any) => {
    const vs = arr<any>(s.submission_attachments).map((x: any) => x.attachment_versions).filter(Boolean);
    return { s, vs, urls: await Promise.all(vs.map(signed)), rv: arr<any>(s.task_reviews)[0] };
  }));
  const latest = cards[0];                                   // submission terbaru (daftar diurutkan menurun)
  const nextNo = ((subs ?? [])[0]?.submission_number ?? 0) + 1;
  const pendingCard = cards.find((c: any) => c.s.id === pending?.id);
  const isLeader = role === 'leader';   // Leader: hasil langsung disetujui (tanpa review), tetap bisa dibuka lagi untuk revisi
  const bisaReviseOwn = isLeader && !archived && t.status === 'completed' && (subs ?? [])[0]?.submitted_by === user.id;
  const canReview = mgr && !archived && t.status === 'in_review' && !!pending && pending.submitted_by !== user.id;
  const revisi = t.status === 'revision' && latest?.rv?.decision === 'revision_requested' ? latest.rv : null;

  const moves = (['todo', 'in_progress', 'cancelled'] as TaskStatus[]).map((to) => ({ to, why: whyTransitionBlocked(t.status, to, role, isAssignee) }));
  const pics = arr<any>(t.task_assignees).map((a) => ({ id: a.user_id as string, name: (arr<any>(a.profiles)[0]?.display_name ?? a.profiles?.display_name) as string | undefined }));
  const telat = isOverdue(t);
  const bisaUbahStatus = !archived && !['in_review', 'completed'].includes(t.status) && (isAssignee || mgr);
  const bisaMulai = bisaUbahStatus && ['not_started', 'todo'].includes(t.status) && !moves.find((m) => m.to === 'in_progress')?.why;
  const menuStatus = bisaUbahStatus ? moves.filter((m) => !m.why && t.status !== m.to && !(m.to === 'in_progress' && bisaMulai)) : [];
  const bisaBukaLagi = mgr && !archived && t.status === 'completed';
  const adaMenu = menuStatus.length > 0 || bisaBukaLagi || mgr || bisaHapus;
  const editable = mgr && !archived;
  const picEditable = editable && !['completed', 'cancelled'].includes(t.status);
  const namaProject = t.projects?.name ?? 'Tanpa project';

  // Kalimat pendamping di bawah penunjuk tahap: [kalimat tebal, kelanjutan]
  const subName = pending?.profiles?.display_name as string | undefined;
  const reviewerName = latest?.rv?.profiles?.display_name as string | undefined;
  const picNames = pics.map((p) => p.name).filter(Boolean).join(', ');
  const [catatTebal, catatLanjut]: [string, string] = (() => {
    switch (t.status) {
      case 'in_progress': return isAssignee ? ['Kamu sedang mengerjakan tugas ini.', 'Sudah selesai? Kirim hasilnya untuk di-review.'] : ['Tugas sedang dikerjakan.', picNames ? `PIC: ${picNames}.` : 'Belum ada PIC.'];
      case 'in_review': return ['Menunggu keputusan review.', pending ? `${subName ?? 'PIC'} mengirim submission #${pending.submission_number} ${ago(pending.submitted_at).toLowerCase()}.` : ''];
      case 'revision': return [latest?.rv?.decision === 'approved' ? 'Hasil dibuka kembali untuk revisi.' : `${reviewerName ?? 'Reviewer'} meminta revisi.`, canSubmit ? (isLeader ? 'Perbaiki, lalu kirim ulang.' : 'Perbaiki sesuai catatan di kanan, lalu kirim ulang.') : 'Menunggu PIC mengirim ulang.'];
      case 'completed': return ['Tugas selesai.', latest?.rv && latest.s.submitted_by === latest.rv.reviewer_id ? 'Dikirim Leader, tanpa review.' : reviewerName ? `Disetujui oleh ${reviewerName}.` : ''];
      case 'cancelled': return ['Tugas dibatalkan.', ''];
      default: return ['Tugas belum dimulai.', isAssignee ? 'Tekan “Mulai kerjakan” saat kamu mulai.' : 'Menunggu PIC memulai.'];
    }
  })();

  // Kolom isian tersembunyi agar updateTask (yang selalu menerima semua kolom) tidak menghapus nilai yang tidak sedang diubah.
  const simpan = (...ubah: ('title' | 'description' | 'priority' | 'project' | 'due')[]): ReactNode => (<>
    {!ubah.includes('title') && <input type="hidden" name="title" value={t.title} />}
    {!ubah.includes('description') && <input type="hidden" name="description" value={t.description ?? ''} />}
    {!ubah.includes('priority') && <input type="hidden" name="priority" value={t.priority} />}
    {!ubah.includes('project') && <input type="hidden" name="project" value={t.project_id ?? ''} />}
    {!ubah.includes('due') && <input type="hidden" name="due" value={isoToInput(t.due_at)} />}
  </>);

  const sisaCek = (items?.length ?? 0) - doneCount;
  const sheetDoc = sheetLink ? arr<any>((sheetLink as any).documents)[0] : null;

  const baris = (l: any) => { const nama = arr<any>(l.profiles)[0]?.display_name ?? 'Sistem'; return (
                  <li key={l.id} className="flex gap-4 border-b border-line py-4">
                    <Avatar name={nama} size="md" />
                    <div className="min-w-0"><p className="text-base leading-6 text-ink"><b className="font-semibold">{nama}</b> {shortActivity(l)}</p>
                      <p className="mt-0.5 text-sm text-muted">{ago(l.created_at)}</p></div>
                  </li>); };

  return (
    <>
      {/* ── Kepala: jalan setapak, judul serif, status · tenggat · PIC, tahap ── */}
      <header className="mb-6">
        <p className="text-base text-muted"><Link href={mgr ? '/tasks' : '/my-tasks'} className="hover:text-ink">{mgr ? 'Semua Tugas' : 'Tugas Saya'}</Link> <span aria-hidden className="px-1.5">/</span> <span className="text-primary-dark">{namaProject}</span></p>
        <h1 className="page-title mt-5 max-w-4xl [overflow-wrap:anywhere]">{t.title}</h1>
        <div className="mt-7 flex flex-wrap items-center gap-x-8 gap-y-3 text-base">
          <StatusBadge s={t.status} />
          {t.due_at && <span className="text-muted">Tenggat <b className={`font-semibold ${telat ? 'text-bad' : 'text-ink'}`}>{tenggatPanjang(t.due_at)}</b>{telat && <span className="text-bad"> · Terlambat</span>}</span>}
          {pics.length > 0 && <span className="flex items-center gap-3"><TumpukPic names={pics.map((p) => p.name)} /><b className="font-semibold text-ink">{picNames}</b></span>}
        </div>
        <div className="mt-6 max-w-3xl space-y-3">
          <TaskStepper status={t.status} />
          <p className="text-center text-sm leading-6 text-muted"><b className="font-semibold text-ink">{catatTebal}</b>{catatLanjut && ` ${catatLanjut}`}</p>
        </div>
      </header>
      <hr className="border-ink" />

      <div className="mt-4"><ErrorBanner msg={searchParams.error} /><NoticeBanner msg={searchParams.warn} /></div>
      {archived && <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded border border-line bg-neutral-soft p-3 text-sm">
        <span>Tugas ini diarsipkan ({fmt(t.archived_at)}) dan bersifat baca-saja.</span>
        {mgr && <form action={setArchived.bind(null, id, false)}><PendingButton className="btn btn-sm">Kembalikan dari arsip</PendingButton></form>}</div>}

      <div className="mt-6 grid items-start gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* ════ Kolom kiri: Deskripsi · Daftar periksa · Berkas dan pengajuan · Komentar ════ */}
        <TaskTabs tabs={[
          { id: 'ringkasan', label: 'Ringkasan', isi: <div className="space-y-10">
          <section aria-labelledby="h-desk">
            {editable ? (
              <details className="group">
                <summary className={`${SUMMARY} flex items-baseline justify-between gap-4 border-b border-ink pb-3`}>
                  <h2 id="h-desk" className="section-title">Deskripsi</h2>
                  <span className="shrink-0 text-sm font-medium text-primary-dark underline underline-offset-4"><span className="group-open:hidden">Ubah</span><span className="hidden group-open:inline">Batal</span></span>
                </summary>
                <p className="mt-6 whitespace-pre-wrap text-lg leading-[30px] text-ink group-open:hidden">{t.description || <span className="text-muted">Belum ada deskripsi.</span>}</p>
                <form action={updateTask.bind(null, id)} className="mt-6 hidden space-y-4 group-open:block">
                  {simpan('title', 'description')}
                  <div><label className="label" htmlFor="e-title">Judul *</label><input id="e-title" name="title" defaultValue={t.title} required maxLength={200} className="input" /></div>
                  <div><label className="label" htmlFor="e-desc">Deskripsi</label><textarea id="e-desc" name="description" defaultValue={t.description ?? ''} rows={5} className="input" /></div>
                  <PendingButton className="btn btn-primary">Simpan perubahan</PendingButton>
                </form>
              </details>
            ) : (<>
              <Judul id="h-desk" title="Deskripsi" />
              <p className="mt-6 whitespace-pre-wrap text-lg leading-[30px] text-ink">{t.description || <span className="text-muted">Belum ada deskripsi.</span>}</p></>)}
          </section>

          <section aria-labelledby="h-cek">
            <Judul id="h-cek" title="Daftar periksa" count={items?.length ? `${doneCount} dari ${items.length} selesai` : undefined} />
            {!!items?.length && <div className="h-0.5 bg-line" role="progressbar" aria-label="Progres daftar periksa" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((doneCount / items.length) * 100)}>
              <div className="-mt-px h-[3px] bg-primary-deep" style={{ width: `${Math.round((doneCount / items.length) * 100)}%` }} /></div>}
            {!items?.length && <p className="mt-5 text-base leading-6 text-muted">Belum ada langkah.{mgr && !archived ? ' Pecah tugas jadi langkah kecil agar mudah dipantau.' : ''}</p>}
            {!!items?.length && <ul>
              {items.map((i: any) => (
                <li key={i.id} className="flex flex-wrap items-start gap-x-3 border-b border-line">
                  <form action={toggleItem.bind(null, id, i.id, !i.done)} className="min-w-0 flex-1">
                    <PendingButton disabled={archived || (!isAssignee && !mgr)} aria-pressed={i.done} className="flex min-h-14 w-full items-center gap-4 py-3 text-left text-base leading-6 disabled:opacity-60">
                      <CheckMark on={i.done} /><span className={`min-w-0 ${i.done ? 'text-faint line-through' : 'text-ink'}`}>{i.title}</span></PendingButton></form>
                  {mgr && !archived && (
                    <details className="text-xs open:w-full"><summary className="flex min-h-14 cursor-pointer list-none items-center rounded px-2 text-sm text-muted hover:text-ink [&::-webkit-details-marker]:hidden">Ubah</summary>
                      <div className="flex flex-wrap items-center gap-2 pb-3">
                        <form action={renameItem.bind(null, id, i.id)} className="flex gap-2"><label className="sr-only" htmlFor={`ci-${i.id}`}>Judul item</label>
                          <input id={`ci-${i.id}`} name="title" defaultValue={i.title} required maxLength={300} className="input !min-h-[32px]" /><PendingButton className="btn !min-h-[32px]">Simpan</PendingButton></form>
                        <form action={deleteItem.bind(null, id, i.id)}><PendingButton className="btn btn-danger !min-h-[32px]">Hapus</PendingButton></form></div></details>)}
                </li>))}
            </ul>}
            {mgr && !archived && <form action={addItem.bind(null, id)} className="flex items-center gap-4 border-b border-dashed border-line-strong py-4">
              <span aria-hidden className="h-5 w-5 shrink-0 rounded border border-dashed border-line-strong" />
              <label className="sr-only" htmlFor="new-item">Langkah baru</label>
              <input id="new-item" name="title" required maxLength={300} placeholder="Tambah item daftar periksa" className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-faint" />
              <kbd className="hidden rounded border border-line px-1.5 text-xs text-faint sm:block">Enter</kbd>
              <PendingButton className="sr-only">Tambah</PendingButton></form>}
          </section>

          </div> },
          { id: 'pengajuan', label: 'Berkas', n: cards.length, isi: (
          <section id="pengajuan" aria-labelledby="h-berkas" className="scroll-mt-6">
            <Judul id="h-berkas" title="Berkas dan pengajuan" aksi={canSubmit ? <a href="#kirim-hasil">Unggah berkas</a> : undefined} />
            {!cards.length && <p className="mt-5 text-base text-muted">Belum ada pengajuan.</p>}
            {cards.map(({ s, vs, urls, rv }: any) => (
              <article key={s.id} className="border-b border-line py-5">
                <p className="text-sm text-muted"><b className="font-semibold text-ink">Pengajuan #{s.submission_number}</b> · {s.profiles?.display_name} · {fmt(s.submitted_at)}</p>
                {s.message && <p className="mt-2 whitespace-pre-wrap text-base leading-7 text-ink/90">{s.message}</p>}
                <div className="mt-1 divide-y divide-line">
                  {vs.map((v: any, i: number) => v.text_content
                    ? <p key={v.id} className="whitespace-pre-wrap py-3 text-base">{v.text_content}</p>
                    : <div key={v.id}><FileRow v={v} url={urls[i]} by={s.profiles?.display_name} />
                        {v.mime_type?.startsWith('image/') && urls[i] && <div className="pb-3"><Preview url={urls[i]} mime={v.mime_type} name={v.file_name} /></div>}</div>)}
                </div>
                {rv && <p className={`mt-3 rounded p-3.5 text-sm leading-6 ${rv.decision === 'approved' ? 'bg-ok-soft text-ok' : 'bg-bad-soft text-bad'}`}>
                  {rv.decision === 'approved' ? 'Disetujui' : 'Revisi diminta'} oleh {rv.profiles?.display_name} · {fmt(rv.reviewed_at)}{rv.feedback && <><br />{rv.feedback}</>}</p>}
              </article>))}
          </section>
          ) },
          { id: 'komentar', label: 'Komentar', n: comments?.length ?? 0, isi: (
          <section id="komentar" aria-labelledby="h-kom" className="scroll-mt-6">
            <Judul id="h-kom" title="Komentar" count={String(comments?.length ?? 0)} />
            <div>{(comments ?? []).map((c: any) => {
              const mine = c.author_id === user.id;
              return <div key={c.id} className="flex gap-4 border-b border-line py-5"><Avatar name={c.profiles?.display_name} size="lg" />
                <div className="min-w-0 flex-1"><p className="flex flex-wrap items-baseline gap-x-3"><span className="text-base font-semibold text-ink">{c.profiles?.display_name}</span>
                  <span className="text-sm text-muted">{fmt(c.created_at)}{c.edited_at && ' · diedit'}</span></p>
                  <p className="mt-1 whitespace-pre-wrap text-base leading-7 text-ink">{c.body}</p>
                  {(mine || mgr) && (
                    <details className="mt-1.5 text-xs"><summary className="cursor-pointer py-1 text-muted hover:text-ink">{mine ? 'Ubah / hapus' : 'Hapus'}</summary>
                      <div className="mt-1 flex flex-wrap items-start gap-2">
                        {mine && <form action={editComment.bind(null, id, c.id)} className="flex gap-2"><label className="sr-only" htmlFor={`cm-${c.id}`}>Isi komentar</label>
                          <textarea id={`cm-${c.id}`} name="body" defaultValue={c.body} required maxLength={5000} rows={2} className="input py-2" /><PendingButton className="btn !min-h-[32px]">Simpan</PendingButton></form>}
                        <form action={deleteComment.bind(null, id, c.id)}><PendingButton className="btn btn-danger !min-h-[32px]">Hapus</PendingButton></form></div></details>)}
                </div></div>; })}
              {!comments?.length && <p className="border-b border-line py-5 text-base text-muted">Belum ada komentar.</p>}</div>
            <form action={addComment.bind(null, id)} className="mt-6 rounded border border-line-strong bg-surface focus-within:border-primary focus-within:outline focus-within:outline-2 focus-within:outline-primary/30">
              <label className="sr-only" htmlFor="body">Komentar</label>
              <textarea id="body" name="body" required rows={3} placeholder="Tulis komentar" className="block w-full resize-y rounded bg-transparent px-4 pt-4 text-base outline-none placeholder:text-faint" />
              <div className="flex justify-end p-3"><PendingButton className="btn btn-sm">Kirim</PendingButton></div></form>
          </section>
          ) },
          { id: 'riwayat', label: 'Riwayat', n: logs?.length ?? 0, isi: (
          <section aria-labelledby="h-akt">
            <h2 id="h-akt" className="section-title border-b border-ink pb-3">Riwayat</h2>
            {!logs?.length ? <p className="mt-5 text-base text-muted">Belum ada aktivitas.</p> : (
              <>
                <ul>{(logs as any[]).slice(0, 3).map(baris)}</ul>
                {logs.length > 3 && <details><summary className="cursor-pointer py-3 text-sm font-medium text-primary-dark underline underline-offset-4">Riwayat lainnya ({logs.length - 3})</summary><ul>{(logs as any[]).slice(3).map(baris)}</ul></details>}
              </>)}
          </section>
          ) },
        ]} />

        {/* ════ Kolom kanan: Rincian · aksi sesuai tahap · Riwayat ════ */}
        <aside className="order-first space-y-6 lg:order-none" aria-label="Aksi dan rincian">
          {(bisaMulai || canSubmit || bisaReviseOwn || canReview || adaMenu) && (
            <div className="space-y-3">
              {bisaMulai && <form action={setStatus.bind(null, id, 'in_progress')}><PendingButton className="btn btn-primary btn-lg w-full">Mulai kerjakan</PendingButton></form>}
              {canSubmit && sisaCek > 0 && <p className="text-sm text-muted">Masih ada {sisaCek} item daftar periksa yang belum selesai.</p>}
              {bisaReviseOwn && <form action={reviseOwn.bind(null, id)}><PendingButton className="btn btn-lg w-full" pendingText="Membuka…">Revisi</PendingButton></form>}
              {canReview && <div className="grid grid-cols-2 gap-3">
                <a href="#feedback" className="btn btn-lg">Minta revisi</a>
                <form action={review.bind(null, id, pending!.id)}><input type="hidden" name="decision" value="approved" /><PendingButton className="btn btn-primary btn-lg w-full">Setujui</PendingButton></form></div>}
              {adaMenu && (
                <details className="group relative">
                  <summary className={`btn w-full ${SUMMARY}`} aria-label="Menu tugas">Aksi lain<Icon name="chevron" className="h-4 w-4" /></summary>
                  <div className="absolute inset-x-0 top-full z-20 mt-2 space-y-0.5 rounded-lg border border-line bg-surface p-2 shadow-pop">
                    {menuStatus.map(({ to }) => (
                      <form key={to} action={setStatus.bind(null, id, to)}><PendingButton className={`${MENU_ITEM} ${to === 'cancelled' ? '!text-bad' : ''}`}>
                        {to === 'cancelled' ? 'Batalkan tugas' : to === 'todo' ? 'Kembalikan ke To do' : t.status === 'revision' ? 'Kembali ke Dikerjakan' : 'Mulai kerjakan'}</PendingButton></form>))}
                    {bisaBukaLagi && <form action={setStatus.bind(null, id, 'in_progress')}><PendingButton className={MENU_ITEM}>Buka kembali tugas</PendingButton></form>}
                    {mgr && !archived && <form action={setArchived.bind(null, id, true)}><PendingButton className={MENU_ITEM}>Arsipkan tugas</PendingButton></form>}
                    {bisaHapus && (
                      <details className="rounded open:bg-bad-soft/60">
                        <summary className={`${SUMMARY} flex min-h-9 items-center rounded px-3 text-sm font-medium text-bad hover:bg-bad-soft`}>Hapus tugas…</summary>
                        <div className="space-y-3 px-3 pb-3 pt-1">
                          <p className="text-xs leading-5 text-muted">Salah buat tugas? Hapus permanen beserta checklist, komentar, dan submission-nya. Tidak bisa dibatalkan. Untuk menyimpan riwayat, pakai <b>Arsipkan</b>.</p>
                          <form action={deleteTask.bind(null, id)}><PendingButton className="btn btn-danger w-full" pendingText="Menghapus…">Ya, hapus tugas ini</PendingButton></form>
                        </div>
                      </details>)}
                  </div>
                </details>)}
            </div>)}

          {revisi && (
            <div role="note" className="rounded border border-bad-line bg-bad-soft p-5 text-sm leading-6 text-bad">
              <p className="font-semibold">Catatan revisi dari {revisi.profiles?.display_name ?? 'reviewer'}</p>
              <p className="mt-1 whitespace-pre-wrap">{revisi.feedback}</p>
            </div>)}

          {canSubmit && (
            <form id="kirim-hasil" action={submit.bind(null, id)} className="card scroll-mt-4 space-y-3">
              <div>
                <h2 className={H2}>{t.status === 'revision' ? 'Kirim ulang' : 'Kirim hasil kerja'}</h2>
                <p className="mt-1 text-xs leading-5 text-muted">{t.status === 'revision' ? `Submission baru akan menjadi #${nextNo}.` : isLeader ? 'Sebagai Leader, hasil langsung disetujui tanpa review. Kamu tetap bisa membukanya lagi lewat tombol Revisi.' : 'Setelah dikirim, tugas masuk antrean review.'}</p>
              </div>
              <div className="space-y-2">
                <p className="label !mb-0">File</p>
                {driveReady
                  ? <FileUploader taskId={id} />
                  : <div><label className="sr-only" htmlFor="files">Pilih file</label>
                      <input id="files" name="files" type="file" multiple className="input py-2" />
                      <p className="mt-1.5 text-xs leading-5 text-faint">PDF, gambar, txt/md, docx, xlsx, pptx · maks 10 MB. Hubungkan Google Drive di Settings untuk semua jenis dan ukuran file.</p></div>}
              </div>
              <details>
                <summary className="cursor-pointer text-sm font-medium text-primary-dark underline underline-offset-4">Tambah link atau catatan (opsional)</summary>
                <div className="mt-3 space-y-3">
              <div>
                <label className="label" htmlFor="link">Jika link cantumkan dibawah ini! <span className="font-normal text-faint">(opsional)</span></label>
                <input id="link" name="link" type="url" placeholder="https://…" className="input !bg-sunken" />
              </div>
              <div>
                <label className="label" htmlFor="message">Catatan untuk reviewer <span className="font-normal text-faint">(opsional)</span></label>
                <textarea id="message" name="message" rows={3} placeholder="Tulis hal yang perlu diketahui reviewer" className="input !bg-sunken" />
              </div>
                </div>
              </details>
              <SubmitButton label={isLeader ? (t.status === 'revision' ? 'Kirim ulang' : 'Kirim hasil') : t.status === 'revision' ? 'Kirim ulang untuk review' : 'Kirim untuk review'} className="btn btn-primary w-full" />
              {driveReady && <DriveFolderLink taskId={id} label={`${namaProject} › ${t.title}`} />}
            </form>)}

          {t.status === 'in_review' && pendingCard && (
            <section className="card space-y-4" aria-labelledby="h-review">
              <div>
                <h2 id="h-review" className={H2}>{canReview ? `Review submission #${pendingCard.s.submission_number}` : `Submission #${pendingCard.s.submission_number}`}</h2>
                {!canReview && <p className="mt-1 text-xs leading-5 text-muted">{mgr && pending?.submitted_by === user.id ? 'Kamu yang mengirim submission ini, jadi reviewer lain yang memutuskan.' : 'Menunggu keputusan reviewer.'}</p>}
              </div>
              <div className="space-y-2">
                {pendingCard.vs.map((v: any, i: number) => v.text_content
                  ? <p key={v.id} className="whitespace-pre-wrap rounded bg-sunken p-3 text-sm">{v.text_content}</p>
                  : <FileRow key={v.id} v={v} url={pendingCard.urls[i]} by={pendingCard.s.profiles?.display_name} />)}
                {pendingCard.s.message && <p className="whitespace-pre-wrap rounded bg-sunken p-3 text-sm italic leading-6 text-ink/80">“{pendingCard.s.message}”</p>}
                {!pendingCard.vs.length && !pendingCard.s.message && <p className="text-sm text-muted">Submission tanpa berkas.</p>}
              </div>
              {canReview && (
                <form action={review.bind(null, id, pending!.id)} className="space-y-3">
                  <label className="sr-only" htmlFor="feedback">Feedback</label>
                  <textarea id="feedback" name="feedback" rows={4} placeholder="Feedback (wajib jika meminta revisi)" className="input scroll-mt-24 !bg-sunken" />
                  <div className="grid grid-cols-2 gap-2">
                    <PendingButton name="decision" value="revision_requested" className="btn">Minta revisi</PendingButton>
                    <PendingButton name="decision" value="approved" className="btn btn-primary">Setujui</PendingButton></div>
                </form>)}
            </section>)}

          {t.status === 'completed' && latest && (
            <section className="card space-y-3" aria-labelledby="h-final">
              <h2 id="h-final" className={H2}>Hasil akhir · Submission #{latest.s.submission_number}</h2>
              {latest.vs.map((v: any, i: number) => v.text_content
                ? <p key={v.id} className="whitespace-pre-wrap rounded bg-sunken p-3 text-sm">{v.text_content}</p>
                : <FileRow key={v.id} v={v} url={latest.urls[i]} by={latest.s.profiles?.display_name} />)}
              {latest.s.message && <p className="whitespace-pre-wrap text-sm italic leading-6 text-ink/80">“{latest.s.message}”</p>}
            </section>)}


          <section aria-labelledby="h-rincian">
            <h2 id="h-rincian" className="section-title border-b border-ink pb-3">Rincian</h2>
            <dl>
              <Baris label="Status"><StatusBadge s={t.status} /></Baris>
              <Baris label="PIC" wide edit={picEditable ? (
                <form action={setAssignees.bind(null, id)} className="space-y-2"><fieldset><legend className="label">Pilih PIC</legend>
                  <div className="max-h-56 space-y-1 overflow-y-auto">
                    {[...assigneeOptions].map(([uid, name]) => <label key={uid} className="flex items-center gap-2.5 rounded px-1 py-1.5 text-sm"><input type="checkbox" name="assignees" value={uid} defaultChecked={currentAssignees.has(uid)} className="peer sr-only" /><PeerCheck /><Avatar name={name} size="sm" />{name}</label>)}</div>
                  {!assigneeOptions.size && <p className="text-sm text-muted">Belum ada anggota aktif.</p>}</fieldset>
                  <PendingButton className="btn btn-primary btn-sm w-full">Simpan PIC</PendingButton></form>) : undefined}>
                {pics.length ? <><TumpukPic names={pics.map((p) => p.name)} /><span className="min-w-0 truncate font-medium text-ink">{picNames}</span></> : <span className="text-faint">Belum ada PIC</span>}</Baris>
              <Baris label="Tenggat" edit={editable ? (
                <form action={updateTask.bind(null, id)} className="space-y-2">{simpan('due')}
                  <label className="label" htmlFor="c-due">Tenggat (WIB)</label>
                  <input id="c-due" name="due" type="datetime-local" defaultValue={isoToInput(t.due_at)} className="input" />
                  <PendingButton className="btn btn-primary btn-sm w-full">Simpan</PendingButton></form>) : undefined}>
                {t.due_at ? <span className={`num font-medium ${telat ? 'text-bad' : 'text-ink'}`}>{tenggatPanjang(t.due_at)}</span> : <span className="text-faint">Atur tanggal</span>}</Baris>
              <Baris label="Prioritas" edit={editable ? (
                <form action={updateTask.bind(null, id)} className="space-y-2">{simpan('priority')}
                  <label className="label" htmlFor="c-priority">Prioritas</label>
                  <select id="c-priority" name="priority" defaultValue={t.priority} className="input">{Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                  <PendingButton className="btn btn-primary btn-sm w-full">Simpan</PendingButton></form>) : undefined}>
                <span className={`font-medium ${t.priority === 'urgent' ? 'text-bad' : t.priority === 'high' ? 'text-warn' : 'text-ink'}`}>{PRIORITY[t.priority]}</span></Baris>
              <Baris label="Project" edit={editable ? (
                <form action={updateTask.bind(null, id)} className="space-y-2">{simpan('project')}
                  <label className="label" htmlFor="c-project">Pindahkan ke project</label>
                  <select id="c-project" name="project" defaultValue={t.project_id ?? ''} className="input"><option value="">Tanpa project</option>
                    {(projectRows ?? []).map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
                  <PendingButton className="btn btn-primary btn-sm w-full">Simpan</PendingButton></form>) : undefined}>
                <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: t.project_id ? colorFor(t.project_id) : 'transparent', border: t.project_id ? undefined : '1px dashed rgb(var(--line-strong))' }} />
                <span className="min-w-0 truncate font-medium text-ink">{namaProject}</span></Baris>
              <Baris label="Spreadsheet">
                {sheetLink
                  ? (sheetDoc?.provider_file_id ? <a href={googleUrl('sheet', sheetDoc.provider_file_id)} target="_blank" rel="noopener noreferrer" className="min-w-0 truncate font-medium text-ink underline underline-offset-4">{sheetDoc.title}</a> : <span className="min-w-0 truncate font-medium text-ink">{sheetDoc?.title}</span>)
                  : <span className="text-faint">Belum ditautkan</span>}</Baris>
              <Baris label="Dibuat"><span className="num text-ink">{tanggalPanjang(t.created_at)}</span></Baris>
            </dl>
            {sheetLink && (
              <div className="mt-3 text-sm text-muted">
                Tab {(sheetLink as any).tab_title}{(sheetLink as any).row_number ? <> · baris {(sheetLink as any).row_number}</> : ' · baris belum dibuat'}
                {(sheetLink as any).last_error && <span className="mt-1 block text-xs text-warn">Sinkron terakhir gagal: {(sheetLink as any).last_error}</span>}
                {mgr && !archived && <form action={resyncSheet.bind(null, id)} className="mt-2"><PendingButton className="btn btn-sm" pendingText="Menyinkronkan…">Sinkronkan ulang</PendingButton></form>}
              </div>)}
          </section>

          {bisaTautSheet && <TautkanSheet action={linkSheet.bind(null, id)} docs={((sheetDocs ?? []) as any[]).map((d) => ({ id: d.id, title: d.title, docType: d.doc_type }))} driveConnected={driveReady} openAwal={!!searchParams.sheet} />}

          {isAssignee && (
            <>
              <WaktuTugasCard taskId={id} sesiTugas={sesiTugas} aktif={sesiBerjalan ? { task_id: sesiBerjalan.task_id, kind: sesiBerjalan.kind } : null} bolehCatat={bolehCatat} back={`/tasks/${id}`} />
              {ref?.avg_seconds ? <ReferensiWaktu tahap={ref.stage} n={ref.n} rata={ref.avg_seconds} /> : null}
            </>)}

        </aside>
      </div>
    </>
  );
}
