'use client';
import { useState } from 'react';
import Link from 'next/link';

type Item = { key: string; title: string; description: string; priority: string; due_date: string | null; checklist: string[]; id?: string | null };

export default function AssistantPage() {
  const [text, setText] = useState('');
  const [items, setItems] = useState<Item[]>([]);
  const [missing, setMissing] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function call(url: string, body: unknown, done: (d: any) => void) {
    setBusy(true); setError('');
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      done(d);
    } catch (e) { setError(e instanceof Error && e.message ? e.message : 'Gagal. Coba lagi.'); }
    setBusy(false);
  }
  const draft = () => call('/api/ai/draft', { text }, (d) => { setItems(d.tasks.map((t: Item) => ({ ...t, key: crypto.randomUUID() }))); setMissing(d.missing_information); });
  const pending = items.filter((i) => !i.id);
  const apply = () => call('/api/ai/apply', { items: pending }, (d) => {
    setItems((old) => old.map((i) => ({ ...i, id: d.results.find((r: any) => r.key === i.key)?.id ?? i.id })));
    if (d.results.some((r: any) => !r.id)) setError('Sebagian tugas gagal dibuat. Tekan Apply untuk mengulang.');
  });
  const edit = (key: string, patch: Partial<Item>) => setItems((old) => old.map((i) => (i.key === key ? { ...i, ...patch } : i)));

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold">AI Assistant</h1>
      <textarea aria-label="Brief" className="w-full rounded-xl border border-line bg-transparent p-3" rows={8} maxLength={20000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Tempel brief di sini. Teks ini dikirim ke penyedia AI." />
      <button className="btn" disabled={busy || text.trim().length < 10} onClick={draft}>{busy ? 'Memproses…' : 'Buat draft'}</button>
      {error && <p role="alert">{error}</p>}
      {missing.length > 0 && <p className="text-sm text-muted">Belum jelas: {missing.join('; ')}</p>}
      {items.map((i) => (
        <div key={i.key} className="space-y-2 rounded-xl border border-line p-3">
          <input aria-label="Judul" className="w-full bg-transparent font-medium" value={i.title} disabled={!!i.id} onChange={(e) => edit(i.key, { title: e.target.value })} />
          <p className="text-sm text-muted">{i.description}</p>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <select aria-label="Prioritas" className="bg-transparent" value={i.priority} disabled={!!i.id} onChange={(e) => edit(i.key, { priority: e.target.value })}>{['low', 'medium', 'high', 'urgent'].map((p) => <option key={p}>{p}</option>)}</select>
            <input aria-label="Tenggat" type="date" className="bg-transparent" value={i.due_date ?? ''} disabled={!!i.id} onChange={(e) => edit(i.key, { due_date: e.target.value || null })} />
            {i.id ? <Link className="underline" href={`/tasks/${i.id}`}>Lihat tugas</Link> : <button className="underline" onClick={() => setItems((o) => o.filter((x) => x.key !== i.key))}>Buang</button>}
          </div>
          {i.checklist.length > 0 && <ul className="list-disc pl-5 text-sm">{i.checklist.map((c, n) => <li key={n}>{c}</li>)}</ul>}
        </div>
      ))}
      {pending.length > 0 && <button className="btn" disabled={busy} onClick={apply}>Apply {pending.length} tugas</button>}
    </div>
  );
}
