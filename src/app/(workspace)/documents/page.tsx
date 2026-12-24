import Link from 'next/link';
import { requireMember } from '@/lib/auth/session';
import { arr, Empty, ErrorBanner } from '@/components/ui';
import AddDocumentDialog from '@/components/documents/AddDocumentDialog';
import { friendlyGoogleError, listDriveDocuments } from '@/lib/google/api';
import { detectDocType } from '@/lib/documents/detect-type';
import { KIND_BADGE, KIND_LABEL } from '@/lib/documents/link';
import { tryDriveAccess, updatedLabel } from '@/lib/documents/server';

export const dynamic = 'force-dynamic';
type SP = { tag?: string; error?: string; ok?: string };

export default async function Documents(props: { searchParams: Promise<SP> }) {
  const searchParams = await props.searchParams;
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
    sb.from('documents').select('id,title,kind,doc_type,view_mode,modified_at,modified_by,created_at,projects(name)').order('modified_at', { ascending: false, nullsFirst: false }).limit(300),
    sb.from('projects').select('id,name').eq('status', 'active').order('name'),
  ]);
  const docs = (docsQ.data ?? []) as any[];
  const tag = searchParams.tag === 'doc' || searchParams.tag === 'sheet' ? searchParams.tag : '';
  const shown = tag ? docs.filter((d) => d.kind === tag) : docs;
  const filters = [['', 'Semua', docs.length], ['doc', 'Dokumen desain', docs.filter((d) => d.kind === 'doc').length], ['sheet', 'Spreadsheet', docs.filter((d) => d.kind === 'sheet').length]] as const;

  const { data: ds } = await sb.rpc('drive_status');
  const account = ((ds as { account_email: string | null }[] | null)?.[0]?.account_email) ?? null;

  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="font-serif text-5xl text-ink sm:text-7xl">Dokumen</h1>
          <p className="mt-4 max-w-2xl font-serif text-xl italic text-muted sm:text-2xl">Dokumen desain game dan spreadsheet aset, dibaca dan diisi langsung di sini.</p>
        </div>
        <AddDocumentDialog projects={(projQ.data ?? []) as { id: string; name: string }[]} account={account} />
      </div>

      <ErrorBanner msg={searchParams.error} />
      {searchParams.ok && <div role="status" className="mb-4 rounded-2xl border border-primary/30 bg-primary-light p-3 text-sm text-primary">{searchParams.ok}</div>}
      {syncNote && (
        <div role="status" className="mb-4 rounded-2xl border border-warn/25 bg-warn-soft p-3 text-sm text-warn">
          {syncNote}{member.role === 'leader' && <> <Link href="/settings" className="font-semibold underline">Buka Settings</Link></>}
        </div>)}

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line">
        <nav aria-label="Filter jenis dokumen" className="flex gap-6">
          {filters.map(([k, label, n]) => <Link key={k} href={k ? `/documents?tag=${k}` : '/documents'} aria-current={tag === k ? 'page' : undefined}
            className={`-mb-px border-b-2 py-3 ${tag === k ? 'border-primary font-semibold text-ink' : 'border-transparent text-muted hover:text-ink'}`}>{label} <sup>{n}</sup></Link>)}
        </nav>
        <p className="text-sm text-muted">Urutkan: terbaru diperbarui</p>
      </div>

      <div className="grid items-start gap-10 xl:grid-cols-[minmax(0,1fr)_300px]">
        {!shown.length ? <div className="pt-6"><Empty icon="file">Belum ada dokumen. Tekan “Tambah dokumen” lalu tempel link Google Docs atau Sheets.</Empty></div> : (
          <ul>
            {shown.map((d) => (
              <li key={d.id} className="border-b border-line">
                <Link href={`/documents/${d.id}`} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-5 gap-y-2 py-5 hover:bg-sunken/60 md:grid-cols-[auto_minmax(0,1fr)_8rem_10rem_auto]">
                  <span aria-hidden className={`flex h-16 w-14 shrink-0 max-md:row-span-2 items-end justify-center rounded border border-line-strong bg-surface pb-2 text-sm font-bold ${d.kind === 'doc' ? 'text-primary' : 'text-blue'}`}>{KIND_BADGE[d.kind as 'doc' | 'sheet']}</span>
                  <span className="min-w-0">
                    <span className="line-clamp-2 break-words font-serif text-2xl leading-snug text-ink">{d.title}</span>
                    <span className="mt-1 block text-sm text-muted">{[arr<any>(d.projects)[0]?.name, KIND_LABEL[d.kind as 'doc' | 'sheet'], d.doc_type].filter(Boolean).join(', ')}</span>
                  </span>
                  <span className={`badge justify-self-start max-md:hidden ${d.view_mode === 'input_output' ? 'bg-primary-light text-primary' : 'bg-sunken text-muted'}`}>{d.view_mode === 'input_output' ? 'Input dan output' : 'Hanya baca'}</span>
                  <span className="text-sm text-muted max-md:hidden">{updatedLabel(d.modified_at)}{d.modified_by ? ` oleh ${d.modified_by}` : ''}</span>
                  <span className="btn btn-primary btn-sm whitespace-nowrap">Buka</span>
                </Link>
              </li>))}
          </ul>)}

        <aside className="pt-6">
          <h2 className="font-serif text-2xl text-ink">Cara kerjanya</h2>
          <p className="mt-2 leading-7 text-muted">Tempel tautan Google Docs atau Sheets. Jenisnya dikenali otomatis, lalu dokumen tampil di sini.</p>
          {[['Hanya baca', 'Tampil seperti halaman bacaan, lengkap dengan daftar isi.'], ['Input dan output', 'Kolom input bisa diubah di sini. Kolom hasil dihitung otomatis.']].map(([h, t]) => (
            <div key={h} className="mt-4 border-t border-line pt-4"><h3 className="font-semibold text-ink">{h}</h3><p className="text-sm leading-6 text-muted">{t}</p></div>))}
          <p className="mt-4 border-t border-line pt-4 text-sm text-muted">Pastikan dokumen dibagikan ke akun Google yang tersambung ke workspace.</p>
        </aside>
      </div>
    </>
  );
}
