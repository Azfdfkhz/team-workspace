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
import Avatar from '@/components/Avatar';
import CheckMark, { PeerCheck } from '@/components/CheckMark';
import TautkanSheet from '@/components/task/TautkanSheet';
import Icon from '@/components/Icon';
import TaskStepper from '@/components/task/TaskStepper';
import { ago, shortActivity } from '@/lib/activity';
import { jenisFile, ukuranFile, SUMBER_FILE } from '@/lib/task-detail';
import WaktuTugasCard, { ReferensiWaktu } from '@/components/waktu/WaktuTugasCard';
import { sesiTerbuka, sesiUntukTugas } from '@/lib/waktu-data';

type Tab = 'detail' | 'submission' | 'komentar';
const H2 = 'text-base font-semibold text-ink';
const CHIP = 'inline-flex min-h-8 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1 text-xs';
const SUMMARY = 'cursor-pointer list-none [&::-webkit-details-marker]:hidden';
const MENU_ITEM = 'flex min-h-9 w-full items-center rounded-xl px-3 text-left text-sm font-medium text-ink hover:bg-sunken';

/** Satu "chip" info (Project / Prioritas / Deadline / PIC). Bila `edit` diisi, chip membuka kotak kecil untuk mengubahnya. */
function Chip({ label, children, edit, wide }: { label: string; children: ReactNode; edit?: ReactNode; wide?: boolean }) {
  const isi = <><span className="text-muted">{label}</span>{children}{edit && <Icon name="chevron" className="h-3.5 w-3.5 text-muted" />}</>;
  if (!edit) return <span className={CHIP}>{isi}</span>;
  return (
    <details className="group relative">
      <summary className={`${CHIP} ${SUMMARY} hover:border-line-strong group-open:border-primary`}>{isi}</summary>
      <div className={`absolute left-0 top-full z-20 mt-2 rounded-2xl border border-line bg-surface p-3 shadow-card ${wide ? 'w-72' : 'w-64'}`}>{edit}</div>
    </details>
  );
}

/** Baris berkas pada kartu review / riwayat submission: lencana jenis, nama, info, tombol Buka. */
function FileRow({ v, url, by }: { v: any; url?: string | null; by?: string | null }) {
  const nama = v.external_url ? v.external_url : v.file_name;
  const info = [SUMBER_FILE(v), ukuranFile(v.file_size), by].filter(Boolean).join(' · ');
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-sunken p-3">
      <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-xs font-bold text-ink">{jenisFile(v)}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-ink" title={nama}>{nama}</p>
        {info && <p className="truncate text-xs text-muted">{info}</p>}
      </div>
      {url ? <a href={url} target="_blank" rel="noopener noreferrer" className="btn btn-sm shrink-0">Buka</a> : <span className="shrink-0 text-xs text-muted">Tidak tersedia</span>}
    </div>
  );
}

