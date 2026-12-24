import Link from 'next/link';
import { requireMember, isMgr } from '@/lib/auth/session';
import { PageHeader, Empty, StatusBadge, arr } from '@/components/ui';
import { initials, colorFor } from '@/lib/activity';

// Pencarian dijalankan oleh database dengan RLS milik pengguna: Member hanya menemukan tugas/file yang boleh ia lihat.
const clean = (s: string) => s.replace(/[%_,()\\*]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
export default async function Search(props: { searchParams: Promise<{ q?: string }> }) {
  const searchParams = await props.searchParams;
  const { sb, member } = await requireMember();
  const q = clean(searchParams.q ?? '');
  if (q.length < 2) return <><PageHeader title="Pencarian" sub="Ketik minimal 2 karakter di kolom pencarian." /><Empty>Cari tugas, file, atau anggota.</Empty></>;
  const like = `%${q}%`;
  const [tasksQ, versQ, peopleQ, docsQ] = await Promise.all([
    sb.from('tasks').select('id,title,status,archived_at').ilike('title', like).order('updated_at', { ascending: false }).limit(20),
    sb.from('attachment_versions').select('id,file_name,mime_type,attachment_id').ilike('file_name', like).order('created_at', { ascending: false }).limit(20),
    sb.from('profiles').select('id,display_name,email').or(`display_name.ilike.${like},email.ilike.${like}`).limit(20),
    sb.from('documents').select('id,title,kind,doc_type').ilike('title', like).order('updated_at', { ascending: false }).limit(20),
  ]);
  const vers = ((versQ.data ?? []) as any[]).filter((v) => v.file_name !== 'Teks');
  const { data: atts } = vers.length ? await sb.from('task_attachments').select('id,task_id').in('id', vers.map((v) => v.attachment_id)) : { data: [] as any[] };
  const taskOf = new Map((atts ?? []).map((a: any) => [a.id, a.task_id as string]));
  const tIds = [...new Set([...taskOf.values()])];
  const { data: ft } = tIds.length ? await sb.from('tasks').select('id,title').in('id', tIds) : { data: [] as any[] };
  const title = new Map((ft ?? []).map((t: any) => [t.id, t.title as string]));
  const tasks = (tasksQ.data ?? []) as any[];const people = (peopleQ.data ?? []) as any[];const docs = (docsQ.data ?? []) as any[];
  const none = !tasks.length && !vers.length && !people.length && !docs.length;
  const h = 'mb-2 mt-6 text-sm font-semibold text-muted';
  return (
    <>
      <PageHeader title="Pencarian" sub={`Hasil untuk “${q}”`} />
      {none && <Empty>Tidak ada hasil.</Empty>}
      {tasks.length > 0 && <><h2 className={h}>Tugas ({tasks.length})</h2><div className="space-y-2">{tasks.map((t) => (
        <Link key={t.id} href={`/tasks/${t.id}`} className="card flex items-center justify-between gap-3 py-3 hover:border-primary"><span className="min-w-0 truncate font-medium">{t.title}{t.archived_at && <span className="ml-2 text-xs text-muted">(arsip)</span>}</span><StatusBadge s={t.status} /></Link>))}</div></>}
      {docs.length > 0 && <><h2 className={h}>Dokumen ({docs.length})</h2><div className="space-y-2">{docs.map((d) => (
        <Link key={d.id} href={`/documents/${d.id}`} className="card flex items-center justify-between gap-3 py-3 hover:border-primary"><span className="min-w-0 truncate font-medium">{d.title}</span><span className="hidden shrink-0 text-xs text-muted sm:inline">{d.kind === 'doc' ? 'Google Docs' : 'Google Sheets'} · {d.doc_type}</span></Link>))}</div></>}
      {vers.length > 0 && <><h2 className={h}>File ({vers.length})</h2><div className="space-y-2">{vers.map((v) => { const tid = taskOf.get(v.attachment_id); return (
        <Link key={v.id} href={tid ? `/tasks/${tid}` : '/documents'} className="card flex items-center justify-between gap-3 py-3 hover:border-primary"><span className="min-w-0 truncate font-medium">{v.file_name}</span><span className="max-w-[45%] shrink-0 truncate text-xs text-muted">{tid ? title.get(tid) : ''}</span></Link>); })}</div></>}
      {people.length > 0 && <><h2 className={h}>Anggota ({people.length})</h2><div className="space-y-2">{people.map((p) => (
        <div key={p.id} className="card flex items-center gap-3 py-3"><span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold" style={{ background: `${colorFor(p.display_name)}33` }}>{initials(p.display_name)}</span>
          <span className="min-w-0 flex-1"><span className="block truncate font-medium">{p.display_name}</span>{isMgr(member.role) && <span className="block truncate text-xs text-muted">{p.email}</span>}</span></div>))}</div></>}
    </>
  );
}
