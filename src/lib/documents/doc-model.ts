// Mengubah JSON Google Docs API (documents.get) menjadi model sederhana yang aman dirender sebagai React.
// Tidak ada HTML mentah dari Google yang pernah masuk ke halaman: semua teks dirender sebagai teks biasa.
export type Run = { text: string; bold?: boolean; italic?: boolean; underline?: boolean; strike?: boolean; href?: string };
export type ListItem = { level: number; label: string; runs: Run[] };
export type Block =
  | { t: 'title' | 'subtitle' | 'p'; runs: Run[] }
  | { t: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; id: string; runs: Run[] }
  | { t: 'list'; items: ListItem[] }
  | { t: 'table'; rows: Run[][][][] };            // baris -> sel -> paragraf -> run
export type TocEntry = { id: string; text: string; level: 1 | 2 };
export type DocModel = { blocks: Block[]; toc: TocEntry[]; truncated: boolean };

const MAX_BLOCKS = 1500;
const HEADING: Record<string, 1 | 2 | 3 | 4 | 5 | 6> = { HEADING_1: 1, HEADING_2: 2, HEADING_3: 3, HEADING_4: 4, HEADING_5: 5, HEADING_6: 6 };

type ApiEl = any;

function runsOf(elements: ApiEl[] | undefined): Run[] {
  const out: Run[] = [];
  for (const el of elements ?? []) {
    const tr = el.textRun;
    if (tr) {
      const text = String(tr.content ?? '').replace(/\u000b/g, '\n').replace(/\n$/, '');
      if (!text) continue;
      const st = tr.textStyle ?? {};
      const href = typeof st.link?.url === 'string' && /^https?:\/\//i.test(st.link.url) ? st.link.url : undefined;
      out.push({ text, bold: st.bold || undefined, italic: st.italic || undefined, underline: (st.underline && !href) || undefined, strike: st.strikethrough || undefined, href });
    } else if (el.inlineObjectElement) {
      out.push({ text: '[gambar]', italic: true });
    } else if (el.richLink?.richLinkProperties) {
      const p = el.richLink.richLinkProperties;
      out.push({ text: String(p.title ?? p.uri ?? 'Tautan'), href: /^https?:\/\//i.test(p.uri ?? '') ? p.uri : undefined });
    } else if (el.person?.personProperties) {
      const p = el.person.personProperties;
      out.push({ text: `@${p.name ?? p.email ?? 'orang'}` });
    } else if (el.horizontalRule) {
      // garis pemisah: diabaikan
    }
  }
  return out;
}

const plain = (runs: Run[]) => runs.map((r) => r.text).join('').replace(/\s+/g, ' ').trim();

function listKind(lists: Record<string, any> | undefined, listId: string, level: number): 'num' | 'bullet' {
  const nl = lists?.[listId]?.listProperties?.nestingLevels?.[level];
  const g = nl?.glyphType;
  return g && g !== 'GLYPH_TYPE_UNSPECIFIED' && !nl?.glyphSymbol ? 'num' : 'bullet';
}

export function buildDocModel(doc: any): DocModel {
  const blocks: Block[] = [];
  const toc: TocEntry[] = [];
  const lists = doc?.lists as Record<string, any> | undefined;
  let truncated = false;
  let cur: { listId: string; items: ListItem[] } | null = null;
  const counts = new Map<string, number[]>();   // penomoran lanjut walau daftar disela paragraf biasa, seperti di Docs
  let hn = 0;

  const flushList = () => { if (cur) { blocks.push({ t: 'list', items: cur.items }); cur = null; } };

  for (const se of doc?.body?.content ?? []) {
    if (blocks.length >= MAX_BLOCKS) { truncated = true; break; }
    if (se.table) {
      flushList();
      const rows = (se.table.tableRows ?? []).map((r: ApiEl) => (r.tableCells ?? []).map((c: ApiEl) =>
        (c.content ?? []).filter((x: ApiEl) => x.paragraph).map((x: ApiEl) => runsOf(x.paragraph.elements)).filter((rs: Run[]) => rs.length)));
      blocks.push({ t: 'table', rows });
      continue;
    }
    const p = se.paragraph;
    if (!p) continue;
    const runs = runsOf(p.elements);
    if (p.bullet) {
      if (!runs.length) continue;
      const level = Math.min(Number(p.bullet.nestingLevel ?? 0), 8);
      const listId = String(p.bullet.listId ?? '');
      if (!cur || cur.listId !== listId) { flushList(); cur = { listId, items: [] }; }
      const c = counts.get(listId) ?? [];
      c.length = level + 1;
      for (let i = 0; i <= level; i++) c[i] = c[i] ?? 0;
      counts.set(listId, c);
      let label = '•';
      if (listKind(lists, listId, level) === 'num') { c[level] += 1; label = `${c[level]}.`; } else c[level] = 0;
      cur.items.push({ level, label, runs });
      continue;
    }
    flushList();
    if (!runs.length) continue;
    const style = p.paragraphStyle?.namedStyleType as string | undefined;
    if (style === 'TITLE') blocks.push({ t: 'title', runs });
    else if (style === 'SUBTITLE') blocks.push({ t: 'subtitle', runs });
    else if (style && HEADING[style]) {
      const level = HEADING[style];
      const id = `h-${++hn}`;
      blocks.push({ t: 'heading', level, id, runs });
      if (level <= 2) toc.push({ id, text: plain(runs), level: level as 1 | 2 });
    } else blocks.push({ t: 'p', runs });
  }
  flushList();
  return { blocks, toc: toc.slice(0, 40), truncated };
}


/* ───────────── Tab Google Docs ───────────── */
export type DocTab = { id: string; title: string; depth: number; model: DocModel };

/**
 * Google Docs bisa punya beberapa tab (dan sub-tab). Dengan includeTabsContent=true isi tiap tab ada di `tabs[].documentTab`
 * (body + lists sendiri). Dokumen lama / respons tanpa `tabs` dianggap satu tab. Urutan = urutan di Google Docs (induk lalu sub-tab).
 */
export function buildDocTabs(doc: any): DocTab[] {
  const out: DocTab[] = [];
  const walk = (tabs: any[] | undefined, depth: number) => {
    for (const t of tabs ?? []) {
      if (t?.documentTab) {
        const id = String(t.tabProperties?.tabId ?? `t${out.length}`);
        const title = String(t.tabProperties?.title ?? '').trim() || `Tab ${out.length + 1}`;
        out.push({ id, title, depth, model: buildDocModel(t.documentTab) });
      }
      walk(t?.childTabs, depth + 1);
    }
  };
  walk(doc?.tabs, 0);
  if (!out.length) out.push({ id: 'main', title: String(doc?.title ?? '') || 'Dokumen', depth: 0, model: buildDocModel(doc) });
  return out;
}
