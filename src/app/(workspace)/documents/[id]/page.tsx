import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireMember, isMgr } from '@/lib/auth/session';
import { arr, ErrorBanner } from '@/components/ui';
import Icon from '@/components/Icon';
import DocBody from '@/components/documents/DocBody';
import DocToc from '@/components/documents/DocToc';
import SheetTable from '@/components/documents/SheetTable';
import SheetIO from '@/components/documents/SheetIO';
import CopyLinkButton from '@/components/documents/CopyLinkButton';
import { friendlyGoogleError, getDocument, getDriveMeta, type DriveMeta } from '@/lib/google/api';
import { buildDocTabs, type DocModel, type DocTab } from '@/lib/documents/doc-model';
import { buildTableView, detectIOTables, type IOModel, type TableView } from '@/lib/documents/sheet-model';
import { detectTaskTables } from '@/lib/documents/sheet-tables';
import { KIND_BADGE, KIND_LABEL, googleUrl, type GoogleKind } from '@/lib/documents/link';
import { loadSheet, sheetProgress, tryDriveAccess, updatedLabel } from '@/lib/documents/server';
import { removeDocumentAction } from '../actions';
import ConfirmAction from '@/components/ConfirmAction';

export const dynamic = 'force-dynamic';
type SP = { view?: string; sheet?: string; table?: string; dtab?: string; error?: string };
/** Tanda isi sheet: berubah bila ada sel yang berubah, supaya form Input & Output dimuat ulang setelah disimpan. */
function sig(io: IOModel): number { let h = 5381; for (const ch of io.rows.map((r) => `${r.row}\u0001${r.pic}\u0001${r.deadline}\u0001${r.status}\u0001${r.category}`).join('\u0002')) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0; return h; }