export default async function TaskDetail({ params, searchParams }: { params: { taskId: string }; searchParams: { error?: string; warn?: string; tab?: string; sheet?: string } }) {
  const { sb, user, member } = await requireMember();
  const id = params.taskId; const role = member.role as Role; const mgr = isMgr(role); const bisaHapus = perm(member, 'delete');
  const tab: Tab = searchParams.tab === 'submission' || searchParams.tab === 'komentar' ? searchParams.tab : 'detail';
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

  const tabs: [Tab, string, number | null][] = [['detail', 'Detail', null], ['submission', 'Submission', subs?.length ?? 0], ['komentar', 'Komentar', comments?.length ?? 0]];

  return (
    <>
      {/* ── Ringkasan: judul, status, aksi utama, tahap, info ── */}
      <header className="card mb-5 space-y-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
          <div className="min-w-0 flex-1 basis-72">
            <p className="text-xs leading-4 text-muted"><Link href={mgr ? '/tasks' : '/my-tasks'} className="hover:text-ink">{mgr ? 'Semua Tugas' : 'Tugas Saya'}</Link> / {namaProject}</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
              <h1 className="page-title min-w-0 leading-snug [overflow-wrap:anywhere]">{t.title}</h1>
              <StatusBadge s={t.status} />
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2 max-sm:w-full">
            {bisaMulai && <form action={setStatus.bind(null, id, 'in_progress')}><PendingButton className="btn btn-primary">Mulai kerjakan</PendingButton></form>}
            {canSubmit && <a href="#kirim-hasil" className="btn btn-primary">{t.status === 'revision' ? 'Kirim ulang' : isLeader ? 'Kirim hasil' : 'Kirim untuk review'}</a>}
            {bisaReviseOwn && <form action={reviseOwn.bind(null, id)}><PendingButton className="btn" pendingText="Membuka…">Revisi</PendingButton></form>}
            {canReview && <>
              <a href="#feedback" className="btn">Minta revisi</a>
              <form action={review.bind(null, id, pending!.id)}><input type="hidden" name="decision" value="approved" /><PendingButton className="btn btn-primary">Setujui</PendingButton></form>
            </>}
            {adaMenu && (
              <details className="group relative">
                <summary className={`btn btn-icon ${SUMMARY}`} aria-label="Menu tugas"><Icon name="more" className="h-5 w-5" /></summary>
                <div className="absolute right-0 top-full z-20 mt-2 w-64 space-y-0.5 rounded-2xl border border-line bg-surface p-2 shadow-card">
                  {menuStatus.map(({ to }) => (
                    <form key={to} action={setStatus.bind(null, id, to)}><PendingButton className={`${MENU_ITEM} ${to === 'cancelled' ? '!text-bad' : ''}`}>
                      {to === 'cancelled' ? 'Batalkan tugas' : to === 'todo' ? 'Kembalikan ke To do' : t.status === 'revision' ? 'Kembali ke Dikerjakan' : 'Mulai kerjakan'}</PendingButton></form>))}
                  {bisaBukaLagi && <form action={setStatus.bind(null, id, 'in_progress')}><PendingButton className={MENU_ITEM}>Buka kembali tugas</PendingButton></form>}
                  {mgr && !archived && <form action={setArchived.bind(null, id, true)}><PendingButton className={MENU_ITEM}>Arsipkan tugas</PendingButton></form>}
                  {bisaHapus && (
                    <details className="rounded-xl open:bg-bad-soft/60">
                      <summary className={`${SUMMARY} flex min-h-9 items-center rounded-xl px-3 text-sm font-medium text-bad hover:bg-bad-soft`}>Hapus tugas…</summary>
                      <div className="space-y-3 px-3 pb-3 pt-1">
                        <p className="text-xs leading-5 text-muted">Salah buat tugas? Hapus permanen beserta checklist, komentar, dan submission-nya. Tidak bisa dibatalkan. Untuk menyimpan riwayat, pakai <b>Arsipkan</b>.</p>
                        <form action={deleteTask.bind(null, id)}><PendingButton className="btn btn-danger w-full" pendingText="Menghapus…">Ya, hapus tugas ini</PendingButton></form>
                      </div>
                    </details>)}
                </div>
              </details>)}
          </div>
        </div>

        <div className="space-y-3 rounded-2xl bg-sunken/60 px-4 py-4 sm:px-8">
          <TaskStepper status={t.status} />
          <p className="mx-auto max-w-xl text-center text-sm leading-6 text-muted"><b className="font-semibold text-ink">{catatTebal}</b>{catatLanjut && ` ${catatLanjut}`}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Chip label="Project" edit={editable ? (
            <form action={updateTask.bind(null, id)} className="space-y-2">{simpan('project')}
              <label className="label" htmlFor="c-project">Pindahkan ke project</label>
              <select id="c-project" name="project" defaultValue={t.project_id ?? ''} className="input"><option value="">Tanpa project</option>
                {(projectRows ?? []).map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
              <PendingButton className="btn btn-primary btn-sm w-full">Simpan</PendingButton></form>) : undefined}>
            <b className="font-semibold text-ink">{namaProject}</b></Chip>
          <Chip label="Prioritas" edit={editable ? (
            <form action={updateTask.bind(null, id)} className="space-y-2">{simpan('priority')}
              <label className="label" htmlFor="c-priority">Prioritas</label>
              <select id="c-priority" name="priority" defaultValue={t.priority} className="input">{Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              <PendingButton className="btn btn-primary btn-sm w-full">Simpan</PendingButton></form>) : undefined}>
            <b className={`font-semibold ${t.priority === 'urgent' ? 'text-bad' : t.priority === 'high' ? 'text-warn' : 'text-ink'}`}>{PRIORITY[t.priority]}</b></Chip>
          <Chip label="Deadline" edit={editable ? (
            <form action={updateTask.bind(null, id)} className="space-y-2">{simpan('due')}
              <label className="label" htmlFor="c-due">Deadline (WIB)</label>
              <input id="c-due" name="due" type="datetime-local" defaultValue={isoToInput(t.due_at)} className="input" />
              <PendingButton className="btn btn-primary btn-sm w-full">Simpan</PendingButton></form>) : undefined}>
            <b className={`font-semibold ${telat ? 'text-bad' : 'text-ink'}`}>{t.due_at ? fmt(t.due_at) : 'Atur tanggal'}{telat && ' · Terlambat'}</b></Chip>
          <Chip label="PIC" wide edit={picEditable ? (
            <form action={setAssignees.bind(null, id)} className="space-y-2"><fieldset><legend className="label">Pilih PIC</legend>
              <div className="max-h-56 space-y-1 overflow-y-auto">
                {[...assigneeOptions].map(([uid, name]) => <label key={uid} className="flex items-center gap-2.5 rounded-lg px-1 py-1.5 text-sm"><input type="checkbox" name="assignees" value={uid} defaultChecked={currentAssignees.has(uid)} className="peer sr-only" /><PeerCheck /><Avatar name={name} size="sm" />{name}</label>)}</div>
              {!assigneeOptions.size && <p className="text-sm text-muted">Belum ada anggota aktif.</p>}</fieldset>
              <PendingButton className="btn btn-primary btn-sm w-full">Simpan PIC</PendingButton></form>) : undefined}>
            {pics.length
              ? <><Avatar name={pics[0].name} size="sm" className="!h-5 !w-5 !text-xs" /><b className="max-w-[9rem] truncate font-semibold text-ink">{pics[0].name}</b>{pics.length > 1 && <span className="text-muted">+{pics.length - 1}</span>}</>
              : <b className="font-semibold text-ink">Belum ada PIC</b>}</Chip>
        </div>
      </header>

      <ErrorBanner msg={searchParams.error} />
      <NoticeBanner msg={searchParams.warn} />
      {sheetLink && (() => { const d = arr<any>((sheetLink as any).documents)[0]; return (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface p-3 text-sm">
          <span className="min-w-0 text-muted">Tersimpan di Spreadsheet{' '}
            {d?.provider_file_id ? <a href={googleUrl('sheet', d.provider_file_id)} target="_blank" rel="noopener noreferrer" className="font-medium text-ink underline">{d.title}</a> : <b className="text-ink">{d?.title}</b>}
            {' · '}tab {(sheetLink as any).tab_title}{(sheetLink as any).row_number ? <> · baris {(sheetLink as any).row_number}</> : ' · baris belum dibuat'}
            {(sheetLink as any).last_error && <span className="mt-1 block text-xs text-warn">Sinkron terakhir gagal: {(sheetLink as any).last_error}</span>}</span>
          {mgr && !archived && <form action={resyncSheet.bind(null, id)}><PendingButton className="btn btn-sm" pendingText="Menyinkronkan…">Sinkronkan ulang</PendingButton></form>}
        </div>); })()}
      {bisaTautSheet && <TautkanSheet action={linkSheet.bind(null, id)} docs={((sheetDocs ?? []) as any[]).map((d) => ({ id: d.id, title: d.title, docType: d.doc_type }))} driveConnected={driveReady} openAwal={!!searchParams.sheet} />}
      {archived && <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-neutral-soft p-3 text-sm">
        <span>Tugas ini diarsipkan ({fmt(t.archived_at)}) dan bersifat baca-saja.</span>
        {mgr && <form action={setArchived.bind(null, id, false)}><PendingButton className="btn btn-sm">Kembalikan dari arsip</PendingButton></form>}</div>}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* ════ Kolom kiri: tab Detail / Submission / Komentar ════ */}
        <div className="min-w-0">
          <nav aria-label="Bagian tugas" className="mb-5 flex gap-7 overflow-x-auto border-b border-line px-1 text-sm">
            {tabs.map(([k, nama, n]) => (
              <Link key={k} href={k === 'detail' ? `/tasks/${id}` : `/tasks/${id}?tab=${k}`} scroll={false} aria-current={tab === k ? 'page' : undefined}
                className={`-mb-px shrink-0 whitespace-nowrap border-b-2 pb-3 pt-1 font-medium transition-colors ${tab === k ? 'border-primary-deep text-primary-deep' : 'border-transparent text-muted hover:text-ink'}`}>
                {nama}{n !== null && <span className="font-normal"> · {n}</span>}</Link>))}
          </nav>

          {tab === 'detail' && (
            <div className="space-y-5">
              {editable ? (
                <details className="group card">
                  <summary className={`${SUMMARY} flex items-center justify-between`}>
                    <h2 className={H2}>Deskripsi</h2>
                    <span className="btn btn-sm shrink-0"><span className="group-open:hidden">Edit</span><span className="hidden group-open:inline">Batal</span></span>
                  </summary>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-ink/90 group-open:hidden">{t.description || <span className="text-muted">Belum ada deskripsi.</span>}</p>
                  <form action={updateTask.bind(null, id)} className="mt-3 hidden space-y-3 group-open:block">
                    {simpan('title', 'description')}
                    <div><label className="label" htmlFor="e-title">Judul *</label><input id="e-title" name="title" defaultValue={t.title} required maxLength={200} className="input" /></div>
                    <div><label className="label" htmlFor="e-desc">Deskripsi</label><textarea id="e-desc" name="description" defaultValue={t.description ?? ''} rows={5} className="input" /></div>
                    <PendingButton className="btn btn-primary">Simpan perubahan</PendingButton>
                  </form>
                </details>
              ) : (
                <section className="card"><h2 className={`${H2} mb-3`}>Deskripsi</h2>
                  <p className="whitespace-pre-wrap text-sm leading-7 text-ink/90">{t.description || <span className="text-muted">Belum ada deskripsi.</span>}</p></section>)}

              <section className="card" aria-labelledby="h-cek">
                <h2 id="h-cek" className={`${H2} flex items-center justify-between gap-3`}>Checklist <span className="text-xs font-normal text-muted">{doneCount}/{items?.length ?? 0}</span></h2>
                {!!items?.length && <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-label="Progres checklist" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((doneCount / items.length) * 100)}>
                  <div className="h-full rounded-full bg-primary-deep" style={{ width: `${Math.round((doneCount / items.length) * 100)}%` }} /></div>}
                {!items?.length && <p className="mt-2 text-sm leading-6 text-muted">Belum ada langkah.{mgr && !archived ? ' Pecah tugas jadi langkah kecil agar mudah dipantau.' : ''}</p>}
                {!!items?.length && <ul className="mt-3 divide-y divide-line">
                  {items.map((i: any) => (
                    <li key={i.id} className="flex flex-wrap items-start gap-x-3 py-1">
                      <form action={toggleItem.bind(null, id, i.id, !i.done)} className="min-w-0 flex-1">
                        <PendingButton disabled={archived || (!isAssignee && !mgr)} aria-pressed={i.done} className="flex min-h-10 w-full items-start gap-3 py-2 text-left text-sm leading-6 disabled:opacity-60">
                          <CheckMark on={i.done} /><span className={`min-w-0 ${i.done ? 'text-muted line-through' : 'text-ink'}`}>{i.title}</span></PendingButton></form>
                      {mgr && !archived && (
                        <details className="text-xs open:w-full"><summary className="flex min-h-10 cursor-pointer list-none items-center rounded-lg px-2 text-muted hover:text-ink [&::-webkit-details-marker]:hidden">Edit</summary>
                          <div className="flex flex-wrap items-center gap-2 pb-2">
                            <form action={renameItem.bind(null, id, i.id)} className="flex gap-2"><label className="sr-only" htmlFor={`ci-${i.id}`}>Judul item</label>
                              <input id={`ci-${i.id}`} name="title" defaultValue={i.title} required maxLength={300} className="input !min-h-[32px]" /><PendingButton className="btn !min-h-[32px]">Simpan</PendingButton></form>
                            <form action={deleteItem.bind(null, id, i.id)}><PendingButton className="btn btn-danger !min-h-[32px]">Hapus</PendingButton></form></div></details>)}
                    </li>))}
                </ul>}
                {mgr && !archived && <form action={addItem.bind(null, id)} className={`flex gap-2 ${items?.length ? 'mt-4 border-t border-line pt-4' : 'mt-4'}`}><label className="sr-only" htmlFor="new-item">Langkah baru</label>
                  <input id="new-item" name="title" required maxLength={300} placeholder="Tambah langkah..." className="input !bg-sunken" />
                  <PendingButton className="btn btn-primary shrink-0 px-5">Tambah</PendingButton></form>}
              </section>
            </div>)}

          {tab === 'submission' && (
            <div className="space-y-5">
              {!cards.length && <p className="card text-sm text-muted">Belum ada submission.</p>}
              {cards.map(({ s, vs, urls, rv }: any) => (
                <article key={s.id} className="card space-y-4">
                  <div><p className="text-sm font-semibold">Submission #{s.submission_number}</p>
                    <p className="mt-0.5 text-xs text-muted">{s.profiles?.display_name} · {fmt(s.submitted_at)}</p></div>
                  {s.message && <p className="whitespace-pre-wrap text-sm leading-6 text-ink/90">{s.message}</p>}
                  {vs.map((v: any, i: number) => v.text_content
                    ? <p key={v.id} className="whitespace-pre-wrap rounded-2xl bg-sunken p-3 text-sm">{v.text_content}</p>
                    : <div key={v.id} className="space-y-2"><FileRow v={v} url={urls[i]} by={s.profiles?.display_name} />
                        {v.mime_type?.startsWith('image/') && urls[i] && <Preview url={urls[i]} mime={v.mime_type} name={v.file_name} />}</div>)}
                  {rv && <p className={`rounded-2xl p-3.5 text-sm leading-6 ${rv.decision === 'approved' ? 'bg-ok-soft text-ok' : 'bg-bad-soft text-bad'}`}>
                    {rv.decision === 'approved' ? 'Disetujui' : 'Revisi diminta'} oleh {rv.profiles?.display_name} · {fmt(rv.reviewed_at)}{rv.feedback && <><br />{rv.feedback}</>}</p>}
                </article>))}
            </div>)}

          {tab === 'komentar' && (
            <section className="card" aria-labelledby="h-kom"><h2 id="h-kom" className={`${H2} mb-3`}>Komentar <span className="font-normal text-muted">({comments?.length ?? 0})</span></h2>
              <div className="mb-5 space-y-5">{(comments ?? []).map((c: any) => {
                const mine = c.author_id === user.id;
                return <div key={c.id} className="flex gap-3 text-sm"><Avatar name={c.profiles?.display_name} size="sm" />
                  <div className="min-w-0 flex-1"><p className="flex flex-wrap items-baseline gap-x-2"><span className="font-semibold">{c.profiles?.display_name}</span>
                  <span className="text-xs text-muted">{fmt(c.created_at)}{c.edited_at && ' · diedit'}</span></p><p className="mt-1 whitespace-pre-wrap leading-6">{c.body}</p>
                  {(mine || mgr) && (
                    <details className="mt-1.5 text-xs"><summary className="cursor-pointer py-1 text-muted hover:text-ink">{mine ? 'Edit / hapus' : 'Hapus'}</summary>
                      <div className="mt-1 flex flex-wrap items-start gap-2">
                        {mine && <form action={editComment.bind(null, id, c.id)} className="flex gap-2"><label className="sr-only" htmlFor={`cm-${c.id}`}>Isi komentar</label>
                          <textarea id={`cm-${c.id}`} name="body" defaultValue={c.body} required maxLength={5000} rows={2} className="input py-2" /><PendingButton className="btn !min-h-[32px]">Simpan</PendingButton></form>}
                        <form action={deleteComment.bind(null, id, c.id)}><PendingButton className="btn btn-danger !min-h-[32px]">Hapus</PendingButton></form></div></details>)}
                  </div></div>; })}
                {!comments?.length && <p className="text-sm text-muted">Belum ada komentar.</p>}</div>
              <form action={addComment.bind(null, id)} className="flex gap-3 border-t border-line pt-4"><label className="sr-only" htmlFor="body">Komentar</label>
                <input id="body" name="body" required className="input" placeholder="Tulis komentar" /><PendingButton className="btn">Kirim</PendingButton></form></section>)}
        </div>

        {/* ════ Kolom kanan: kartu aksi sesuai tahap + Aktivitas ════ */}
        <aside className="space-y-5" aria-label="Aksi dan aktivitas">
          {isAssignee && (
            <>
              <WaktuTugasCard taskId={id} sesiTugas={sesiTugas} aktif={sesiBerjalan ? { task_id: sesiBerjalan.task_id, kind: sesiBerjalan.kind } : null} bolehCatat={bolehCatat} back={`/tasks/${id}`} />
              {ref?.avg_seconds ? <ReferensiWaktu tahap={ref.stage} n={ref.n} rata={ref.avg_seconds} /> : null}
            </>)}

          {revisi && (
            <div role="note" className="rounded-2xl border border-bad-line bg-bad-soft p-5 text-sm leading-6 text-bad">
              <p className="font-semibold">Catatan revisi dari {revisi.profiles?.display_name ?? 'reviewer'}</p>
              <p className="mt-1 whitespace-pre-wrap">{revisi.feedback}</p>
            </div>)}

          {canSubmit && (
            <form id="kirim-hasil" action={submit.bind(null, id)} className="card scroll-mt-4 space-y-5">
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
              <div>
                <label className="label" htmlFor="link">Link desain <span className="font-normal text-faint">(opsional)</span></label>
                <input id="link" name="link" type="url" placeholder="https://…" className="input !bg-sunken" />
              </div>
              <div>
                <label className="label" htmlFor="message">Catatan untuk reviewer <span className="font-normal text-faint">(opsional)</span></label>
                <textarea id="message" name="message" rows={3} placeholder="Tulis hal yang perlu diketahui reviewer" className="input !bg-sunken" />
              </div>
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
                  ? <p key={v.id} className="whitespace-pre-wrap rounded-2xl bg-sunken p-3 text-sm">{v.text_content}</p>
                  : <FileRow key={v.id} v={v} url={pendingCard.urls[i]} by={pendingCard.s.profiles?.display_name} />)}
                {pendingCard.s.message && <p className="whitespace-pre-wrap rounded-2xl bg-sunken p-3 text-sm italic leading-6 text-ink/80">“{pendingCard.s.message}”</p>}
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
                ? <p key={v.id} className="whitespace-pre-wrap rounded-2xl bg-sunken p-3 text-sm">{v.text_content}</p>
                : <FileRow key={v.id} v={v} url={latest.urls[i]} by={latest.s.profiles?.display_name} />)}
              {latest.s.message && <p className="whitespace-pre-wrap text-sm italic leading-6 text-ink/80">“{latest.s.message}”</p>}
            </section>)}

          <section className="card" aria-labelledby="h-akt">
            <h2 id="h-akt" className={`${H2} mb-3`}>Aktivitas</h2>
            {!logs?.length ? <p className="text-sm text-muted">Belum ada aktivitas.</p> : (
              <ul className="relative space-y-4 before:absolute before:bottom-1 before:left-[3px] before:top-2 before:w-px before:bg-line">
                {(logs as any[]).map((l) => (
                  <li key={l.id} className="relative flex gap-3">
                    <span aria-hidden className="relative z-10 mt-[7px] h-[7px] w-[7px] shrink-0 rounded-full bg-primary-deep" />
                    <div className="min-w-0"><p className="text-sm font-medium leading-5 text-ink">{shortActivity(l)}</p>
                      <p className="mt-0.5 text-xs text-muted">{arr<any>(l.profiles)[0]?.display_name ?? 'Sistem'} · {ago(l.created_at)}</p></div>
                  </li>))}
              </ul>)}
          </section>
        </aside>
      </div>
    </>
  );
}