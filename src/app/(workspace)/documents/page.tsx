import Link from 'next/link';
import { requireMember } from '@/lib/auth/session';
import { Empty, ErrorBanner } from '@/components/ui';
import Icon from '@/components/Icon';
import AddDocumentDialog from '@/components/documents/AddDocumentDialog';
import { friendlyGoogleError, listDriveDocuments } from '@/lib/google/api';
import { detectDocType } from '@/lib/documents/detect-type';
import { KIND_BADGE, KIND_LABEL } from '@/lib/documents/link';
import { tryDriveAccess, updatedLabel } from '@/lib/documents/server';

export const dynamic = 'force-dynamic';
type SP = { tag?: string; error?: string; ok?: string };
const chip = (on: boolean) => `inline-flex min-h-10 items-center rounded-full px-4 text-sm transition-colors ${on ? 'bg-primary-light font-semibold text-primary' : 'bg-surface text-ink hover:bg-sunken'}`;

export default async function Documents({ searchParams }: { searchParams: SP }) {
  const { sb, member } = await requireMember();

  // 1) Sinkron: dokumen di folder Drive tim otomatis terdaftar. Gagal sinkron tidak menghalangi halaman.
  let syncNote: string | null = null;
  const { access, error: accessError } = await tryDriveAccess(sb);
  if (access) {
    try {
      const found = await listDriveDocuments(access.accessToken, access.rootFolderId);
      if (found.length) await sb.rpc('sync_documents', { p_items: found.filter((f) => f.kind).map((f) => ({
        id: f.id, kind: f.kind, name: f.name, doc_type: detectDocType(f.kind!, f.name), modified_at: f.modifiedTime, modified_by: f.modifiedBy })) });
    } catch (e) { syncNote = friendlyGoogleError(e, access.accountEmail); }
  } else syncNote = accessError ?? null;

  // 2) Data halaman
  const [docsQ, projQ] = await Promise.all([
    sb.from('documents').select('id,title,kind,doc_type,view_mode,modified_at,modified_by,created_at').order('modified_at', { ascending: false, nullsFirst: false }).limit(300),
    sb.from('projects').select('id,name').eq('status', 'active').order('name'),
  ]);
  const docs = (docsQ.data ?? []) as any[];
  const tags = [...docs.reduce((m, d) => m.set(d.doc_type, (m.get(d.doc_type) ?? 0) + 1), new Map<string, number>())] as [string, number][];
  const tag = tags.some(([t]) => t === searchParams.tag) ? searchParams.tag! : '';
  const shown = tag ? docs.filter((d) => d.doc_type === tag) : docs;

  const href = (o: { tag?: string }) => { const t = o.tag ?? tag; return `/documents${t ? `?tag=${encodeURIComponent(t)}` : ''}`; };

  const { data: ds } = await sb.rpc('drive_status');
  const account = ((ds as { account_email: string | null }[] | null)?.[0]?.account_email) ?? null;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">Google Docs dan Sheets tampil langsung di sini</p>
          <h1 className="mt-1 text-[34px] font-bold tracking-tight text-ink">Dokumen</h1>
        </div>
        <AddDocumentDialog projects={(projQ.data ?? []) as { id: string; name: string }[]} account={account} />
      </div>

      <ErrorBanner msg={searchParams.error} />
      {searchParams.ok && <div role="status" className="mb-4 rounded-2xl border border-primary/30 bg-primary-light p-3 text-sm text-primary">{searchParams.ok}</div>}
      {syncNote && (
        <div role="status" className="mb-4 rounded-2xl border border-warn/25 bg-warn-soft p-3 text-sm text-warn">
          {syncNote}{member.role === 'leader' && <> <Link href="/settings" className="font-semibold underline">Buka Settings</Link></>}
        </div>)}

      <nav aria-label="Filter jenis dokumen" className="mb-5 flex flex-wrap gap-2">
        <Link href={href({ tag: '' })} className={chip(!tag)}>Semua · {docs.length}</Link>
        {tags.map(([t, n]) => <Link key={t} href={href({ tag: t })} className={chip(tag === t)}>{t} · {n}</Link>)}
      </nav>

      {!shown.length ? <Empty icon="file">Belum ada dokumen. Tekan “Tambah dokumen” lalu tempel link Google Docs atau Sheets, atau taruh dokumennya di folder Drive tim.</Empty> : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((d) => {
            const doc = d.kind === 'doc';
            return (
              <Link key={d.id} href={`/documents/${d.id}`} className="card flex min-h-[200px] flex-col rounded-[28px] p-6 transition-colors hover:border-line-strong hover:bg-sunken/60">
                <div className="flex items-start gap-4">
                  <span aria-hidden className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-sm font-bold ${doc ? 'bg-blue-soft text-blue' : 'bg-ok-soft text-ok'}`}>{KIND_BADGE[d.kind as 'doc' | 'sheet']}</span>
                  <div className="min-w-0"><h2 className="line-clamp-2 text-[17px] font-semibold leading-snug text-ink">{d.title}</h2><p className="mt-1 text-sm text-muted">{KIND_LABEL[d.kind as 'doc' | 'sheet']}</p></div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <span className={`badge ${doc ? 'bg-indigo-soft text-indigo' : 'bg-primary-light text-primary'}`}><span className={`h-2 w-2 rounded-full ${doc ? 'bg-indigo' : 'bg-primary'}`} />{d.doc_type}</span>
                  {d.view_mode === 'input_output' && <span className="badge bg-primary-light text-primary"><span className="h-2 w-2 rounded-full bg-primary" />Input &amp; Output</span>}
                </div>
                <p className="mt-auto pt-6 text-sm text-muted">{updatedLabel(d.modified_at)}{d.modified_by ? ` · ${d.modified_by}` : ''}</p>
              </Link>);
          })}
        </div>)}

      <aside className="card mt-10 flex items-start gap-4 rounded-[24px] p-5">
        <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-light text-primary"><Icon name="info" className="h-5 w-5" /></span>
        <div><p className="font-semibold text-ink">Dokumen tetap tersimpan di Google Drive</p>
          <p className="mt-1 text-sm leading-6 text-muted">Website hanya menampilkannya. Edit isi dokumen tetap lewat Google, perubahan langsung terlihat di sini.</p></div>
      </aside>
    </>
  );
}
