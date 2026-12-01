import { notFound } from 'next/navigation';
import { requireMember, isMgr } from '@/lib/auth/session';
import { PageHeader, StatusBadge, ErrorBanner, Preview, PRIORITY, fmt, arr, isOverdue } from '@/components/ui';
import { whyTransitionBlocked, type TaskStatus, type Role } from '@/lib/permissions/task-status';
import { FileUploader, SubmitButton } from '@/components/UploadBox';
import { setStatus, toggleItem, addComment, submit, review, updateTask, setAssignees, setArchived, addItem, renameItem, deleteItem, editComment, deleteComment } from './actions';
import { isoToInput } from '@/lib/datetime';
import DriveFolderLink from '@/components/DriveFolderLink';
import PendingButton from '@/components/PendingButton';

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
  return (
    <>
      <PageHeader title={t.title} sub={`${t.projects?.name ?? 'Tanpa project'} · ${PRIORITY[t.priority]}`} action={<StatusBadge s={t.status} />} />
      <ErrorBanner msg={searchParams.error} />
      {archived && <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-neutral-soft p-3 text-sm">
        <span>Tugas ini diarsipkan ({fmt(t.archived_at)}) dan bersifat baca-saja.</span>
        {mgr && <form action={setArchived.bind(null, id, false)}><PendingButton className="btn">Kembalikan dari arsip</PendingButton></form>}</div>}
      <div className="grid gap-4 md:grid-cols-[1fr_260px]">
        <div className="space-y-4">
          {t.description && <section className="card whitespace-pre-wrap text-sm">{t.description}</section>}
          <section className="card"><h2 className="mb-2 text-sm font-semibold">Checklist ({doneCount}/{items?.length ?? 0})</h2>
            {(items ?? []).map((i: any) => (
              <div key={i.id} className="flex flex-wrap items-center gap-x-3">
                <form action={toggleItem.bind(null, id, i.id, !i.done)} className="min-w-0 flex-1">
                  <PendingButton disabled={archived || (!isAssignee && !mgr)} aria-pressed={i.done} className="flex min-h-[36px] w-full items-center gap-2 text-left text-sm disabled:opacity-60">
                    <span aria-hidden>{i.done ? '☑' : '☐'}</span><span className={i.done ? 'text-muted line-through' : ''}>{i.title}</span></PendingButton></form>
                {mgr && !archived && (
                  <details className="text-xs"><summary className="cursor-pointer text-muted">Edit</summary>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <form action={renameItem.bind(null, id, i.id)} className="flex gap-2"><label className="sr-only" htmlFor={`ci-${i.id}`}>Judul item</label>
                        <input id={`ci-${i.id}`} name="title" defaultValue={i.title} required maxLength={300} className="input !min-h-[32px]" /><PendingButton className="btn !min-h-[32px]">Simpan</PendingButton></form>
                      <form action={deleteItem.bind(null, id, i.id)}><PendingButton className="btn btn-danger !min-h-[32px]">Hapus</PendingButton></form></div></details>)}
              </div>))}
            {!items?.length && <p className="text-sm text-muted">Tidak ada checklist.</p>}
            {mgr && !archived && <form action={addItem.bind(null, id)} className="mt-2 flex gap-2"><label className="sr-only" htmlFor="new-item">Item checklist baru</label>
              <input id="new-item" name="title" required maxLength={300} placeholder="Tambah item checklist" className="input" /><PendingButton className="btn">Tambah</PendingButton></form>}</section>

          {canSubmit && (
            <form action={submit.bind(null, id)} className="card space-y-3">
              <h2 className="text-sm font-semibold">Submit untuk review</h2>
              <div><label className="label" htmlFor="message">Catatan</label><textarea id="message" name="message" rows={2} className="input py-2" /></div>
                {driveReady
                ? <div className="space-y-2"><span className="label">File (semua jenis, ukuran berapa pun · disimpan di Google Drive)</span><FileUploader taskId={id} /><DriveFolderLink taskId={id} /></div>
                : <div><label className="label" htmlFor="files">File (PDF, gambar, txt/md, docx, xlsx, pptx · maks 10 MB). Hubungkan Google Drive di Settings untuk semua jenis & ukuran.</label><input id="files" name="files" type="file" multiple className="input py-2" /></div>}
              <div><label className="label" htmlFor="text">Teks</label><textarea id="text" name="text" rows={2} className="input py-2" /></div>
              <div><label className="label" htmlFor="link">Link (desain / eksternal)</label><input id="link" name="link" type="url" placeholder="https://" className="input" /></div>
              <SubmitButton label="Submit for review" />
            </form>)}

          <section><h2 className="mb-2 text-sm font-semibold">Submission & review</h2>
            {!subs?.length && <p className="text-sm text-muted">Belum ada submission.</p>}
            {cards.map(({ s, vs, urls, rv }: any) => (
                <article key={s.id} className="card mb-3 space-y-2">
                  <p className="text-sm font-medium">Submission #{s.submission_number} <span className="font-normal text-muted">· {s.profiles?.display_name} · {fmt(s.submitted_at)}</span></p>
                  {s.message && <p className="whitespace-pre-wrap text-sm">{s.message}</p>}
                  {vs.map((v: any, i: number) => <div key={v.id} className="space-y-1">
                    <p className="text-xs text-muted">{v.file_name} · versi {v.version_number}</p>
                    {v.text_content ? <p className="whitespace-pre-wrap rounded bg-canvas p-2 text-sm">{v.text_content}</p> : <Preview url={urls[i]} mime={v.mime_type} name={v.file_name} />}</div>)}
                  {rv && <p className={`rounded p-2 text-sm ${rv.decision === 'approved' ? 'bg-ok-soft text-ok' : 'bg-bad-soft text-bad'}`}>
                    {rv.decision === 'approved' ? 'Disetujui' : 'Revisi diminta'} oleh {rv.profiles?.display_name} · {fmt(rv.reviewed_at)}{rv.feedback && <><br />{rv.feedback}</>}</p>}
                  {mgr && !archived && pending?.id === s.id && t.status === 'in_review' && s.submitted_by !== user.id && (
                    <form action={review.bind(null, id, s.id)} className="space-y-2 border-t border-line pt-2">
                      <label className="label" htmlFor="feedback">Feedback (wajib untuk revisi)</label><textarea id="feedback" name="feedback" rows={2} className="input py-2" />
                      <div className="flex gap-2"><PendingButton name="decision" value="approved" className="btn btn-primary">Setujui</PendingButton>
                        <PendingButton name="decision" value="revision_requested" className="btn">Minta revisi</PendingButton></div></form>)}
                </article>))}</section>

          <section className="card"><h2 className="mb-2 text-sm font-semibold">Komentar</h2>
            <div className="mb-3 space-y-2">{(comments ?? []).map((c: any) => {
              const mine = c.author_id === user.id;
              return <div key={c.id} className="text-sm"><span className="font-medium">{c.profiles?.display_name}</span>
                <span className="text-xs text-muted"> · {fmt(c.created_at)}{c.edited_at && ' · diedit'}</span><p className="whitespace-pre-wrap">{c.body}</p>
                {(mine || mgr) && (
                  <details className="text-xs"><summary className="cursor-pointer text-muted">{mine ? 'Edit / hapus' : 'Hapus'}</summary>
                    <div className="mt-1 flex flex-wrap items-start gap-2">
                      {mine && <form action={editComment.bind(null, id, c.id)} className="flex gap-2"><label className="sr-only" htmlFor={`cm-${c.id}`}>Isi komentar</label>
                        <textarea id={`cm-${c.id}`} name="body" defaultValue={c.body} required maxLength={5000} rows={2} className="input py-2" /><PendingButton className="btn !min-h-[32px]">Simpan</PendingButton></form>}
                      <form action={deleteComment.bind(null, id, c.id)}><PendingButton className="btn btn-danger !min-h-[32px]">Hapus</PendingButton></form></div></details>)}
              </div>; })}</div>
            <form action={addComment.bind(null, id)} className="flex gap-2"><label className="sr-only" htmlFor="body">Komentar</label>
              <input id="body" name="body" required className="input" placeholder="Tulis komentar" /><PendingButton className="btn">Kirim</PendingButton></form></section>
        </div>

        <aside className="space-y-4">
          <section className="card space-y-2 text-sm">
            <p><span className="text-muted">Deadline</span><br /><span className={isOverdue(t) ? 'font-medium text-bad' : ''}>{isOverdue(t) && 'Terlambat · '}{fmt(t.due_at)}</span></p>
            <p><span className="text-muted">PIC</span><br />{arr<any>(t.task_assignees).map((a) => a.profiles?.display_name).join(', ') || '—'}</p>
          </section>
          {mgr && !archived && (
            <section className="card space-y-3 text-sm"><details><summary className="cursor-pointer font-semibold">Edit tugas</summary>
              <form action={updateTask.bind(null, id)} className="mt-3 space-y-3">
                <div><label className="label" htmlFor="e-title">Judul *</label><input id="e-title" name="title" defaultValue={t.title} required maxLength={200} className="input" /></div>
                <div><label className="label" htmlFor="e-desc">Deskripsi</label><textarea id="e-desc" name="description" defaultValue={t.description ?? ''} rows={4} className="input py-2" /></div>
                <div><label className="label" htmlFor="e-priority">Prioritas</label><select id="e-priority" name="priority" defaultValue={t.priority} className="input">
                  {Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
                <div><label className="label" htmlFor="e-due">Deadline (WIB)</label><input id="e-due" name="due" type="datetime-local" defaultValue={isoToInput(t.due_at)} className="input" /></div>
                <div><label className="label" htmlFor="e-project">Project</label><select id="e-project" name="project" defaultValue={t.project_id ?? ''} className="input"><option value="">Tanpa project</option>
                  {(projectRows ?? []).map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
                <PendingButton className="btn btn-primary">Simpan perubahan</PendingButton></form></details></section>)}
          {mgr && !archived && !['completed', 'cancelled'].includes(t.status) && (
            <section className="card text-sm"><details><summary className="cursor-pointer font-semibold">Ubah PIC</summary>
              <form action={setAssignees.bind(null, id)} className="mt-3 space-y-2"><fieldset><legend className="label">PIC</legend>
                {[...assigneeOptions].map(([uid, name]) => <label key={uid} className="flex items-center gap-2"><input type="checkbox" name="assignees" value={uid} defaultChecked={currentAssignees.has(uid)} />{name}</label>)}
                {!assigneeOptions.size && <p className="text-muted">Belum ada Member aktif.</p>}</fieldset>
                <PendingButton className="btn btn-primary">Simpan PIC</PendingButton></form></details></section>)}
          {!archived && !['in_review', 'completed'].includes(t.status) && (isAssignee || mgr) && (
            <section className="card"><h2 className="mb-2 text-sm font-semibold">Ubah status</h2>
              <div className="flex flex-wrap gap-2">{moves.map(({ to, why }) => (
                <form key={to} action={setStatus.bind(null, id, to)}><PendingButton className="btn" disabled={!!why} title={why ?? ''}>{to === 'cancelled' ? 'Batalkan' : to === 'todo' ? 'To do' : 'Mulai kerjakan'}</PendingButton></form>))}</div>
              {reasons.length > 0 && <p className="mt-2 text-xs text-muted">Beberapa aksi tidak tersedia: arahkan kursor / fokus pada tombol untuk alasannya.</p>}</section>)}
          {mgr && !archived && t.status === 'completed' && <form action={setStatus.bind(null, id, 'in_progress')}><PendingButton className="btn w-full">Buka kembali tugas</PendingButton></form>}
          {mgr && !archived && <form action={setArchived.bind(null, id, true)}><PendingButton className="btn w-full">Arsipkan tugas</PendingButton></form>}
        </aside>
      </div>
    </>
  );
}