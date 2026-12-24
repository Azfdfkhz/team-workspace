import type { TableView } from '@/lib/documents/sheet-model';

const short = (s: string, n = 28) => (s.length > n ? `${s.slice(0, n)}…` : s);

/** Tampilan Tabel: huruf kolom (A, B, ...) dan nomor baris asli dari Google Sheets, hanya baca. */
export default function SheetTable({ view }: { view: TableView }) {
  if (!view.rows.length) return <p className="py-10 text-center text-sm text-muted">Tab ini masih kosong.</p>;
  return (
    <div className="overflow-auto rounded-xl border border-line">
      <table className="sheet-table min-w-[760px]">
        <thead>
          <tr><th className="w-12 bg-sunken" aria-label="Nomor baris" />{view.cols.map((c) => <th key={c.index} className="bg-sunken text-center text-xs font-medium text-muted">{c.letter}</th>)}</tr>
        </thead>
        <tbody>
          {view.rows.map((r) => {
            const first = r.cells.find((c) => c.v.trim());
            return (
              <tr key={r.row}>
                <td className="bg-sunken text-center text-xs text-muted">{r.row}</td>
                {r.kind === 'title'
                  ? <td colSpan={view.cols.length} className="text-sm font-bold tracking-wide text-ink">{first?.v}</td>
                  : r.cells.map((c, i) => (
                    <td key={i} className={r.kind === 'header' ? 'bg-primary-light font-semibold text-primary' : 'max-w-[20rem] break-words text-ink'}>
                      {c.link ? <a href={c.link} target="_blank" rel="noopener noreferrer" className="text-blue underline-offset-2 hover:underline">{short(c.v)}</a> : <span className="line-clamp-3 whitespace-pre-wrap" title={c.v}>{c.v}</span>}
                    </td>))}
              </tr>);
          })}
        </tbody>
      </table>
    </div>
  );
}
