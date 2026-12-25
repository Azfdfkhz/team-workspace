'use client';
import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import Icon from '@/components/Icon';
import { colorFor } from '@/lib/activity';
import { TEMPLATE, parseImport, type ImportTask } from '@/lib/task-import';
import { importTasks } from './actions';

const PRIO = {
  low: ['Rendah', 'bg-neutral-soft text-muted', 'fill-muted'], medium: ['Sedang', 'bg-info-soft text-info', 'fill-info'],
  high: ['Tinggi', 'bg-warn-soft text-warn', 'fill-warn'], urgent: ['Mendesak', 'bg-bad-soft text-bad', 'fill-bad'],
} as const;
const RULES = ['Maksimal 50 tugas sekali import.', 'Setiap tugas punya id unik, misalnya T1, T2.', 'priority: low, medium, high, atau urgent.',
  'due berformat YYYY-MM-DD, atau null bila tidak disebut.', 'after berisi id tugas yang harus selesai lebih dulu. Tidak boleh saling menunggu.'];
const tanggal = (d: string) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(d));

const Side = ({ title, sub, children }: { title: string; sub: string; children: ReactNode }) => (
  <section className="card p-5"><h2 className="font-serif !text-2xl !font-normal">{title}</h2><p className="mb-4 text-sm text-muted">{sub}</p>{children}</section>
);
const Step = ({ n, title, sub, children }: { n: number; title: string; sub: string; children: ReactNode }) => (
  <li className="group flex gap-5">
    <div className="flex flex-col items-center">
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full border border-primary font-serif text-xl ${n === 1 ? 'bg-primary text-on-primary' : ''}`}>{n}</span>
      <span className="my-2 w-px flex-1 bg-line group-last:hidden" />
    </div>
    <div className="min-w-0 flex-1 pb-8"><h2 className="font-serif text-2xl">{title}</h2><p className="mb-3 mt-1 text-sm text-muted">{sub}</p>{children}</div>
  </li>
);

function MapPreview({ tasks }: { tasks: ImportTask[] }) {
  const at = new Map(tasks.map((t) => [t.id, { x: t.level * 100, y: t.row * 64 + 18 }]));
  const w = Math.max(4, ...tasks.map((t) => t.level + 1)) * 100 - 12;
  const h = Math.max(3, ...tasks.map((t) => t.row + 1)) * 64 + 18;
  return (
    <svg viewBox={`-4 0 ${w + 8} ${h}`} className="w-full rounded-xl border border-line bg-canvas" role="img" aria-label="Pratinjau peta dependensi">
      {tasks.flatMap((t) => t.after.map((a) => {
        const s = at.get(a)!, e = at.get(t.id)!;
        return <path key={a + t.id} d={`M${s.x + 82} ${s.y + 24}C${s.x + 96} ${s.y + 24} ${e.x - 14} ${e.y + 24} ${e.x} ${e.y + 24}`} fill="none" className="stroke-primary" opacity=".6" />;
      }))}
      {[...new Set(tasks.map((t) => t.level))].map((l) => <text key={l} x={l * 100} y={11} fontSize="9" className="fill-muted">Kolom {l + 1}</text>)}
      {tasks.map((t) => { const p = at.get(t.id)!; return (
        <g key={t.id} transform={`translate(${p.x} ${p.y})`}>
          <rect width="82" height="48" rx="8" className="fill-surface stroke-line" />
          <rect x="3" y="10" width="3" height="28" className={PRIO[t.priority][2]} />
          <text x="13" y="20" fontSize="10" fontWeight="600" className="fill-ink">{t.id}</text>
          <text x="13" y="36" fontSize="9" className="fill-muted">{t.title.length > 12 ? `${t.title.slice(0, 11)}…` : t.title}</text>
        </g>); })}
    </svg>
  );
}

export default function ImportForm({ projects }: { projects: { id: string; name: string }[] }) {
  const [text, setText] = useState('');
  const [project, setProject] = useState('');
  const [tasks, setTasks] = useState<ImportTask[]>([]);
  const [key, setKey] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<number | null>(null);

  const done = created !== null;
  const name = projects.find((p) => p.id === project)?.name;
  const edges = tasks.reduce((n, t) => n + new Set(t.after).size, 0);

  function download() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([TEMPLATE], { type: 'text/markdown' }));
    a.download = 'template-tugas.md';
    a.click();
    URL.revokeObjectURL(a.href);
  }
  function preview() {
    setError('');
    try { setTasks(parseImport(text)); setKey(crypto.randomUUID()); window.scrollTo(0, 0); }
    catch (e) { setError((e as Error).message); }
  }
  async function apply() {
    setBusy(true); setError('');
    try {
      const r = await importTasks(key, project, JSON.stringify({ tasks }));
      if (r.error) setError(r.error); else { setCreated(r.count || tasks.length); window.scrollTo(0, 0); }
    } catch { setError('Koneksi gagal. Tekan Apply lagi.'); }
    setBusy(false);
  }
  const reset = () => { setTasks([]); setText(''); setCreated(null); setError(''); };
  const cut = error.indexOf('. ') + 1 || error.length;

  return (
    <div className="mx-auto max-w-6xl">
      <p className="text-sm text-muted">Tugas</p>
      <h1 className="page-title">Import tugas</h1>
      <p className="mb-8 mt-3 max-w-2xl text-muted">
        {done ? 'Import selesai. Kamu bisa mengimpor brief lain kapan saja.' : tasks.length ? 'Periksa daftar di bawah. Tugas yang bergantung pada tugas lain tampil menjorok ke kanan.' : 'Ubah brief menjadi banyak tugas sekaligus. Unduh template, minta AI mengisinya, lalu tempel jawabannya di sini.'}
      </p>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        {!tasks.length ? (
          <ol>
            <Step n={1} title="Unduh template" sub="Berkas ini berisi instruksi dan contoh format. Berikan ke AI mana pun bersama brief-mu.">
              <div className="flex flex-wrap items-center gap-3">
                <button className="btn" onClick={download}><Icon name="download" /> Download template</button>
                <span className="text-sm text-muted">template-tugas.md</span>
              </div>
            </Step>
            <Step n={2} title="Tempel jawaban AI" sub="Salin seluruh jawaban AI, termasuk tanda kurung di awal dan akhir.">
              <textarea aria-label="Jawaban AI" aria-invalid={!!error} className={`input h-64 w-full py-3 font-mono text-sm ${error ? '!border-bad' : ''}`} placeholder="Tempel jawaban AI di sini…" value={text} onChange={(e) => { setText(e.target.value); setError(''); }} />
              {error && (
                <div role="alert" className="mt-3 rounded-xl border-l-4 border-bad bg-bad-soft p-4 text-sm text-bad">
                  <p className="flex items-center gap-2 font-semibold"><Icon name="alert" /> {error.slice(0, cut)}</p>
                  <p className="mt-1">{error.slice(cut)} Minta AI memperbaiki jawabannya, lalu tempel lagi.</p>
                  <button className="mt-3 flex items-center gap-2 font-semibold" onClick={() => navigator.clipboard?.writeText(`Jawabanmu ditolak: ${error} Perbaiki dan kirim ulang JSON lengkapnya.`)}><Icon name="copy" /> Salin pesan galat untuk AI</button>
                </div>
              )}
            </Step>
            <Step n={3} title="Pilih project" sub="Menentukan tugas masuk ke project mana.">
              <div className="flex items-center gap-2">
                {project && <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: colorFor(project) }} />}
                <select aria-label="Project" className="input w-full" value={project} onChange={(e) => setProject(e.target.value)}>
                  <option value="">Tanpa project (peta tidak dibuat)</option>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <p className="mt-2 text-sm text-muted">{name ? `Tugas dan peta dibuat di project ${name}.` : 'Tugas tetap dibuat tanpa project, tetapi Peta Proyek tidak terbentuk.'}</p>
            </Step>
            <Step n={4} title="Periksa dulu" sub="Preview memeriksa format dan menampilkan daftar tugas sebelum apa pun dibuat.">
              <button className="btn btn-primary" disabled={!text.trim()} onClick={preview}>Preview</button>
            </Step>
          </ol>
        ) : (
          <div>
            {done ? (
              <div role="status" className="mb-8 rounded-2xl border border-line bg-primary-soft p-6">
                <h2 className="flex items-center gap-3 font-serif text-3xl"><Icon name="check" /> {created} tugas dibuat{name ? ` di ${name}` : ''}</h2>
                <p className="my-3 text-sm text-muted">Semua tugas sudah ada di daftar tugas{name ? `, dan peta project terbentuk dengan ${tasks.length} node serta ${edges} garis ketergantungan` : ''}.</p>
                <div className="flex flex-wrap gap-3">
                  {name && <Link className="btn btn-primary" href={`/projects/${project}/map`}>Buka peta project</Link>}
                  <Link className="btn" href="/tasks">Lihat tugas</Link>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-10 border-b border-ink pb-4">
                {[[tasks.length, 'tugas'], [Math.max(...tasks.map((t) => t.level)) + 1, 'tingkat dependensi'], [tasks.filter((t) => !t.due).length, 'tanpa tenggat']].map(([n, l]) => (
                  <p key={l} className="text-sm"><span className="block font-serif text-5xl">{n}</span>{l}</p>
                ))}
                <p className="ml-auto self-end text-sm text-muted">Judul bisa kamu ubah langsung sebelum Apply.</p>
              </div>
            )}
            <ul className={done ? 'opacity-60' : ''}>
              {tasks.map((t, n) => (
                <li key={t.id} style={{ marginLeft: Math.min(t.level, 4) * 28 }} className={`border-b border-line py-4 ${t.level ? 'border-l-2 pl-3' : ''}`}>
                  <div className="flex items-center gap-3">
                    <input aria-label={`Judul ${t.id}`} className="min-w-0 flex-1 bg-transparent text-lg font-medium" value={t.title} disabled={done} onChange={(e) => setTasks((o) => o.map((x, i) => (i === n ? { ...x, title: e.target.value } : x)))} />
                    <span className="rounded bg-neutral-soft px-2 text-xs text-muted">{t.id}</span>
                  </div>
                  <p className="mt-2 flex flex-wrap items-center gap-3 text-sm text-muted">
                    <span className={`rounded-full px-3 text-xs font-medium ${PRIO[t.priority][1]}`}>{PRIO[t.priority][0]}</span>
                    <span>{t.due ? tanggal(t.due) : 'Tanpa tenggat'}</span>
                    {t.after.length > 0 && <span className="rounded-full border border-line px-3 text-xs">setelah {t.after.join(', ')}</span>}
                    {t.checklist.length > 0 && <span>{t.checklist.length} item checklist</span>}
                  </p>
                </li>
              ))}
            </ul>
            {error && <p role="alert" className="mt-3 text-sm text-bad">{error}</p>}
            <div className="card mt-6 flex flex-wrap items-center gap-3 p-5">
              <p className="mr-auto text-sm">{done ? 'Klik ulang tidak membuat duplikat.' : <><b>{tasks.length} tugas</b> siap dibuat{name && <> di <b>{name}</b></>}</>}</p>
              {done ? <button className="btn" onClick={reset}>Import brief lain</button> : <>
                <button className="btn" disabled={busy} onClick={() => { setTasks([]); setError(''); }}>Ubah jawaban</button>
                <button className="btn btn-primary" disabled={busy} onClick={apply}>{busy ? 'Membuat…' : `Apply ${tasks.length} tugas`}</button>
              </>}
            </div>
          </div>
        )}
        <aside className="space-y-5">
          {!tasks.length ? <>
            <Side title="Isi template" sub="Berkas yang kamu berikan ke AI">
              <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-xl border border-line bg-canvas p-4 text-xs leading-6">{TEMPLATE}</pre>
            </Side>
            <Side title="Aturan format" sub="Dicek otomatis saat Preview">
              <ul>{RULES.map((r) => <li key={r} className="flex gap-3 border-t border-line py-3 text-sm"><Icon name="check" />{r}</li>)}</ul>
            </Side>
          </> : <>
            <Side title="Pratinjau peta" sub="Kolom mengikuti urutan ketergantungan">
              <MapPreview tasks={tasks} />
              <p className="mt-4 text-sm text-muted">{tasks.length} node tugas · {edges} garis ketergantungan</p>
            </Side>
            <Side title="Tujuan" sub={name ? `Project ${name}` : 'Tanpa project'}>
              <ul className="space-y-3 text-sm">
                <li>{tasks.length} tugas masuk ke daftar tugas</li>
                <li>{name ? 'Node dan garis dibuat di Peta Proyek' : 'Peta Proyek tidak dibuat'}</li>
                <li>Semua berhasil atau tidak ada yang dibuat. Menekan Apply dua kali tidak membuat duplikat.</li>
              </ul>
            </Side>
          </>}
        </aside>
      </div>
    </div>
  );
}
