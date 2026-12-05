import type { ReactNode } from 'react';
import type { Block, Run } from '@/lib/documents/doc-model';

/** Semua teks dirender sebagai teks biasa (bukan HTML mentah dari Google), jadi aman dari injeksi skrip. */
function Runs({ runs }: { runs: Run[] }) {
  return (
    <>{runs.map((r, i) => {
      let n: ReactNode = r.text;
      if (r.bold) n = <strong>{n}</strong>;
      if (r.italic) n = <em>{n}</em>;
      if (r.underline) n = <u>{n}</u>;
      if (r.strike) n = <s>{n}</s>;
      if (r.href) n = <a href={r.href} target="_blank" rel="noopener noreferrer" className="text-blue underline underline-offset-2">{n}</a>;
      return <span key={i}>{n}</span>;
    })}</>
  );
}

const HEAD: Record<number, string> = { 1: 'text-[18px]', 2: 'text-[16px]', 3: 'text-[15px]', 4: 'text-[15px]', 5: 'text-[14px]', 6: 'text-[14px]' };

export default function DocBody({ blocks }: { blocks: Block[] }) {
  return (
    <article className="text-ink">
      {blocks.map((b, i) => {
        switch (b.t) {
          case 'title': return <h2 key={i} className="font-serif text-[34px] font-bold leading-tight tracking-tight"><Runs runs={b.runs} /></h2>;
          case 'subtitle': return <p key={i} className="mt-1 whitespace-pre-wrap text-sm text-muted"><Runs runs={b.runs} /></p>;
          case 'heading': {
            const Tag = (`h${Math.min(b.level + 2, 6)}`) as 'h3';   // h1 = judul halaman, h2 = judul di dalam dokumen
            return <Tag key={i} id={b.id} className={`${HEAD[b.level]} mb-2 mt-8 scroll-mt-24 font-semibold`}><Runs runs={b.runs} /></Tag>;
          }
          case 'p': return <p key={i} className="my-3 whitespace-pre-wrap text-[15px] leading-7"><Runs runs={b.runs} /></p>;
          case 'list': return (
            <div key={i} className="my-3 space-y-1.5">
              {b.items.map((it, j) => (
                <div key={j} className="flex gap-2 text-[15px] leading-7" style={{ paddingLeft: it.level * 22 + 10 }}>
                  <span aria-hidden className="w-5 shrink-0 text-muted">{it.label}</span>
                  <span className="min-w-0 whitespace-pre-wrap"><Runs runs={it.runs} /></span>
                </div>
              ))}
            </div>);
          case 'table': return (
            <div key={i} className="my-5 overflow-x-auto">
              <table className="doc-table"><tbody>{b.rows.map((row, ri) => (
                <tr key={ri}>{row.map((cell, ci) => (
                  <td key={ci}>{cell.length ? cell.map((para, pi) => <p key={pi} className="whitespace-pre-wrap"><Runs runs={para} /></p>) : null}</td>))}</tr>))}</tbody></table>
            </div>);
        }
      })}
    </article>
  );
}