export default async function DocumentPage(props: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const { sb, member, user } = await requireMember();
  const { data: d } = await sb.from('documents').select('id,title,kind,doc_type,view_mode,provider_file_id,project_id,added_by,projects(name)').eq('id', params.id).maybeSingle();
  if (!d) notFound();
  const kind = d.kind as GoogleKind;const isDoc = kind === 'doc';
  const projectName = arr<any>(d.projects)[0]?.name as string | undefined;
  const canRemove = d.added_by === user.id || isMgr(member.role as string);
  const external = googleUrl(kind, d.provider_file_id);
  const ioView = !isDoc && d.view_mode === 'input_output' && searchParams.view !== 'table';

  // ── Ambil isi dari Google (tiap kali dibuka, jadi selalu terkini) ──
  const { access, error: accessError } = await tryDriveAccess(sb);
  let meta: DriveMeta | null = null;let failure: string | null = accessError ?? (access ? null : 'Google Drive belum terhubung. Minta Leader menghubungkannya di Settings.');
  let model: DocModel | null = null;let docTabs: DocTab[] = [];let docTab: DocTab | null = null;let related: { id: string; type: string; done: number; total: number } | null = null;
  let tabs: string[] = [];let tab = '';let view: TableView | null = null;let io: IOModel | null = null;let ios: IOModel[] = [];let otherTables: string[] = [];
  if (access) {
    try {
      meta = await getDriveMeta(access.accessToken, d.provider_file_id);
      if (meta.trashed) throw new Error('Dokumen ini ada di sampah Google Drive.');
      if (isDoc) {
        const [json, rel] = await Promise.all([
          getDocument(access.accessToken, d.provider_file_id),
          (async () => {
            if (!d.project_id) return null;
            const { data: sh } = await sb.from('documents').select('id,doc_type,provider_file_id').eq('project_id', d.project_id).eq('kind', 'sheet').eq('view_mode', 'input_output').limit(1);
            const s = (sh as any[] | null)?.[0]; if (!s) return null;
            try { const p = await sheetProgress(access.accessToken, s.provider_file_id); return p ? { id: s.id as string, type: s.doc_type as string, done: p.done, total: p.total } : null; } catch { return null; }
          })(),
        ]);
        docTabs = buildDocTabs(json); docTab = docTabs.find((t) => t.id === searchParams.dtab) ?? docTabs[0]; model = docTab.model; related = rel;
      } else {
        const s = await loadSheet(access.accessToken, d.provider_file_id, searchParams.sheet);
        tabs = s.tabs; tab = s.tab; view = buildTableView(s.grid); ios = detectIOTables(s.grid);
        const want = (searchParams.table ?? '').trim().toLowerCase();
        io = ios.find((x) => x.title.trim().toLowerCase() === want) ?? ios[0] ?? null;
        // Tabel lain di tab ini yang tidak punya PIC + Deadline + (Status atau Kategori): ditampilkan sebagai petunjuk.
        otherTables = detectTaskTables(s.grid).filter((t) => !ios.some((x) => x.headerRow === t.cols.headerRow)).map((t) => t.title);
      }
      await sb.rpc('set_document_meta', { p_id: d.id, p_at: meta.modifiedTime, p_by: meta.modifiedBy });   // cache untuk kartu di daftar
    } catch (e) { failure = friendlyGoogleError(e, access.accountEmail); }
  }

  const q = (o: Record<string, string>) => { const p = new URLSearchParams(o); return `/documents/${d.id}?${p}`; };
  const noun = io && !io.hasStatus ? 'tugas' : d.doc_type === 'Asset Game' ? 'asset' : 'baris';   // tabel Script = daftar tugas
  const count = io ? io.rows.length : view?.dataCount ?? 0;
  const sub = [KIND_LABEL[kind], d.doc_type, isDoc ? (meta ? `${updatedLabel(meta.modifiedTime).toLowerCase()}${meta.modifiedBy ? ` oleh ${meta.modifiedBy}` : ''}` : '') : [ios.length > 1 && io ? `${tab} › ${io.title}` : tab, view ? `${count} ${noun}` : ''].filter(Boolean).join(' · ')].filter(Boolean).join(' · ');

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end border-b border-ink pb-6 gap-3 sm:gap-4">
        <nav aria-label="Posisi" className="w-full text-sm text-muted"><Link href="/documents" className="hover:underline">Dokumen</Link>{projectName ? <> / <span className="font-semibold text-primary">{projectName}</span></> : null}</nav>
        <div className="min-w-0 flex-1 basis-56">
          <h1 className="font-serif text-4xl leading-tight text-ink sm:text-6xl">{d.title}</h1>
          <p className="mt-0.5 truncate text-sm text-muted">{sub}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {!isDoc && d.view_mode === 'input_output' && (
            <div role="group" aria-label="Cara menampilkan" className="flex rounded-full bg-surface p-1">
              <Link href={q({ view: 'table', ...(tab ? { sheet: tab } : {}) })} aria-current={!ioView ? 'page' : undefined} className={`rounded-full px-5 py-2.5 text-sm font-semibold ${!ioView ? 'bg-primary-light text-primary' : 'text-ink hover:bg-sunken'}`}>Tabel</Link>
              <Link href={q({ view: 'io', ...(tab ? { sheet: tab } : {}) })} aria-current={ioView ? 'page' : undefined} className={`rounded-full px-5 py-2.5 text-sm font-semibold ${ioView ? 'bg-primary-light text-primary' : 'text-ink hover:bg-sunken'}`}>Input &amp; Output</Link>
            </div>)}
          {isDoc && <CopyLinkButton url={external} />}
          <a href={external} target="_blank" rel="noopener noreferrer" className="btn btn-primary min-h-11 rounded-full px-5 font-semibold">Buka di {KIND_LABEL[kind]}<Icon name="external" className="h-4 w-4" /></a>
        </div>
      </header>

      <ErrorBanner msg={searchParams.error} />
      {ioView && io?.hasStatus && (
        <section aria-label="Ringkasan" className="mb-6 flex flex-wrap items-end gap-x-10 gap-y-4">
          {[{ label: noun, count: io.summary.total }, ...io.summary.counts.filter((c) => c.count > 0)].map((c) => (
            <p key={c.label}><span className="block font-serif text-6xl text-ink">{c.count}</span><span className="text-muted">{c.label}</span></p>))}
          <div className="min-w-[14rem] flex-1">
            <p className="mb-2 text-sm text-muted">Kemajuan keseluruhan: {io.summary.percent}%</p>
            <div className="h-2 bg-sunken"><div className="h-2 bg-primary" style={{ width: `${io.summary.percent}%` }} /></div>
          </div>
        </section>)}
      {failure && (
        <div role="alert" className="card rounded-3xl border-bad-line bg-bad-soft text-bad">
          <p className="font-semibold">Dokumen belum bisa ditampilkan</p>
          <p className="mt-1 text-sm">{failure}</p>
          {member.role === 'leader' && <Link href="/settings" className="mt-3 inline-block text-sm font-semibold underline">Buka Settings</Link>}
        </div>)}

      {model && (
        <>
          {docTabs.length > 1 && (
            <nav aria-label="Tab dokumen" className="mb-4 flex flex-wrap gap-2">
              {docTabs.map((t) => {
                const on = t.id === docTab?.id;
                return (
                  <Link key={t.id} href={q({ dtab: t.id })} scroll={false} aria-current={on ? 'page' : undefined} style={{ marginLeft: t.depth * 14 }}
                    className={`inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors ${on ? 'bg-primary-deep text-on-primary' : 'border border-line bg-surface text-ink hover:bg-sunken'}`}>
                    {t.depth > 0 && <span aria-hidden className="opacity-60">↳</span>}{t.title}
                  </Link>);
              })}
            </nav>)}
          <div className="grid items-start gap-5 lg:grid-cols-[200px_minmax(0,1fr)] 2xl:grid-cols-[200px_minmax(0,1fr)_260px]">
            <div className="lg:sticky lg:top-5">
              {model.toc.length > 0 && <><h2 className="mb-3 text-sm text-muted">Isi dokumen</h2><div className="max-h-[70vh] overflow-y-auto"><DocToc key={docTab?.id} items={model.toc} /></div></>}
            </div>
            <section className="doc-paper rounded-3xl border border-line" aria-label={`Isi dokumen${docTab && docTabs.length > 1 ? `: ${docTab.title}` : ''}`}>
              <div data-doc-scroll tabIndex={0} className="doc-scroll rounded-3xl px-6 py-8 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary sm:px-12 sm:py-10">
                {model.blocks.length ? <DocBody blocks={model.blocks} /> : <p className="py-10 text-center text-base text-doc-muted">{docTabs.length > 1 ? 'Tab ini masih kosong.' : 'Dokumen ini masih kosong.'}</p>}
                {model.truncated && <p className="mx-auto mt-6 max-w-[46rem] rounded-xl bg-warn-soft p-3 text-sm text-warn">Tab ini sangat panjang, sebagian isi tidak ditampilkan. Buka di Google Docs untuk membaca semuanya.</p>}
              </div>
            </section>
            <aside className="space-y-5 lg:col-start-2 2xl:col-start-auto">
              {related && (
                <Link href={`/documents/${related.id}?view=io`} className="card flex items-center gap-4 rounded-3xl p-5 transition-colors hover:bg-sunken/60">
                  <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-ok-soft text-sm font-bold text-ok">XLS</span>
                  <span className="min-w-0 flex-1"><span className="block font-semibold text-ink">{related.type}</span><span className="text-sm text-muted">{related.done} dari {related.total} {related.type === 'Asset Game' ? 'asset' : 'baris'} selesai</span></span>
                  <Icon name="arrow" className="h-4 w-4 shrink-0 text-muted" />
                </Link>)}
              <section className="card rounded-3xl p-5">
                <h2 className="mb-3 text-lg font-bold text-ink">Tentang dokumen</h2>
                <dl className="space-y-3 text-sm">
                  {([['Jenis', d.doc_type], ['Project', projectName ?? '—'], ['Tab', docTabs.length > 1 ? `${docTabs.length} tab` : '1'], ['Akses', access?.accountEmail ?? '—'], ['Sinkron', 'Otomatis tiap dibuka']] as const).map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-4"><dt className="text-muted">{k}</dt><dd className="break-all text-right font-semibold text-ink">{v}</dd></div>))}
                </dl>
                {canRemove && <div className="mt-4 border-t border-line pt-3"><ConfirmAction action={removeDocumentAction} fields={{ id: d.id }} title="Hapus dari daftar Dokumen?"
                  message={<>“{d.title}” hanya dihapus dari daftar Dokumen di workspace ini. File aslinya di Google Drive tidak ikut terhapus.</>}
                  confirmLabel="Ya, hapus dari daftar" pendingText="Menghapus…" trigger="Hapus dari daftar Dokumen" triggerLabel="Hapus dari daftar Dokumen"
                  triggerClassName="text-xs font-medium text-muted underline-offset-2 hover:text-bad hover:underline" /></div>}
              </section>
              <p className="rounded-3xl bg-blue-soft px-5 py-4 text-sm leading-6 text-blue">Edit dan komentar dilakukan di Google Docs. Perubahan langsung terlihat di halaman ini.</p>
            </aside>
          </div>
        </>)}

      {view && !ioView && (
        <section className="card rounded-3xl p-5 sm:p-6" aria-label="Tabel">
          <SheetTable view={view} />
          {view.truncated && <p className="mt-3 text-xs text-muted">Hanya 500 baris pertama yang ditampilkan.</p>}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">{tabs.map((t) => <Link key={t} href={q({ view: 'table', sheet: t })} aria-current={t === tab ? 'page' : undefined} className={`badge px-3.5 py-1.5 ${t === tab ? 'bg-primary-light text-primary' : 'bg-sunken text-ink hover:bg-neutral-soft'}`}>{t === tab && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}{t}</Link>)}</div>
            <span className="text-xs text-muted">Tampilan saja · sinkron dari Google Sheets</span>
          </div>
        </section>)}

      {view && ioView && (
        <>
          {tabs.length > 1 && <div className="mb-4 flex flex-wrap gap-2">{tabs.map((t) => <Link key={t} href={q({ view: 'io', sheet: t })} aria-current={t === tab ? 'page' : undefined} className={`badge px-3.5 py-1.5 ${t === tab ? 'bg-primary-light text-primary' : 'bg-surface text-ink hover:bg-sunken'}`}>{t}</Link>)}</div>}
          {(ios.length > 1 || (ios.length > 0 && otherTables.length > 0)) && io && (
            <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Tabel di tab ini">
              {ios.map((x) => <Link key={x.headerRow} href={q({ view: 'io', sheet: tab, table: x.title })} aria-current={x.headerRow === io!.headerRow ? 'page' : undefined} className={`badge px-3.5 py-1.5 ${x.headerRow === io!.headerRow ? 'bg-primary-light text-primary' : 'bg-surface text-ink hover:bg-sunken'}`}>{x.title}<span className="ml-1.5 opacity-70">{x.rows.length}</span></Link>)}
              {otherTables.length > 0 && <span className="text-xs text-muted">Tabel “{otherTables.join('”, “')}” belum punya kolom PIC, Deadline, dan Status (atau Kategori), jadi tidak tampil di sini.</span>}
            </div>)}
          {io ? <SheetIO key={`${d.id}:${tab}:${io.title}:${sig(io)}`} docId={d.id} tab={tab} io={io} noun={noun} />
            : <div className="card rounded-3xl text-sm text-muted">Tab “{tab}” tidak punya kolom PIC, Deadline, dan Status (atau Kategori), jadi mode Input &amp; Output tidak bisa dipakai di sini. <Link href={q({ view: 'table', sheet: tab })} className="font-semibold text-primary underline">Lihat sebagai tabel</Link>.</div>}
        </>)}
    </>
  );
}
