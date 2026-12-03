import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireMember, isMgr } from '@/lib/auth/session';
import { StatusBadge, ErrorBanner, Preview, PRIORITY, fmt, arr, isOverdue } from '@/components/ui';
import { whyTransitionBlocked, type TaskStatus, type Role } from '@/lib/permissions/task-status';
import { FileUploader, SubmitButton } from '@/components/UploadBox';
import { setStatus, toggleItem, addComment, submit, review, updateTask, setAssignees, setArchived, deleteTask, addItem, renameItem, deleteItem, editComment, deleteComment } from './actions';
import { isoToInput } from '@/lib/datetime';
import DriveFolderLink from '@/components/DriveFolderLink';
import PendingButton from '@/components/PendingButton';
import Avatar from '@/components/Avatar';

export default async function TaskDetail({ params, searchParams }: { params: { taskId: string }; searchParams: { error?: string } }) {
  const { sb, user, member } = await requireMember();
  const id = params.taskId; const role = member.role as Role; const mgr = isMgr(role);
  const { data: t, error: tErr } = await sb.from('tasks').select('*, projects(name), task_assignees(user_id,profiles!user_id(display_name))').eq('id', id).maybeSingle();
  if (tErr) throw new Error(`Gagal membaca tugas: ${tErr.message}`);   // error asli ditampilkan, bukan disamarkan jadi 404
  if (!t) notFound();   // RLS hides tasks the user may not see (AC-05)
  const [{ data: items }, { data: comments }, { data: subs }, { data: ds }, { data: memberRows }, { data: projectRows }] = await Promise.all([
    sb.from('task_checklist_items').select('*').eq('task_id', id).order('position'),
    sb.from('task_comments').select('*, profiles:author_id(display_name)').eq('task_id', id).order('created_at'),
    sb.from('task_submissions').select('*, profiles:submitted_by(display_name), task_reviews(*, profiles:reviewer_id(display_name)), submission_attachments(attachment_versions(*))')
      .eq('task_id', id).order('submission_number', { ascending: false }),
    sb.rpc('drive_status'),   // apakah Google Drive sudah terhubung?
    mgr ? sb.from('workspace_members').select('user_id,profiles(display_name,email)').eq('role', 'member').eq('status', 'active') : Promise.resolve({ data: [] as any[] }),
    mgr ? sb.from('projects').select('id,name').order('name') : Promise.resolve({ data: [] as any[] }),
  ]);
  const archived = !!t.archived_at;
  // PIC saat ini selalu ikut tampil (tercentang) walau sudah bukan role Member, agar tidak terlepas tanpa sengaja saat disimpan.
  const assigneeOptions = new Map<string, string>();
  for (const a of arr<any>(t.task_assignees)) assigneeOptions.set(a.user_id, a.profiles?.display_name ?? a.user_id);
  for (const m of (memberRows ?? []) as any[]) if (!assigneeOptions.has(m.user_id)) assigneeOptions.set(m.user_id, m.profiles?.display_name ?? m.user_id);
  const currentAssignees = new Set(arr<any>(t.task_assignees).map((a) => a.user_id as string));

  const driveReady = !!(ds as { connected: boolean }[] | null)?.[0]?.connected;
  const signed = async (v: any) => v.provider_file_id ? `/api/files/${v.id}` : v.storage_path ? (await sb.storage.from('task-files').createSignedUrl(v.storage_path, 300)).data?.signedUrl : v.external_url;
  const isAssignee = arr<any>(t.task_assignees).some((a) => a.user_id === user.id);
  const canSubmit = !archived && (isAssignee || mgr) && ['in_progress', 'revision'].includes(t.status);
  const doneCount = (items ?? []).filter((i: any) => i.done).length;
  const pending = (subs ?? []).find((s: any) => !arr(s.task_reviews).length);
  const cards = await Promise.all((subs ?? []).map(async (s: any) => {
    const vs = arr<any>(s.submission_attachments).map((x: any) => x.attachment_versions).filter(Boolean);
    return { s, vs, urls: await Promise.all(vs.map(signed)), rv: arr<any>(s.task_reviews)[0] };
  }));
  const reasons: string[] = [];
  const moves = (['todo', 'in_progress', 'cancelled'] as TaskStatus[]).map((to) => {
    const why = whyTransitionBlocked(t.status, to, role, isAssignee); if (why) reasons.push(`${to}: ${why}`);
    return { to, why };
  });
  const pics = arr<any>(t.task_assignees).map((a) => ({ id: a.user_id as string, name: (arr<any>(a.profiles)[0]?.display_name ?? a.profiles?.display_name) as string | undefined }));
  const persen = items?.length ? Math.round((doneCount / items.length) * 100) : 0;
  const telat = isOverdue(t);
  const bisaUbahStatus = !archived && !['in_review', 'completed'].includes(t.status) && (isAssignee || mgr);
  const H2 = 'text-sm font-semibold text-ink';
  const kotak = (on: boolean) => `flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 text-[11px] leading-none ${on ? 'border-primary-deep bg-primary-deep text-on-primary' : 'border-line-strong text-transparent'}`;
  return (
    <>
      <Link href={mgr ? '/tasks' : '/my-tasks'} className="text-xs font-medium text-muted hover:text-ink">← {mgr ? 'Semua Tugas' : 'Tugas Saya'}</Link>

      {/* Ringkasan tugas: judul, status, info utama, dan aksi status di satu tempat */}
      <header className="card mb-4 mt-2 space-y-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="min-w-0 flex-1 text-[24px] font-semibold leading-tight tracking-tight text-ink [overflow-wrap:anywhere]">{t.title}</h1>
          <StatusBadge s={t.status} />
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm lg:grid-cols-4">
          <div><dt className="text-xs text-muted">Project</dt><dd className="mt-1 font-medium text-ink">{t.projects?.name ?? 'Tanpa project'}</dd></div>
          <div><dt className="text-xs text-muted">Prioritas</dt><dd className={`mt-1 font-medium ${t.priority === 'urgent' ? 'text-bad' : t.priority === 'high' ? 'text-warn' : 'text-ink'}`}>{PRIORITY[t.priority]}</dd></div>
          <div><dt className="text-xs text-muted">Deadline</dt><dd className={`mt-1 font-medium ${telat ? 'text-bad' : 'text-ink'}`}>{fmt(t.due_at)}{telat && <span className="block text-xs font-normal">Terlambat</span>}</dd></div>
          <div><dt className="text-xs text-muted">PIC</dt><dd className="mt-1">
            {pics.length ? <ul className="space-y-1.5">{pics.map((a) => <li key={a.id} className="flex items-center gap-2"><Avatar name={a.name} size="sm" /><span className="truncate font-medium text-ink">{a.name}</span></li>)}</ul> : <span className="text-muted">Belum ada PIC</span>}</dd></div>
        </dl>
        {!!items?.length && <div><div className="mb-1.5 flex justify-between text-xs text-muted"><span>Progres checklist</span><span>{doneCount}/{items.length} · {persen}%</span></div>
          <div className="h-1.5 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-valuenow={persen} aria-valuemin={0} aria-valuemax={100} aria-label="Progres checklist"><div className="h-full rounded-full bg-primary-deep" style={{ width: `${persen}%` }} /></div></div>}
        {bisaUbahStatus && (
          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
            <span className="mr-1 text-xs font-medium text-muted">Ubah status</span>
            {moves.map(({ to, why }) => (
              <form key={to} action={setStatus.bind(null, id, to)}><PendingButton className={`btn btn-sm ${to === 'in_progress' ? 'btn-primary' : ''}`} disabled={!!why || t.status === to} title={why ?? ''}>{to === 'cancelled' ? 'Batalkan' : to === 'todo' ? 'To do' : 'Mulai kerjakan'}</PendingButton></form>))}
            {reasons.length > 0 && <span className="text-xs text-muted">Tombol redup tidak tersedia — arahkan kursor untuk alasannya.</span>}
          </div>)}
        {mgr && !archived && t.status === 'completed' && <form action={setStatus.bind(null, id, 'in_progress')} className="border-t border-line pt-4"><PendingButton className="btn btn-sm">Buka kembali tugas</PendingButton></form>}
      </header>

      <ErrorBanner msg={searchParams.error} />
      {archived && <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-neutral-soft p-3 text-sm">
        <span>Tugas ini diarsipkan ({fmt(t.archived_at)}) dan bersifat baca-saja.</span>
        {mgr && <form action={setArchived.bind(null, id, false)}><PendingButton className="btn btn-sm">Kembalikan dari arsip</PendingButton></form>}</div>}

      <div className={`grid items-start gap-4 ${mgr ? 'lg:grid-cols-[minmax(0,1fr)_320px]' : ''}`}>
        <div className="min-w-0 space-y-4">
          {t.description && <section className="card"><h2 className={`${H2} mb-2`}>Deskripsi</h2><p className="whitespace-pre-wrap text-sm leading-6 text-ink/90">{t.description}</p></section>}

          <section className="card" aria-labelledby="h-cek">
            <h2 id="h-cek" className={`${H2} mb-3 flex items-center justify-between`}>Checklist <span className="text-xs font-normal text-muted">{doneCount}/{items?.length ?? 0}</span></h2>
            <ul className="divide-y divide-line">
              {(items ?? []).map((i: any) => (
                <li key={i.id} className="flex flex-wrap items-center gap-x-3 py-1.5">
                  <form action={toggleItem.bind(null, id, i.id, !i.done)} className="min-w-0 flex-1">
                    <PendingButton disabled={archived || (!isAssignee && !mgr)} aria-pressed={i.done} className="flex min-h-[36px] w-full items-center gap-3 text-left text-sm disabled:opacity-60">
                      <span aria-hidden className={kotak(i.done)}>✓</span><span className={i.done ? 'text-muted line-through' : 'text-ink'}>{i.title}</span></PendingButton></form>
                  {mgr && !archived && (
                    <details className="text-xs"><summary className="cursor-pointer text-muted hover:text-ink">Edit</summary>
                      <div className="mt-1 flex flex-wrap items-center gap-2 pb-1">
                        <form action={renameItem.bind(null, id, i.id)} className="flex gap-2"><label className="sr-only" htmlFor={`ci-${i.id}`}>Judul item</label>
                          <input id={`ci-${i.id}`} name="title" defaultValue={i.title} required maxLength={300} className="input !min-h-[32px]" /><PendingButton className="btn !min-h-[32px]">Simpan</PendingButton></form>
                        <form action={deleteItem.bind(null, id, i.id)}><PendingButton className="btn btn-danger !min-h-[32px]">Hapus</PendingButton></form></div></details>)}
                </li>))}
            </ul>
            {!items?.length && <p className="text-sm text-muted">Tidak ada checklist.</p>}
            {mgr && !archived && <form action={addItem.bind(null, id)} className="mt-3 flex gap-2 border-t border-line pt-3"><label className="sr-only" htmlFor="new-item">Item checklist baru</label>
              <input id="new-item" name="title" required maxLength={300} placeholder="Tambah item checklist" className="input" /><PendingButton className="btn">Tambah</PendingButton></form>}</section>

          {canSubmit && (
            <form action={submit.bind(null, id)} className="card space-y-4">
              <h2 className={H2}>Submit untuk review</h2>
              <div><label className="label" htmlFor="message">Catatan</label><textarea id="message" name="message" rows={2} className="input" /></div>
                {driveReady
                ? <div className="space-y-2"><span className="label">File (semua jenis, ukuran berapa pun · disimpan di Google Drive)</span><FileUploader taskId={id} /><DriveFolderLink taskId={id} /></div>
                : <div><label className="label" htmlFor="files">File (PDF, gambar, txt/md, docx, xlsx, pptx · maks 10 MB). Hubungkan Google Drive di Settings untuk semua jenis & ukuran.</label><input id="files" name="files" type="file" multiple className="input py-2" /></div>}
              <div className="grid gap-4 md:grid-cols-2">
                <div><label className="label" htmlFor="text">Teks</label><textarea id="text" name="text" rows={2} className="input" /></div>
                <div><label className="label" htmlFor="link">Link (desain / eksternal)</label><input id="link" name="link" type="url" placeholder="https://" className="input" /></div></div>
              <SubmitButton label="Submit for review" />
            </form>)}

          <section aria-labelledby="h-sub"><h2 id="h-sub" className={`${H2} mb-2`}>Submission & review</h2>
            {!subs?.length && <p className="card text-sm text-muted">Belum ada submission.</p>}
            {cards.map(({ s, vs, urls, rv }: any) => (
                <article key={s.id} className="card mb-3 space-y-3">
                  <p className="text-sm font-medium">Submission #{s.submission_number} <span className="font-normal text-muted">· {s.profiles?.display_name} · {fmt(s.submitted_at)}</span></p>
                  {s.message && <p className="whitespace-pre-wrap text-sm">{s.message}</p>}
                  {vs.map((v: any, i: number) => <div key={v.id} className="space-y-1">
                    <p className="text-xs text-muted">{v.file_name} · versi {v.version_number}</p>
                    {v.text_content ? <p className="whitespace-pre-wrap rounded-lg bg-sunken p-3 text-sm">{v.text_content}</p> : <Preview url={urls[i]} mime={v.mime_type} name={v.file_name} />}</div>)}
                  {rv && <p className={`rounded-lg p-3 text-sm ${rv.decision === 'approved' ? 'bg-ok-soft text-ok' : 'bg-bad-soft text-bad'}`}>
                    {rv.decision === 'approved' ? 'Disetujui' : 'Revisi diminta'} oleh {rv.profiles?.display_name} · {fmt(rv.reviewed_at)}{rv.feedback && <><br />{rv.feedback}</>}</p>}
                  {mgr && !archived && pending?.id === s.id && t.status === 'in_review' && s.submitted_by !== user.id && (
                    <form action={review.bind(null, id, s.id)} className="space-y-2 border-t border-line pt-3">
                      <label className="label" htmlFor="feedback">Feedback (wajib untuk revisi)</label><textarea id="feedback" name="feedback" rows={2} className="input" />
                      <div className="flex gap-2"><PendingButton name="decision" value="approved" className="btn btn-primary">Setujui</PendingButton>
                        <PendingButton name="decision" value="revision_requested" className="btn">Minta revisi</PendingButton></div></form>)}
                </article>))}</section>

          <section className="card" aria-labelledby="h-kom"><h2 id="h-kom" className={`${H2} mb-3`}>Komentar <span className="font-normal text-muted">({comments?.length ?? 0})</span></h2>
            <div className="mb-4 space-y-4">{(comments ?? []).map((c: any) => {
              const mine = c.author_id === user.id;
              return <div key={c.id} className="flex gap-3 text-sm"><Avatar name={c.profiles?.display_name} size="sm" />
                <div className="min-w-0 flex-1"><p><span className="font-medium">{c.profiles?.display_name}</span>
                <span className="text-xs text-muted"> · {fmt(c.created_at)}{c.edited_at && ' · diedit'}</span></p><p className="mt-0.5 whitespace-pre-wrap">{c.body}</p>
                {(mine || mgr) && (
                  <details className="mt-1 text-xs"><summary className="cursor-pointer text-muted hover:text-ink">{mine ? 'Edit / hapus' : 'Hapus'}</summary>
                    <div className="mt-1 flex flex-wrap items-start gap-2">
                      {mine && <form action={editComment.bind(null, id, c.id)} className="flex gap-2"><label className="sr-only" htmlFor={`cm-${c.id}`}>Isi komentar</label>
                        <textarea id={`cm-${c.id}`} name="body" defaultValue={c.body} required maxLength={5000} rows={2} className="input py-2" /><PendingButton className="btn !min-h-[32px]">Simpan</PendingButton></form>}
                      <form action={deleteComment.bind(null, id, c.id)}><PendingButton className="btn btn-danger !min-h-[32px]">Hapus</PendingButton></form></div></details>)}
                </div></div>; })}
              {!comments?.length && <p className="text-sm text-muted">Belum ada komentar.</p>}</div>
            <form action={addComment.bind(null, id)} className="flex gap-2 border-t border-line pt-3"><label className="sr-only" htmlFor="body">Komentar</label>
              <input id="body" name="body" required className="input" placeholder="Tulis komentar" /><PendingButton className="btn">Kirim</PendingButton></form></section>
        </div>

        {mgr && (
          <aside className="space-y-4 lg:sticky lg:top-4" aria-label="Kelola tugas">
            {!archived && (
              <section className="card space-y-1 p-3">
                <h2 className="px-2 pb-1 pt-1 text-xs font-semibold uppercase tracking-[.08em] text-faint">Kelola</h2>
                <details className="group rounded-xl open:bg-sunken"><summary className="cursor-pointer rounded-xl px-3 py-2.5 text-sm font-medium text-ink hover:bg-sunken">Edit tugas</summary>
                  <form action={updateTask.bind(null, id)} className="space-y-3 px-3 pb-3 pt-1">
                    <div><label className="label" htmlFor="e-title">Judul *</label><input id="e-title" name="title" defaultValue={t.title} required maxLength={200} className="input" /></div>
                    <div><label className="label" htmlFor="e-desc">Deskripsi</label><textarea id="e-desc" name="description" defaultValue={t.description ?? ''} rows={4} className="input" /></div>
                    <div className="grid grid-cols-2 gap-3">
                      <div><label className="label" htmlFor="e-priority">Prioritas</label><select id="e-priority" name="priority" defaultValue={t.priority} className="input">
                        {Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
                      <div><label className="label" htmlFor="e-project">Project</label><select id="e-project" name="project" defaultValue={t.project_id ?? ''} className="input"><option value="">Tanpa project</option>
                        {(projectRows ?? []).map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div></div>
                    <div><label className="label" htmlFor="e-due">Deadline (WIB)</label><input id="e-due" name="due" type="datetime-local" defaultValue={isoToInput(t.due_at)} className="input" /></div>
                    <PendingButton className="btn btn-primary w-full">Simpan perubahan</PendingButton></form></details>
                {!['completed', 'cancelled'].includes(t.status) && (
                  <details className="group rounded-xl open:bg-sunken"><summary className="cursor-pointer rounded-xl px-3 py-2.5 text-sm font-medium text-ink hover:bg-sunken">Ubah PIC</summary>
                    <form action={setAssignees.bind(null, id)} className="space-y-2 px-3 pb-3 pt-1"><fieldset><legend className="sr-only">PIC</legend>
                      <div className="max-h-56 space-y-1 overflow-y-auto">
                      {[...assigneeOptions].map(([uid, name]) => <label key={uid} className="flex items-center gap-2.5 rounded-lg px-1 py-1.5 text-sm"><input type="checkbox" name="assignees" value={uid} defaultChecked={currentAssignees.has(uid)} className="h-4 w-4 accent-[rgb(var(--primary-deep))]" /><Avatar name={name} size="sm" />{name}</label>)}</div>
                      {!assigneeOptions.size && <p className="text-sm text-muted">Belum ada Member aktif.</p>}</fieldset>
                      <PendingButton className="btn btn-primary w-full">Simpan PIC</PendingButton></form></details>)}
                <form action={setArchived.bind(null, id, true)}><PendingButton className="flex h-10 w-full items-center rounded-xl px-3 text-left text-sm font-medium text-ink hover:bg-sunken">Arsipkan tugas</PendingButton></form>
              </section>)}
            <section className="card border-bad-line p-3">
              <details><summary className="cursor-pointer rounded-xl px-3 py-2.5 text-sm font-medium text-bad hover:bg-bad-soft">Hapus tugas…</summary>
                <div className="space-y-3 px-3 pb-2 pt-1"><p className="text-xs leading-5 text-muted">Salah buat tugas? Hapus permanen beserta checklist, komentar, dan submission-nya. Tidak bisa dibatalkan. Untuk menyimpan riwayat, pakai <b>Arsipkan</b>.</p>
                  <form action={deleteTask.bind(null, id)}><PendingButton className="btn btn-danger w-full" pendingText="Menghapus…">Ya, hapus tugas ini</PendingButton></form></div></details>
            </section>
          </aside>)}
      </div>
    </>
  );
}
