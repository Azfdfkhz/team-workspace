'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

const STATUS: Record<string, string> = { not_started: 'Belum mulai', todo: 'To do', in_progress: 'Dikerjakan', in_review: 'Direview', revision: 'Revisi', completed: 'Selesai', cancelled: 'Dibatalkan' };
const tgl = (d?: string | null) => (d ? new Date(d).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' }) : '—');

type Field = { name: string; label: string; type?: 'date' | 'area' | 'kind'; value?: string; hint?: string; required?: boolean };
type Ask = { title: string; note?: string; ok: string; danger?: boolean; fields: Field[]; alt?: { label: string; run: () => Promise<boolean> }; submit: (v: Record<string, string>) => Promise<boolean> };

export default function ProjectMap({ project, tasks, nodes, edges, milestones, links, people, canEdit }: any) {
  const router = useRouter();
  const sb = createClient();
  const [view, setView] = useState<'map' | 'outline'>('map');
  const [q, setQ] = useState('');
  const [attn, setAttn] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [from, setFrom] = useState<{ id: string; type: string } | null>(null);
  const [save, setSave] = useState('Tersimpan');
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState<Record<string, { x: number; y: number }>>({});
  const drag = useRef<any>(null);
  const pan = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [wire, setWire] = useState<{ a: any; x: number; y: number } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const popup = useRef<HTMLDialogElement>(null);
  const [ask, setAsk] = useState<Ask | null>(null);
  useEffect(() => { if (ask) popup.current?.showModal(); else popup.current?.close(); }, [ask]);
  useEffect(() => { if (window.innerWidth < 768) setView('outline'); }, []);

  // Task yang belum punya posisi tetap tampil; baris node dibuat saat pertama digeser/dihubungkan.
  const byTask = new Map(nodes.filter((n: any) => n.task_id).map((n: any) => [n.task_id, n]));
  const items: any[] = [
    ...nodes.filter((n: any) => !n.task_id).map((n: any) => ({ ...n, key: n.id })),
    ...tasks.map((t: any, i: number) => {
      const n: any = byTask.get(t.id);
      return { ...n, key: t.id, id: n?.id, node_type: 'task', task_id: t.id, task: t, title: t.title, x: n?.x ?? 300 + (Math.floor(i / 8) * 260), y: n?.y ?? 24 + (i % 8) * 110 };
    }),
  ].map((i) => ({ ...i, ...pos[i.key] }));
  const at = (nodeId: string) => items.find((i) => i.id === nodeId);
  const blocked = (i: any) => edges.some((e: any) => e.edge_type === 'blocks' && e.target_id === i.id && at(e.source_id)?.task?.status !== 'completed');
  const late = (i: any) => i.task?.due_at && new Date(i.task.due_at) < new Date() && !['completed', 'cancelled'].includes(i.task.status);
  const shown = items.filter((i) => i.title.toLowerCase().includes(q.toLowerCase()) && (!attn || blocked(i) || late(i)));
  const cur = items.find((i) => i.key === sel);
  const who = (i: any) => i.task?.task_assignees.map((a: any) => people.find((p: any) => p.id === a.user_id)?.display_name).filter(Boolean).join(', ');
  const msOf = (taskId: string) => milestones.find((m: any) => m.id === links.find((l: any) => l.task_id === taskId)?.milestone_id);
  const base = { workspace_id: '', project_id: project.id };

  async function run(fn: (ws: string) => PromiseLike<{ error: any }>) {
    setSave('Menyimpan…');
    const { data: p } = await sb.from('projects').select('workspace_id').eq('id', project.id).single();
    const { error } = p ? await fn(p.workspace_id) : { error: { message: 'offline' } };
    setSave(error ? `Gagal menyimpan: ${error.message}` : 'Tersimpan');
    if (!error) router.refresh();
    return !error;
  }
  const taskRow = (i: any, ws: string) => ({ ...base, workspace_id: ws, node_type: 'task', task_id: i.task_id, x: i.x, y: i.y });
  async function ensure(i: any, ws: string) {
    if (i.id) return i.id as string;
    const { data, error } = await sb.from('project_map_nodes').upsert(taskRow(i, ws), { onConflict: 'project_id,task_id' }).select('id').single();
    if (error) throw error;
    return data.id as string;
  }
  function add(node_type: 'idea' | 'group') {
    const idea = node_type === 'idea';
    setAsk({ title: idea ? 'Ide baru' : 'Grup baru', note: idea ? 'Ide belum menjadi tugas sampai kamu mengubahnya.' : 'Grup dipakai untuk mengelompokkan kotak di peta.', ok: idea ? 'Tambah ide' : 'Buat grup',
      fields: [{ name: 'title', label: idea ? 'Judul ide' : 'Nama grup', required: true }, ...(idea ? [{ name: 'description', label: 'Deskripsi', type: 'area' as const }] : [])],
      submit: (v) => run((ws) => sb.from('project_map_nodes').insert({ ...base, workspace_id: ws, node_type, title: v.title, description: v.description || null, x: 40, y: 40 + nodes.length * 30 })) });
  }
  function addSteps() {
    setAsk({ title: 'Buat tahapan', note: 'Satu baris satu tahap. Urutan dari atas ke bawah langsung disambung dengan panah.', ok: 'Buat tahapan',
      fields: [{ name: 'list', label: 'Tahapan', type: 'area', value: 'Planning\nBlockout\nUV mapping\nTexturing\nOptimization\nExport final' }],
      submit: (v) => {
        const names = v.list.split('\n').map((t) => t.trim().slice(0, 200)).filter(Boolean);
        if (!names.length) return Promise.resolve(false);
        const y = items.length ? Math.max(...items.map((i) => i.y)) + 130 : 40;
        return run(async (ws) => {
          const { data, error } = await sb.from('project_map_nodes').insert(names.map((title, n) => ({ ...base, workspace_id: ws, node_type: 'step', title, x: 40 + n * 270, y }))).select('id,x');
          if (error || names.length < 2) return { error };
          const ids = [...data].sort((a, b) => a.x - b.x).map((d) => d.id);
          return sb.from('project_map_edges').insert(ids.slice(1).map((target_id, n) => ({ ...base, workspace_id: ws, source_id: ids[n], target_id, edge_type: 'related' })));
        });
      } });
  }
  function addMilestone() {
    setAsk({ title: 'Target baru', note: `Target waktu untuk project ${project.name}.`, ok: 'Buat target',
      fields: [{ name: 'name', label: 'Nama target', required: true, hint: 'Contoh: Prototype, Alpha' }, { name: 'target_at', label: 'Tenggat (opsional)', type: 'date' }],
      submit: (v) => run((ws) => sb.from('project_milestones').insert({ ...base, workspace_id: ws, name: v.name, target_at: v.target_at || null })) });
  }
  function edit(n: any) {
    setAsk({ title: 'Ubah', ok: 'Simpan', fields: [{ name: 'title', label: 'Judul', required: true, value: n.title }, { name: 'description', label: 'Deskripsi', type: 'area', value: n.description ?? '' }],
      submit: (v) => run(() => sb.from('project_map_nodes').update({ title: v.title, description: v.description || null }).eq('id', n.id)) });
  }
  function remove(n: any) {
    setAsk({ title: 'Hapus kotak?', note: `“${n.title}” dan garis hubungannya akan dihapus dari peta.`, ok: 'Hapus', danger: true, fields: [],
      submit: async () => { const ok = await run(() => sb.from('project_map_nodes').delete().eq('id', n.id)); if (ok) setSel(null); return ok; } });
  }
  async function send(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const v = Object.fromEntries(Array.from(new FormData(ev.currentTarget), ([k, x]) => [k, String(x).trim()]));
    if (await ask!.submit(v)) setAsk(null);
  }
  function pick(i: any) {
    if (!from) return setSel(i.key);
    const a = items.find((x) => x.key === from.id);
    setFrom(null);
    if (!a || a.key === i.key) return;
    link(a, i, from.type);
  }
  function link(a: any, i: any, type: string) {
    run(async (ws) => {
      try {
        const source_id = await ensure(a, ws), target_id = await ensure(i, ws);
        if (type === 'parent') return await sb.from('project_map_nodes').update({ parent_id: target_id }).eq('id', source_id);
        return await sb.from('project_map_edges').insert({ ...base, workspace_id: ws, source_id, target_id, edge_type: type });
      } catch (error) { return { error }; }
    });
  }
  // Tarik dari titik di sisi kanan node. Jenis hubungan mengikuti node yang dihubungkan.
  function pull(e: React.PointerEvent, a: any) {
    e.stopPropagation(); e.preventDefault();
    const point = (ev: { clientX: number; clientY: number }) => { const r = svg.current!.getBoundingClientRect(); return { a, x: (ev.clientX - r.left) / zoom, y: (ev.clientY - r.top) / zoom }; };
    const moving = (ev: PointerEvent) => setWire(point(ev));
    const end = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', moving); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end);
      setWire(null);
      const key = ev.type === 'pointerup' && document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-key]')?.getAttribute('data-key');
      const b = items.find((x) => x.key === key);
      if (!b || b.key === a.key) return;
      if (b.node_type === 'group') link(a, b, 'parent');
      else if (a.node_type === 'group') link(b, a, 'parent');
      else link(a, b, a.task && b.task ? 'blocks' : 'related');
    };
    setWire(point(e));
    window.addEventListener('pointermove', moving); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
  }
  function cut(l: any) {
    if (!canEdit) return;
    const lepas = () => run(() => (l.type === 'tree' ? sb.from('project_map_nodes').update({ parent_id: null }).eq('id', l.b.id) : sb.from('project_map_edges').delete().eq('id', l.id)));
    if (l.type === 'tree') return setAsk({ title: 'Lepas garis?', note: `“${l.b.title}” akan keluar dari grup “${l.a.title}”.`, ok: 'Lepas garis', danger: true, fields: [], submit: lepas });
    setAsk({ title: 'Sisipkan di tengah', note: `Urutannya menjadi: ${l.a.title} → kotak baru → ${l.b.title}.`, ok: 'Sisipkan', alt: { label: 'Lepas garis', run: lepas },
      fields: [{ name: 'title', label: 'Nama kotak baru', required: true }, { name: 'kind', label: 'Jenis', type: 'kind' }],
      submit: (v) => insertBetween(l, v.title, v.kind) });
  }
  function insertBetween(l: any, title: string, node_type: string) {
    return run(async (ws) => {
      const { data, error } = await sb.from('project_map_nodes').insert({ ...base, workspace_id: ws, node_type, title, x: l.a.x + 270, y: l.b.y }).select('id').single();
      if (error) return { error };
      const added = await sb.from('project_map_edges').insert([[l.a.id, data.id], [data.id, l.b.id]].map(([source_id, target_id]) => ({ ...base, workspace_id: ws, source_id, target_id, edge_type: 'related' })));
      if (added.error) return added;
      const removed = await sb.from('project_map_edges').delete().eq('id', l.id);
      if (removed.error || l.b.x - l.a.x >= 540) return removed;
      // Beri ruang: geser kotak tujuan dan semua lanjutannya ke kanan.
      const after = new Set<string>([l.b.id]);
      after.forEach((id) => edges.forEach((e: any) => { if (e.source_id === id) after.add(e.target_id); }));
      const shift = l.a.x + 540 - l.b.x;
      const moved = await Promise.all(items.filter((i) => after.has(i.id)).map((i) => sb.from('project_map_nodes').update({ x: i.x + shift }).eq('id', i.id)));
      setPos({});
      return { error: moved.find((m) => m.error)?.error ?? null };
    });
  }
  function move(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    d.moved = true;
    setPos((p) => ({ ...p, [d.i.key]: { x: Math.round(d.i.x + (e.clientX - d.cx) / zoom), y: Math.round(d.i.y + (e.clientY - d.cy) / zoom) } }));
  }
  function drop() {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    const i = { ...d.i, ...pos[d.i.key] };
    run((ws) => (i.id ? sb.from('project_map_nodes').update({ x: i.x, y: i.y }).eq('id', i.id) : sb.from('project_map_nodes').upsert(taskRow(i, ws), { onConflict: 'project_id,task_id' })));
  }
  async function convert(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    const v = (k: string) => String(f.get(k) ?? '') || null;
    const ok = await run(() => sb.rpc('convert_idea_to_task', { p_node: cur.id, p_title: v('title') ?? '', p_description: v('description'), p_priority: v('priority'),
      p_due: v('due') ? new Date(`${v('due')}T23:59:00`).toISOString() : null, p_assignee: v('assignee'), p_milestone: v('milestone') }));
    if (ok) dialog.current?.close();
  }
  const badges = (i: any) => (
    <span className="flex flex-wrap gap-1 text-xs">
      {i.task && <span className="badge bg-sunken text-muted">{STATUS[i.task.status] ?? i.task.status}</span>}
      {i.node_type === 'idea' && <span className="badge bg-primary-soft text-ink">{i.converted_task_id ? 'Sudah jadi tugas' : 'Ide'}</span>}
      {i.node_type === 'step' && <span className="badge bg-surface text-muted">Tahapan</span>}
      {i.node_type === 'group' && <span className="badge bg-sunken text-muted">Grup · {items.filter((x) => x.parent_id === i.id).length}</span>}
      {blocked(i) && <span className="badge bg-bad-soft text-bad">⏳ Menunggu</span>}
      {late(i) && <span className="badge bg-bad-soft text-bad">Terlambat</span>}
    </span>
  );
  const tree = (parent: string | null, depth: number): React.ReactNode =>
    shown.filter((i) => (q || attn ? parent === null : (i.parent_id ?? null) === parent)).map((i) => (
      <li key={i.key}>
        <button onClick={() => pick(i)} style={{ paddingLeft: 12 + depth * 24 }} className="flex w-full flex-wrap items-center justify-between gap-2 border-b border-line py-3 pr-3 text-left text-sm">
          <span className={i.node_type === 'idea' ? 'italic' : 'font-medium'}>{i.title}</span>
          <span className="flex items-center gap-3 text-muted">{badges(i)}{i.task && <span>{who(i) || 'Tanpa PIC'} · {tgl(i.task.due_at)}</span>}</span>
        </button>
        {i.id && !q && !attn && <ul>{tree(i.id, depth + 1)}</ul>}
      </li>
    ));
  const lines = [
    ...items.filter((i) => i.parent_id).map((i) => ({ a: at(i.parent_id), b: i, type: 'tree', id: `p${i.key}` })),
    ...edges.map((e: any) => ({ a: at(e.source_id), b: at(e.target_id), type: e.edge_type, id: e.id })),
  ].filter((l) => l.a && l.b && shown.some((s) => s.key === l.a.key) && shown.some((s) => s.key === l.b.key));

  return (
    <section className="card !p-0">
      <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
        {(['map', 'outline'] as const).map((v) => <button key={v} aria-pressed={view === v} onClick={() => setView(v)} className={`btn btn-sm ${view === v ? 'btn-primary' : ''}`}>{v === 'map' ? 'Peta' : 'Daftar'}</button>)}
        <input className="input !w-44" aria-label="Cari" placeholder="Cari" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className={`btn btn-sm ${attn ? 'bg-warn-soft text-warn' : ''}`} aria-pressed={attn} onClick={() => setAttn(!attn)}>Perlu dicek · {items.filter((i) => blocked(i) || late(i)).length}</button>
        <span role="status" className="text-xs text-muted">{from ? 'Klik kotak tujuan' : save}</span>
        {canEdit && <span className="ml-auto flex gap-2">
          <button className="btn btn-sm" onClick={addMilestone}>+ Target</button>
          <button className="btn btn-sm" onClick={() => add('group')}>+ Grup</button>
          <button className="btn btn-sm" onClick={addSteps}>+ Tahapan</button>
          <button className="btn btn-sm btn-primary" onClick={() => add('idea')}>+ Ide</button></span>}
      </div>
      <div className="flex flex-col lg:flex-row">
        <div className="min-w-0 flex-1">
          {!items.length && <p className="p-8 text-center text-sm text-muted">Belum ada isi. Tambahkan ide, atau buat tugas di project ini.</p>}
          {view === 'outline' ? <ul>{tree(null, 0)}</ul> : (
            <div className="relative h-[70vh] cursor-grab select-none overflow-auto bg-canvas active:cursor-grabbing"
              onPointerDown={(e) => {
                if (e.pointerType !== 'mouse' || e.button !== 0 || (e.target as Element).closest('button,g')) return;
                const el = e.currentTarget;
                pan.current = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop };
                el.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => { const p = pan.current; if (p) e.currentTarget.scrollTo(p.left - (e.clientX - p.x), p.top - (e.clientY - p.y)); }}
              onPointerUp={() => { pan.current = null; }} onPointerCancel={() => { pan.current = null; }} style={{ backgroundImage: 'radial-gradient(rgb(var(--line-strong)) 1px, transparent 1px)', backgroundSize: '28px 28px' }}>
              <div className="relative" style={{ width: Math.max(900, ...items.map((i) => i.x + 260)) + 800, height: Math.max(600, ...items.map((i) => i.y + 130)) + 500, zoom }}>
                <svg ref={svg} className="pointer-events-none absolute inset-0 h-full w-full" fill="none">
                  <defs><marker id="panah" viewBox="0 0 8 8" refX="8" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L8 4L0 8z" className="fill-primary-deep" /></marker></defs>
                  {lines.map((l) => { const d = `M${l.a.x + 220} ${l.a.y + 40} C${l.a.x + 260} ${l.a.y + 40} ${l.b.x - 40} ${l.b.y + 40} ${l.b.x} ${l.b.y + 40}`; return (
                    <g key={l.id} onClick={() => cut(l)} className="cursor-pointer">
                      <path d={d} stroke="transparent" strokeWidth="14" style={{ pointerEvents: 'stroke' }} />
                      <path d={d} className={l.type === 'blocks' ? 'stroke-bad' : 'stroke-line-strong'} strokeWidth="1.5" strokeDasharray={l.type === 'tree' || l.a.node_type === 'step' ? undefined : '6 4'} markerEnd={l.type === 'tree' ? undefined : 'url(#panah)'} />
                    </g>); })}
                  {wire && <path d={`M${wire.a.x + 220} ${wire.a.y + 40} L${wire.x} ${wire.y}`} className="stroke-primary-deep" strokeWidth="2" />}
                </svg>
                {shown.map((i) => (
                  <button key={i.key} data-key={i.key} style={{ left: i.x, top: i.y, width: 220 }} onClick={() => pick(i)} onPointerMove={move} onPointerUp={drop}
                    onPointerDown={(e) => { if (canEdit && !from) { drag.current = { i, cx: e.clientX, cy: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); } }}
                    className={`absolute touch-none space-y-2 border p-3 text-left ${i.node_type === 'step' ? 'bg-primary-soft' : 'bg-surface'} ${i.node_type === 'group' ? 'rounded-full px-5' : 'rounded-xl'} ${i.node_type === 'idea' ? 'border-dashed border-primary' : 'border-line-strong'} ${sel === i.key ? 'ring-2 ring-primary-deep' : ''}`}>
                    <span className="block text-sm font-semibold text-ink">{i.title}</span>{badges(i)}
                    {canEdit && <span aria-hidden title="Tarik ke kotak lain untuk menghubungkan" onPointerDown={(e) => pull(e, i)} onClick={(e) => e.stopPropagation()}
                      className="absolute -right-3 top-7 !mt-0 h-6 w-6 cursor-crosshair touch-none rounded-full border-4 border-surface bg-primary-deep" />}
                  </button>
                ))}
              </div>
              <div className="sticky bottom-3 left-3 inline-flex items-center gap-1 rounded-full border border-line bg-surface p-1">
                <button className="btn btn-sm btn-icon" aria-label="Perkecil" onClick={() => setZoom(Math.max(0.4, zoom - 0.1))}>−</button>
                <button className="btn btn-sm" title="Kembali ke 100%" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
                <button className="btn btn-sm btn-icon" aria-label="Perbesar" onClick={() => setZoom(Math.min(1.6, zoom + 0.1))}>+</button>
              </div>
            </div>
          )}
          {milestones.length > 0 && <ul className="flex flex-wrap gap-3 border-t border-line p-3">{milestones.map((m: any) => {
            const ts = tasks.filter((t: any) => t.status !== 'cancelled' && links.some((l: any) => l.task_id === t.id && l.milestone_id === m.id));
            const done = ts.filter((t: any) => t.status === 'completed').length;
            return <li key={m.id} className="w-56 rounded-xl border border-l-4 border-line border-l-primary-deep p-3 text-sm"><b>{m.name}</b>
              <span className="block text-xs text-muted">Tenggat {tgl(m.target_at)}</span>
              <span className="block text-xs text-muted">{ts.length ? `${done} dari ${ts.length} tugas selesai · ${Math.round((done / ts.length) * 100)}%` : 'Belum ada tugas tertaut'}</span></li>;
          })}</ul>}
        </div>
        {cur && <aside className="space-y-3 border-t border-line p-4 lg:w-80 lg:border-l lg:border-t-0">
          <div className="flex justify-between gap-2"><h2 className="font-display text-2xl text-ink">{cur.title}</h2><button aria-label="Tutup" onClick={() => setSel(null)}>✕</button></div>
          {badges(cur)}
          {cur.description && <p className="text-sm text-muted">{cur.description}</p>}
          {cur.task && <><p className="text-sm">PIC: {who(cur) || '—'}<br />Tenggat: {tgl(cur.task.due_at)}<br />Target: {msOf(cur.task_id)?.name ?? '—'}</p>
            <Link className="btn btn-primary w-full" href={`/tasks/${cur.task_id}`}>Buka detail tugas</Link>
            {canEdit && <label className="label">Target<select className="input" value={msOf(cur.task_id)?.id ?? ''} onChange={(e) => run((ws) => e.target.value
              ? sb.from('milestone_tasks').upsert({ task_id: cur.task_id, milestone_id: e.target.value, workspace_id: ws })
              : sb.from('milestone_tasks').delete().eq('task_id', cur.task_id))}><option value="">Tanpa target</option>{milestones.map((m: any) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>}</>}
          {cur.converted_task_id && <Link className="btn w-full" href={`/tasks/${cur.converted_task_id}`}>Buka tugasnya</Link>}
          {canEdit && <div className="flex flex-wrap gap-2">
            {cur.node_type === 'idea' && !cur.converted_task_id && <button className="btn btn-primary w-full" onClick={() => dialog.current?.showModal()}>Jadikan tugas</button>}
            {([['related', 'Sambungkan'], ['blocks', 'Harus selesai sebelum…'], ['parent', 'Masukkan ke grup…']] as const).map(([type, label]) => <button key={type} className="btn btn-sm" onClick={() => setFrom({ id: cur.key, type })}>{label}</button>)}
            {edges.filter((e: any) => e.source_id === cur.id).map((e: any) => <button key={e.id} className="btn btn-sm" onClick={() => run(() => sb.from('project_map_edges').delete().eq('id', e.id))}>Lepas → {at(e.target_id)?.title}</button>)}
            {!cur.task && <>
              <button className="btn btn-sm" onClick={() => edit(cur)}>Ubah</button>
              <button className="btn btn-sm btn-danger" onClick={() => remove(cur)}>Hapus</button></>}
          </div>}
        </aside>}
      </div>
      <dialog ref={popup} onClose={() => setAsk(null)} className="w-[min(92vw,28rem)] rounded-2xl border border-line bg-surface p-6 text-ink shadow-xl backdrop:bg-ink/40">
        {ask && <form key={ask.title} onSubmit={send} className="space-y-4">
          <div><h2 className="font-display text-2xl">{ask.title}</h2>{ask.note && <p className="mt-1 text-sm text-muted">{ask.note}</p>}</div>
          {ask.fields.map((f) => <label key={f.name} className="label">{f.label}
            {f.type === 'kind' ? <select className="input mt-1.5" name={f.name}><option value="step">Tahapan</option><option value="idea">Ide</option></select>
              : f.type === 'area' ? <textarea className="input mt-1.5" rows={3} name={f.name} defaultValue={f.value} />
              : <input className="input mt-1.5" name={f.name} type={f.type ?? 'text'} defaultValue={f.value} placeholder={f.hint} required={f.required} pattern={f.required ? '.*\\S.*' : undefined} maxLength={120} />}</label>)}
          <p role="status" className="text-sm text-bad">{save.startsWith('Gagal') && save}</p>
          <div className="flex justify-end gap-2">{ask.alt && <button type="button" className="btn btn-danger mr-auto" onClick={async () => { if (await ask.alt!.run()) setAsk(null); }}>{ask.alt.label}</button>}
            <button type="button" className="btn" onClick={() => setAsk(null)}>Batal</button>
            <button className={`btn ${ask.danger ? 'btn-danger' : 'btn-primary'}`} disabled={save === 'Menyimpan…'}>{ask.ok}</button></div>
        </form>}
      </dialog>
      <dialog ref={dialog} className="w-[min(92vw,34rem)] rounded-2xl bg-surface p-6 text-ink backdrop:bg-ink/40">
        {cur?.node_type === 'idea' && <form key={cur.key} onSubmit={convert} className="space-y-3">
          <h2 className="font-display text-2xl">Jadikan tugas</h2>
          <p className="text-sm text-muted">Tugas baru dibuat di project {project.name} dan ditautkan ke ide ini.</p>
          <label className="label">Judul<input className="input" name="title" defaultValue={cur.title} required /></label>
          <label className="label">Deskripsi<textarea className="input" name="description" defaultValue={cur.description ?? ''} /></label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="label">PIC<select className="input" name="assignee"><option value="">Belum ditentukan</option>{people.map((p: any) => <option key={p.id} value={p.id}>{p.display_name}</option>)}</select></label>
            <label className="label">Tenggat<input className="input" type="date" name="due" /></label>
            <label className="label">Prioritas<select className="input" name="priority" defaultValue="medium"><option value="low">Rendah</option><option value="medium">Sedang</option><option value="high">Tinggi</option><option value="urgent">Mendesak</option></select></label>
            <label className="label">Target<select className="input" name="milestone"><option value="">Tanpa target</option>{milestones.map((m: any) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
          </div>
          <p role="status" className="text-sm text-bad">{save.startsWith('Gagal') && save}</p>
          <div className="flex justify-end gap-2"><button type="button" className="btn" onClick={() => dialog.current?.close()}>Batal</button><button className="btn btn-primary" disabled={save === 'Menyimpan…'}>Buat tugas</button></div>
        </form>}
      </dialog>
    </section>
  );
}
