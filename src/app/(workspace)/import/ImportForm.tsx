'use client';
import { useState } from 'react';
import Link from 'next/link';
import { TEMPLATE, parseImport, type ImportTask } from '@/lib/task-import';
import { importTasks } from './actions';

export default function ImportForm({ projects }: { projects: { id: string; name: string }[] }) {
  const [text, setText] = useState('');
  const [project, setProject] = useState('');
  const [tasks, setTasks] = useState<ImportTask[]>([]);
  const [key, setKey] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  function download() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([TEMPLATE], { type: 'text/markdown' }));
    a.download = 'template-tugas.md';
    a.click();
    URL.revokeObjectURL(a.href);
  }
  function preview() {
    setMessage(''); setDone(false);
    try { setTasks(parseImport(text)); setKey(crypto.randomUUID()); }
    catch (e) { setTasks([]); setMessage((e as Error).message); }
  }
  async function apply() {
    setBusy(true);
    try {
      const r = await importTasks(key, project, JSON.stringify({ tasks }));
      if (r.error) setMessage(r.error);
      else { setDone(true); setMessage(r.count ? `${r.count} tugas dibuat.` : 'Sudah pernah diimport.'); }
    } catch { setMessage('Koneksi gagal. Tekan Apply lagi.'); }
    setBusy(false);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold">Import Tugas</h1>
      <p className="text-sm text-muted">1. Download template. 2. Berikan ke AI bersama brief Anda. 3. Tempel jawabannya di sini.</p>
      <button className="btn" onClick={download}>Download template</button>
      <textarea aria-label="Jawaban AI" className="w-full rounded-xl border border-line bg-transparent p-3 font-mono text-sm" rows={10} value={text} onChange={(e) => { setText(e.target.value); setTasks([]); }} />
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Project" className="rounded-xl border border-line bg-transparent p-2" value={project} onChange={(e) => setProject(e.target.value)}>
          <option value="">Tanpa project (tanpa peta)</option>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <button className="btn" disabled={!text.trim()} onClick={preview}>Preview</button>
      </div>
      {message && <p role="status">{message}</p>}
      {tasks.map((t, n) => (
        <div key={t.id} className="flex items-start gap-3 rounded-xl border border-line p-3" style={{ marginLeft: Math.min(t.level, 4) * 24 }}>
          <div className="flex-1">
            <input aria-label="Judul" className="w-full bg-transparent font-medium" value={t.title} disabled={done} onChange={(e) => setTasks((o) => o.map((x, i) => (i === n ? { ...x, title: e.target.value } : x)))} />
            <p className="text-sm text-muted">{[t.priority, t.due, t.after.length ? `setelah ${t.after.join(', ')}` : '', t.checklist.length ? `${t.checklist.length} checklist` : ''].filter(Boolean).join(' · ')}</p>
          </div>
          <span className="text-sm text-muted">{t.id}</span>
        </div>
      ))}
      {tasks.length > 0 && !done && <button className="btn" disabled={busy} onClick={apply}>Apply {tasks.length} tugas</button>}
      {done && <Link className="underline" href={project ? `/projects/${project}/map` : '/tasks'}>{project ? 'Buka peta project' : 'Lihat tugas'}</Link>}
    </div>
  );
}
