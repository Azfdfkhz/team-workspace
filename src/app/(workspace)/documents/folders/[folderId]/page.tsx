import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireMember, isMgr } from '@/lib/auth/session';
import { arr, Empty, ErrorBanner, fmt } from '@/components/ui';
import Icon from '@/components/Icon';
import { TONE_CLS, TYPE_CHIPS, fileCount, fileType, parseTypeFilter } from '@/lib/documents/files';
import { deleteFolderAction, moveFileAction, renameFolderAction } from '../../actions';

export const dynamic = 'force-dynamic';
const SRC: Record<string, string> = { supabase: 'Supabase', google_drive: 'Google Drive', external_link: 'Link', text: 'Teks' };
const chip = (on: boolean) => `inline-flex min-h-10 items-center rounded-full px-4 text-sm transition-colors ${on ? 'bg-primary-light font-semibold text-primary' : 'bg-surface text-ink hover:bg-sunken'}`;

export default async function FolderPage({ params, searchParams }: { params: { folderId: string }; searchParams: { q?: string; type?: string; error?: string; ok?: string } }) {
  const { sb, member, user } = await requireMember();
  const mgr = isMgr(member.role as string);
  const none = params.folderId === 'none';
  const [{ data: folder }, { data: all }] = await Promise.all([
    none ? Promise.resolve({ data: { id: 'none', name: 'Belum dikelompokkan', tone: 'gray' } }) : sb.from('file_folders').select('id,name,tone').eq('id', params.folderId).maybeSingle(),
    sb.from('file_folders').select('id,name').order('position'),
  ]);
  if (!folder) notFound();

  let q = sb.from('task_attachments').select('id,source_type,created_at,uploaded_by,tasks(id,title),profiles:uploaded_by(display_name),attachment_versions(*)').order('created_at', { ascending: false }).limit(200);
  q = none ? q.is('folder_id', null) : q.eq('folder_id', params.folderId);
  const { data } = await q;

  const type = parseTypeFilter(searchParams.type); const term = (searchParams.q ?? '').trim().toLowerCase();
  const rows = ((data ?? []) as any[]).map((a) => {
    const vs = arr<any>(a.attachment_versions).sort((x, y) => y.version_number - x.version_number);
    return { a, latest: vs[0], older: vs.slice(1) };
  }).filter((r) => r.latest && (type === 'all' || fileType(r.a.source_type, r.latest.mime_type) === type)
    && (!term || (r.latest.file_name ?? '').toLowerCase().includes(term)));

  const link = async (v: any): Promise<string | null | undefined> => v.provider_file_id ? `/api/files/${v.id}` : v.storage_path ? (await sb.storage.from('task-files').createSignedUrl(v.storage_path, 300)).data?.signedUrl : v.external_url;
  const vers = rows.flatMap((r) => [r.latest, ...r.older]);
  const urls = new Map((await Promise.all(vers.map(async (v) => [v.id, await link(v)] as const))));

  const here = `/documents/folders/${params.folderId}${type !== 'all' ? `?type=${type}` : ''}`;
  const typeHref = (t: string) => `/documents/folders/${params.folderId}${t !== 'all' ? `?type=${t}` : ''}`;
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <Link href="/documents" className="btn min-h-11 rounded-full px-5 font-semibold"><Icon name="left" className="h-4 w-4" />Dokumen</Link>
        <span aria-hidden className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${TONE_CLS[(folder as any).tone] ?? TONE_CLS.gray}`}><Icon name="folder" className="h-6 w-6" /></span>
        <div><h1 className="text-[26px] font-bold tracking-tight text-ink">{(folder as any).name}</h1><p className="text-sm text-muted">{fileCount(rows.length)}</p></div>
      </div>
      <ErrorBanner msg={searchParams.error} />
      {searchParams.ok && <div role="status" className="mb-4 rounded-2xl border border-primary/30 bg-primary-light p-3 text-sm text-primary">{searchParams.ok}</div>}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Filter jenis file" className="flex flex-wrap gap-2">{TYPE_CHIPS.map((c) => <Link key={c.key} href={typeHref(c.key)} className={chip(type === c.key)}>{c.label}</Link>)}</nav>
        <form role="search" className="flex gap-2"><label className="sr-only" htmlFor="q">Cari nama file</label>
          {type !== 'all' && <input type="hidden" name="type" value={type} />}
          <input id="q" name="q" defaultValue={searchParams.q} placeholder="Cari nama file" className="input max-w-xs" /><button className="btn">Cari</button></form>
      </div>

      {!rows.length ? <Empty icon="📁">{term || type !== 'all' ? 'Tidak ada file yang cocok.' : none ? 'Semua file sudah masuk folder.' : 'Folder ini masih kosong. Pindahkan file ke sini dari folder lain atau dari “Belum dikelompokkan”.'}</Empty> : (
        <div className="space-y-2">{rows.map(({ a, latest, older }) => {
          const u = urls.get(latest.id); const canMove = a.uploaded_by === user.id || mgr;
          return (
            <div key={a.id} className="card flex flex-wrap items-center justify-between gap-3 text-sm">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{latest.file_name ?? 'Tanpa nama'}{latest.version_number > 1 && <span className="ml-2 text-xs text-muted">v{latest.version_number}</span>}</p>
                <p className="text-xs text-muted">{SRC[a.source_type]} · {arr<any>(a.profiles)[0]?.display_name ?? a.profiles?.display_name} · {fmt(a.created_at)} · <Link className="underline" href={`/tasks/${arr<any>(a.tasks)[0]?.id ?? a.tasks?.id}`}>{arr<any>(a.tasks)[0]?.title ?? a.tasks?.title}</Link></p>
                {older.length > 0 && <details className="mt-1 text-xs text-muted"><summary className="cursor-pointer">Versi sebelumnya ({older.length})</summary>
                  <ul className="mt-1 space-y-0.5">{older.map((o) => <li key={o.id}>v{o.version_number} · {o.file_name ?? 'Tanpa nama'} {urls.get(o.id) && <a className="underline" href={urls.get(o.id)!} target="_blank" rel="noopener noreferrer">Buka</a>}</li>)}</ul></details>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {canMove && (
                  <form action={moveFileAction} className="flex items-center gap-1.5">
                    <input type="hidden" name="attachment" value={a.id} /><input type="hidden" name="back" value={here} />
                    <label className="sr-only" htmlFor={`mv-${a.id}`}>Pindahkan ke folder</label>
                    <select id={`mv-${a.id}`} name="folder" defaultValue={none ? '' : params.folderId} className="input min-h-8 w-auto py-0 text-xs">
                      <option value="">Belum dikelompokkan</option>{((all ?? []) as any[]).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                    </select><button className="btn btn-sm">Pindah</button>
                  </form>)}
                {u && <a className="btn" href={u} target="_blank" rel="noopener noreferrer">Buka</a>}
              </div>
            </div>);
        })}</div>)}

      {mgr && !none && (
        <details className="card mt-8 max-w-lg rounded-[24px] p-5">
          <summary className="cursor-pointer text-sm font-semibold text-muted">Kelola folder</summary>
          <form action={renameFolderAction} className="mt-4 flex items-end gap-2"><input type="hidden" name="id" value={params.folderId} />
            <div className="flex-1"><label htmlFor="rn" className="label">Nama folder</label><input id="rn" name="name" defaultValue={(folder as any).name} required maxLength={60} className="input" /></div><button className="btn">Simpan</button></form>
          <form action={deleteFolderAction} className="mt-4 border-t border-line pt-4"><input type="hidden" name="id" value={params.folderId} />
            <p className="mb-2 text-xs text-muted">File di dalam folder tidak dihapus: semuanya pindah ke “Belum dikelompokkan”.</p><button className="btn btn-danger">Hapus folder</button></form>
        </details>)}
    </>
  );
}
