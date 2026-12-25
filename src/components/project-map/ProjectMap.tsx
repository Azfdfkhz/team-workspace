'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { setStatus } from '@/app/(workspace)/tasks/[taskId]/actions';

const STATUS: Record<string, string> = { not_started: 'Belum mulai', todo: 'To do', in_progress: 'Dikerjakan', in_review: 'Direview', revision: 'Revisi', completed: 'Selesai', cancelled: 'Dibatalkan' };
const tgl = (d?: string | null) => (d ? new Date(d).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' }) : '—');

type Field = { name: string; label: string; type?: 'date' | 'area' | 'kind'; value?: string; hint?: string; required?: boolean };
type Ask = { title: string; note?: string; ok: string; danger?: boolean; fields: Field[]; alt?: { label: string; run: () => Promise<boolean> }; submit: (v: Record<string, string>) => Promise<boolean> };

export default function ProjectMap({ project, tasks, nodes: serverNodes, edges: serverEdges, milestones, links, people, canEdit, me }: any) {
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
  // Optimistis: peta berubah dulu, simpan berjalan di belakang secara berurutan.
  const [local, setLocal] = useState<{ nodes: any[]; edges: any[] }>({ nodes: serverNodes, edges: serverEdges });
  const { nodes, edges } = local;
  const antre = useRef<Promise<unknown>>(Promise.resolve());
  const tertunda = useRef(0);
  const gagal = useRef('');
  useEffect(() => { if (!tertunda.current) setLocal({ nodes: serverNodes, edges: serverEdges }); }, [serverNodes, serverEdges]);
  useEffect(() => {
    const tahan = (e: BeforeUnloadEvent) => { if (tertunda.current) e.preventDefault(); };
    window.addEventListener('beforeunload', tahan);
    return () => window.removeEventListener('beforeunload', tahan);
  }, []);
  const [lama, setLama] = useState<Record<string, { x: number; y: number }> | null>(null);
  const zoomed = useRef(false);
  const [opt, setOpt] = useState<Record<string, 'doing' | 'done' | null>>({});
  useEffect(() => { setOpt({}); }, [serverNodes, tasks]);
  const [multi, setMulti] = useState<string[]>([]);
  const [box, setBox] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const frame = useRef<HTMLElement>(null);
  const [full, setFull] = useState(false);
  const board = useRef<HTMLDivElement>(null);
  const pan = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [wire, setWire] = useState<{ a: any; x: number; y: number } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const popup = useRef<HTMLDialogElement>(null);
  const [ask, setAsk] = useState<Ask | null>(null);
  useEffect(() => { if (ask) popup.current?.showModal(); else popup.current?.close(); }, [ask]);
  useEffect(() => { if (window.innerWidth < 768) setView('outline'); }, []);

  // Layar penuh browser bila didukung; lapisan penuh (CSS) sebagai cadangan, mis. di iPhone.
  function toggleFull() {
    const next = !full;
    setFull(next);
    if (next) frame.current?.requestFullscreen?.().catch(() => {});
    else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }
  useEffect(() => {
    const change = () => { if (!document.fullscreenElement) setFull(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) setFull(false); };
    document.addEventListener('fullscreenchange', change);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('fullscreenchange', change); document.removeEventListener('keydown', key); };
  }, []);

  // Tahan klik kanan + scroll = zoom, berpusat di kursor.
  useEffect(() => {
    const el = board.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (!(e.buttons & 2) || drag.current) return;
      e.preventDefault();
      zoomed.current = true;
      const next = Math.min(1.6, Math.max(0.4, Math.round((zoom + (e.deltaY < 0 ? 0.1 : -0.1)) * 10) / 10));
      if (next === zoom) return;
      const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      const left = (el.scrollLeft + x) * (next / zoom) - x, top = (el.scrollTop + y) * (next / zoom) - y;
      setZoom(next);
      requestAnimationFrame(() => { el.scrollTo(left, top); if (pan.current) pan.current = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop }; });
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [zoom, view]);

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

  type Patch = (l: { nodes: any[]; edges: any[] }) => { nodes: any[]; edges: any[] };
  // Dengan patch: langsung dianggap berhasil (dialog tertutup seketika). Tanpa patch: tunggu server.
  function run(fn: (ws: string) => PromiseLike<{ error: any }>, patch?: Patch): Promise<boolean> {
    if (patch) setLocal(patch);
    tertunda.current++;
    setSave('Menyimpan…');
    const job = antre.current.then(async () => {
      let error: any;
      try { ({ error } = await fn(project.workspace_id)); } catch (e) { error = e; }
      if (error) gagal.current = `Gagal menyimpan: ${error.message ?? 'koneksi terputus'}`;
      if (--tertunda.current === 0) {
        setSave(gagal.current || 'Tersimpan');
        if (gagal.current) { setLocal({ nodes: serverNodes, edges: serverEdges }); setPos({}); setOpt({}); gagal.current = ''; }
        router.refresh();
      }
      return !error;
    });
    antre.current = job;
    return patch ? Promise.resolve(true) : job;
  }
  // id dibuat di browser supaya kotak baru bisa langsung dipakai sebelum tersimpan.
  const uid = () => '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16));
  const addNodes = (list: any[], links: any[] = []): Patch => (l) => ({ nodes: [...l.nodes, ...list], edges: [...l.edges, ...links] });
  const editNode = (id: string, v: any): Patch => (l) => ({ ...l, nodes: l.nodes.map((n) => (n.id === id ? { ...n, ...v } : n)) });
  const taskRow = (i: any, ws: string) => ({ ...base, workspace_id: ws, node_type: 'task', task_id: i.task_id, x: i.x, y: i.y });
  function add(node_type: 'idea' | 'group') {
    const idea = node_type === 'idea';
    setAsk({ title: idea ? 'Ide baru' : 'Grup baru', note: idea ? 'Ide belum menjadi tugas sampai kamu mengubahnya.' : 'Grup dipakai untuk mengelompokkan kotak di peta.', ok: idea ? 'Tambah ide' : 'Buat grup',
      fields: [{ name: 'title', label: idea ? 'Judul ide' : 'Nama grup', required: true }, ...(idea ? [{ name: 'description', label: 'Deskripsi', type: 'area' as const }] : [])],
      submit: (v) => {
        const row = { ...base, id: uid(), workspace_id: project.workspace_id, node_type, title: v.title, description: v.description || null, x: 40, y: 40 + nodes.length * 30 };
        return run(() => sb.from('project_map_nodes').insert(row), addNodes([row]));
      } });
  }
  function addSteps() {
    setAsk({ title: 'Buat tahapan', note: 'Satu baris satu tahap. Urutan dari atas ke bawah langsung disambung dengan panah.', ok: 'Buat tahapan',
      fields: [{ name: 'list', label: 'Tahapan', type: 'area', value: 'Planning\nBlockout\nUV mapping\nTexturing\nOptimization\nExport final' }],
      submit: (v) => {
        const names = v.list.split('\n').map((t) => t.trim().slice(0, 200)).filter(Boolean);
        if (!names.length) return Promise.resolve(false);
        const y = items.length ? Math.max(...items.map((i) => i.y)) + 130 : 40;
        const rows = names.map((title, n) => ({ ...base, id: uid(), workspace_id: project.workspace_id, node_type: 'step', title, x: 40 + n * 270, y }));
        const garis = rows.slice(1).map((r, n) => ({ ...base, id: uid(), workspace_id: project.workspace_id, source_id: rows[n].id, target_id: r.id, edge_type: 'related' }));
        return run(async () => {
          const added = await sb.from('project_map_nodes').insert(rows);
          return added.error || !garis.length ? added : sb.from('project_map_edges').insert(garis);
        }, addNodes(rows, garis));
      } });
  }
  function addMilestone() {
    setAsk({ title: 'Target baru', note: `Target waktu untuk project ${project.name}.`, ok: 'Buat target',
      fields: [{ name: 'name', label: 'Nama target', required: true, hint: 'Contoh: Prototype, Alpha' }, { name: 'target_at', label: 'Tenggat (opsional)', type: 'date' }],
      submit: (v) => run((ws) => sb.from('project_milestones').insert({ ...base, workspace_id: ws, name: v.name, target_at: v.target_at || null })) });
  }
  function edit(n: any) {
    setAsk({ title: 'Ubah', ok: 'Simpan', fields: [{ name: 'title', label: 'Judul', required: true, value: n.title }, { name: 'description', label: 'Deskripsi', type: 'area', value: n.description ?? '' }],
      submit: (v) => { const u = { title: v.title, description: v.description || null }; return run(() => sb.from('project_map_nodes').update(u).eq('id', n.id), editNode(n.id, u)); } });
  }
  function remove(n: any) {
    setAsk({ title: 'Hapus kotak?', note: `“${n.title}” dan garis hubungannya akan dihapus dari peta.`, ok: 'Hapus', danger: true, fields: [],
      submit: () => { setSel(null); return run(() => sb.from('project_map_nodes').delete().eq('id', n.id), (l) => ({
        nodes: l.nodes.filter((x) => x.id !== n.id).map((x) => (x.parent_id === n.id ? { ...x, parent_id: null } : x)),
        edges: l.edges.filter((e) => e.source_id !== n.id && e.target_id !== n.id) })); } });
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
    const baru: any[] = [];
    const ensure = (x: any) => {
      if (x.id) return x.id as string;
      const row = { ...taskRow(x, project.workspace_id), id: uid() };
      baru.push(row);
      return row.id;
    };
    const source_id = ensure(a), target_id = ensure(i);
    const edge = { ...base, id: uid(), workspace_id: project.workspace_id, source_id, target_id, edge_type: type };
    run(async () => {
      for (const row of baru) {
        const r = await sb.from('project_map_nodes').upsert(row, { onConflict: 'project_id,task_id' });
        if (r.error) return r;
      }
      return type === 'parent' ? sb.from('project_map_nodes').update({ parent_id: target_id }).eq('id', source_id) : sb.from('project_map_edges').insert(edge);
    }, (l) => ({
      nodes: [...l.nodes, ...baru].map((n) => (type === 'parent' && n.id === source_id ? { ...n, parent_id: target_id } : n)),
      edges: type === 'parent' ? l.edges : [...l.edges, edge],
    }));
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
    const lepas = () => run(() => (l.type === 'tree' ? sb.from('project_map_nodes').update({ parent_id: null }).eq('id', l.b.id) : sb.from('project_map_edges').delete().eq('id', l.id)),
      l.type === 'tree' ? editNode(l.b.id, { parent_id: null }) : (s) => ({ ...s, edges: s.edges.filter((e) => e.id !== l.id) }));
    if (l.type === 'tree') return setAsk({ title: 'Lepas garis?', note: `“${l.b.title}” akan keluar dari grup “${l.a.title}”.`, ok: 'Lepas garis', danger: true, fields: [], submit: lepas });
    setAsk({ title: 'Sisipkan di tengah', note: `Urutannya menjadi: ${l.a.title} → kotak baru → ${l.b.title}.`, ok: 'Sisipkan', alt: { label: 'Lepas garis', run: lepas },
      fields: [{ name: 'title', label: 'Nama kotak baru', required: true }, { name: 'kind', label: 'Jenis', type: 'kind' }],
      submit: (v) => insertBetween(l, v.title, v.kind) });
  }
  function insertBetween(l: any, title: string, node_type: string) {
    const ws = project.workspace_id;
    const node = { ...base, id: uid(), workspace_id: ws, node_type, title, x: l.a.x + 270, y: l.b.y };
    const garis = [[l.a.id, node.id], [node.id, l.b.id]].map(([source_id, target_id]) => ({ ...base, id: uid(), workspace_id: ws, source_id, target_id, edge_type: 'related' }));
    // Beri ruang: geser kotak tujuan dan semua lanjutannya ke kanan.
    const after = new Set<string>(l.b.x - l.a.x >= 540 ? [] : [l.b.id]);
    after.forEach((id) => edges.forEach((e: any) => { if (e.source_id === id) after.add(e.target_id); }));
    const shift = l.a.x + 540 - l.b.x;
    const geser = items.filter((i) => after.has(i.id)).map((i) => ({ id: i.id, key: i.key, x: i.x + shift }));
    setPos((p) => ({ ...p, ...Object.fromEntries(geser.map((g) => [g.key, { x: g.x, y: items.find((i) => i.key === g.key)!.y }])) }));
    return run(async () => {
      const made = await sb.from('project_map_nodes').insert(node);
      if (made.error) return made;
      const added = await sb.from('project_map_edges').insert(garis);
      if (added.error) return added;
      const removed = await sb.from('project_map_edges').delete().eq('id', l.id);
      if (removed.error) return removed;
      const moved = await Promise.all(geser.map((g) => sb.from('project_map_nodes').update({ x: g.x }).eq('id', g.id)));
      return { error: moved.find((m) => m.error)?.error ?? null };
    }, (s) => ({ nodes: [...s.nodes, node], edges: [...s.edges.filter((e) => e.id !== l.id), ...garis] }));
  }
  function move(e: React.PointerEvent) {
    const d = drag.current;
    if (!d || (!d.moved && Math.hypot(e.clientX - d.cx, e.clientY - d.cy) < 4)) return;
    d.moved = true;
    const dx = (e.clientX - d.cx) / zoom, dy = (e.clientY - d.cy) / zoom;
    d.last = Object.fromEntries(d.group.map((i: any) => [i.key, { x: Math.round(i.x + dx), y: Math.round(i.y + dy) }]));
    setPos((p) => ({ ...p, ...d.last }));
  }
  function drop() {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    run(async (ws) => {
      const res = await Promise.all(d.group.map((i: any) => (i.id ? sb.from('project_map_nodes').update(d.last[i.key]).eq('id', i.id)
        : sb.from('project_map_nodes').upsert(taskRow({ ...i, ...d.last[i.key] }, ws), { onConflict: 'project_id,task_id' }))));
      return { error: res.find((r) => r.error)?.error ?? null };
    });
  }
  // Klik kanan. Tugas: mulai dikerjakan, lalu buka halaman tugas untuk diselesaikan lewat review. Tahapan: kosong → dikerjakan → selesai.
  async function mark(i: any) {
    if (i.node_type === 'task') {
      if (['in_progress', 'in_review', 'revision', 'completed'].includes(i.task.status)) return router.push(`/tasks/${i.task_id}`);
      setOpt((o) => ({ ...o, [i.key]: 'doing' }));
      setSave('Menyimpan…');
      await setStatus(i.task_id, 'in_progress');
      setSave('Tersimpan');
      return router.refresh();
    }
    if (!canEdit || i.node_type !== 'step') return;
    const progress = !state(i) ? 'doing' : state(i) === 'doing' ? 'done' : null;
    setOpt((o) => ({ ...o, [i.key]: progress }));
    run(() => sb.from('project_map_nodes').update({ progress }).eq('id', i.id), editNode(i.id, { progress }));
  }
  // Shift + tarik di area kosong: kotak pilihan.
  function lasso(e: React.PointerEvent) {
    const point = (ev: { clientX: number; clientY: number }) => { const r = svg.current!.getBoundingClientRect(); return { x: (ev.clientX - r.left) / zoom, y: (ev.clientY - r.top) / zoom }; };
    const start = point(e);
    const moving = (ev: PointerEvent) => {
      const q2 = point(ev), r = { x1: Math.min(start.x, q2.x), y1: Math.min(start.y, q2.y), x2: Math.max(start.x, q2.x), y2: Math.max(start.y, q2.y) };
      setBox(r);
      setMulti(shown.filter((i) => i.x < r.x2 && i.x + 220 > r.x1 && i.y < r.y2 && i.y + 84 > r.y1).map((i) => i.key));
    };
    const end = () => { window.removeEventListener('pointermove', moving); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); setBox(null); };
    window.addEventListener('pointermove', moving); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
  }
  async function convert(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    const v = (k: string) => String(f.get(k) ?? '') || null;
    const ok = await run(() => sb.rpc('convert_idea_to_task', { p_node: cur.id, p_title: v('title') ?? '', p_description: v('description'), p_priority: v('priority'),
      p_due: v('due') ? new Date(`${v('due')}T23:59:00`).toISOString() : null, p_assignee: v('assignee'), p_milestone: v('milestone') }));
    if (ok) dialog.current?.close();
  }
  const zb = 'flex h-8 w-8 items-center justify-center rounded-full text-lg leading-none text-ink hover:bg-sunken disabled:opacity-40';
  const step = (d: number) => Math.min(1.6, Math.max(0.4, Math.round((zoom + d) * 10) / 10));
  // Paskan: semua kotak terlihat sekaligus.
  function fit() {
    const el = board.current;
    if (!el || !shown.length) return setZoom(1);
    const x = Math.min(...shown.map((i) => i.x)), y = Math.min(...shown.map((i) => i.y));
    const w = Math.max(...shown.map((i) => i.x + 220)) - x + 80, h = Math.max(...shown.map((i) => i.y + 100)) - y + 140;
    const next = Math.max(0.4, Math.min(1, el.clientWidth / w, el.clientHeight / h));
    setZoom(next);
    requestAnimationFrame(() => el.scrollTo((x - 40) * next, (y - 40) * next));
  }
  // Rapikan: susun kolom mengikuti arah garis, kiri ke kanan.
  function tidy() {
    const next = (i: any) => items.filter((c) => (i.id && c.parent_id === i.id) || edges.some((e: any) => e.source_id === i.id && e.target_id === c.id));
    const hasIn = new Set(items.filter((i) => i.parent_id || edges.some((e: any) => e.target_id === i.id)).map((i) => i.key));
    const place: Record<string, { x: number; y: number }> = {};
    let row = 0;
    const walk = (i: any, col: number) => {
      if (place[i.key]) return;
      place[i.key] = { x: 40 + col * 280, y: 40 + row * 124 };
      const kids = next(i).filter((c) => !place[c.key]);
      if (!kids.length) row++;
      else kids.forEach((c) => walk(c, col + 1));
    };
    [...items.filter((i) => !hasIn.has(i.key)), ...items].forEach((i) => walk(i, 0));
    setLama(Object.fromEntries(items.map((i) => [i.key, { x: i.x, y: i.y }])));
    susun(place);
  }
  function susun(place: Record<string, { x: number; y: number }>) {
    setPos(place);
    run(async (ws) => {
      const res = await Promise.all(items.filter((i) => place[i.key]).map((i) => (i.id ? sb.from('project_map_nodes').update(place[i.key]).eq('id', i.id)
        : sb.from('project_map_nodes').upsert(taskRow({ ...i, ...place[i.key] }, ws), { onConflict: 'project_id,task_id' }))));
      return { error: res.find((r) => r.error)?.error ?? null };
    });
  }
  // Ide → tugas untuk saya sendiri, sekali klik (tanpa tenggat, prioritas sedang).
  const ideBaru = (list: any[]) => list.filter((i) => i?.node_type === 'idea' && !i.converted_task_id);
  function jadikanSaya(list: any[]) {
    run(async () => {
      for (const i of ideBaru(list)) {
        const { error } = await sb.rpc('convert_idea_to_task', { p_node: i.id, p_title: i.title.slice(0, 200), p_description: i.description ?? null, p_priority: 'medium', p_due: null, p_assignee: me, p_milestone: null });
        if (error) return { error };
      }
      setMulti([]);
      return { error: null };
    });
  }
  const initials = (i: any) => who(i)?.split(', ')[0]?.slice(0, 2).toUpperCase();
  // Status tugas menang; selain itu pakai penanda manual.
  const state = (i: any): 'doing' | 'done' | null => (i.key in opt ? opt[i.key] : i.task?.status === 'completed' ? 'done' : i.task?.status === 'in_progress' ? 'doing' : i.progress ?? null);
  const badges = (i: any) => (
    <span className="flex flex-wrap gap-1 text-xs">
      {i.node_type === 'idea' && <span className="badge bg-primary-soft text-ink">{i.converted_task_id ? 'Sudah jadi tugas' : 'Ide'}</span>}
      {state(i) === 'done' && <span className="badge bg-ok text-white">✓ Selesai</span>}
      {state(i) === 'doing' && <span className="badge bg-warn text-white">● Dikerjakan</span>}
      {i.task && !state(i) && <span className="badge bg-sunken text-muted">{STATUS[i.task.status] ?? i.task.status}</span>}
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
    <section ref={frame} className={full ? 'fixed inset-0 z-50 overflow-auto bg-surface' : 'card !p-0'}>
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
        <div className="flex rounded-full bg-sunken p-1">{(['map', 'outline'] as const).map((v) => <button key={v} aria-pressed={view === v} onClick={() => setView(v)} className={`h-8 rounded-full px-4 text-sm ${view === v ? 'bg-surface font-semibold text-ink shadow-sm' : 'text-muted'}`}>{v === 'map' ? 'Peta' : 'Daftar'}</button>)}</div>
        <input className="input !w-48 !rounded-full" aria-label="Cari" placeholder="Cari" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className={`h-9 rounded-full border px-4 text-sm ${attn ? 'border-warn bg-warn-soft text-warn' : 'border-line text-muted'}`} aria-pressed={attn} onClick={() => setAttn(!attn)}>Perlu dicek ({items.filter((i) => blocked(i) || late(i)).length})</button>
        <span role="status" className="text-xs text-muted">{from ? 'Klik kotak tujuan' : multi.length > 1 ? `${multi.length} kotak dipilih` : save}</span>
        <div className="ml-auto flex items-center gap-2">
          {canEdit && ideBaru(items.filter((i) => multi.includes(i.key))).length > 0 && <button className="btn btn-sm btn-primary" disabled={save === 'Menyimpan…'} onClick={() => jadikanSaya(items.filter((i) => multi.includes(i.key)))}>Jadikan to-do saya ({ideBaru(items.filter((i) => multi.includes(i.key))).length})</button>}
          {canEdit && view === 'map' && <button className="btn btn-sm" onClick={tidy}>Rapikan</button>}
          {lama && view === 'map' && <button className="btn btn-sm" onClick={() => { susun(lama); setLama(null); }}>Batalkan rapikan</button>}
          <details className="relative">
            <summary aria-label="Petunjuk" className="btn btn-sm cursor-pointer list-none">?</summary>
            <dl className="absolute right-0 z-20 mt-2 w-72 space-y-2 rounded-2xl border border-line bg-surface p-4 text-sm shadow-lg">
              {[['Pindah tampilan', 'Tahan klik kiri di area kosong, lalu geser'], ['Zoom', 'Tahan klik kanan + scroll, atau tombol − +'], ['Sambungkan', 'Tarik titik hijau ke kotak lain'], ['Sisipkan / lepas', 'Klik garisnya'], ['Ubah status', 'Klik kanan kotak, atau tombol di panel kanan'], ['Pilih banyak', 'Shift + klik, atau Shift + tarik']].map(([k, v]) => <div key={k}><dt className="font-semibold text-ink">{k}</dt><dd className="text-muted">{v}</dd></div>)}
            </dl>
          </details>
          <button className="btn btn-sm" aria-pressed={full} onClick={toggleFull}>{full ? 'Keluar layar penuh' : 'Layar penuh'}</button>
          {canEdit && <details className="relative">
            <summary className="btn btn-sm btn-primary cursor-pointer list-none">+ Tambah</summary>
            <div className="absolute right-0 z-20 mt-2 w-56 rounded-2xl border border-line bg-surface p-2 shadow-lg">
              {([['Ide', 'Usulan, belum jadi tugas', () => add('idea')], ['Tahapan', 'Urutan kerja', addSteps], ['Grup', 'Kumpulan sejenis', () => add('group')], ['Target', 'Tahap yang dikejar', addMilestone]] as const).map(([label, hint, go]) => (
                <button key={label} className="block w-full rounded-xl px-3 py-2 text-left hover:bg-sunken" onClick={(e) => { e.currentTarget.closest('details')!.removeAttribute('open'); go(); }}>
                  <span className="block text-sm font-medium text-ink">{label}</span><span className="block text-xs text-muted">{hint}</span></button>))}
            </div>
          </details>}
        </div>
      </div>
      <div className="flex flex-col lg:flex-row">
        <div className="min-w-0 flex-1">
          {!items.length && <p className="p-8 text-center text-sm text-muted">Belum ada isi. Tambahkan ide, atau buat tugas di project ini.</p>}
          {view === 'outline' ? <ul>{tree(null, 0)}</ul> : (
            <div className="relative">
            <div ref={board} onPointerDownCapture={(e) => { if (e.button === 2) zoomed.current = false; }} onContextMenu={(e) => e.preventDefault()} className={`relative cursor-grab select-none overflow-auto bg-canvas active:cursor-grabbing ${full ? 'h-[calc(100dvh-64px)]' : 'h-[70vh]'}`}
              onPointerDown={(e) => {
                if (e.pointerType !== 'mouse' || e.button !== 0 || (e.target as Element).closest('button,g')) return;
                if (e.shiftKey) return lasso(e);
                setMulti([]);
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
                {box && <div aria-hidden className="pointer-events-none absolute z-10 border border-dashed border-primary-deep bg-primary-soft/40" style={{ left: box.x1, top: box.y1, width: box.x2 - box.x1, height: box.y2 - box.y1 }} />}
                {shown.map((i) => (
                  <button key={i.key} data-key={i.key} style={{ left: i.x, top: i.y, width: 220, minHeight: 84 }} onPointerMove={move} onPointerUp={(e) => { if (e.button === 2) { if (!zoomed.current) mark(i); } else drop(); }}
                    onClick={(e) => { if (e.shiftKey) setMulti((m) => (m.includes(i.key) ? m.filter((k) => k !== i.key) : [...m, i.key])); else pick(i); }}
                    onPointerDown={(e) => { if (canEdit && !from && !e.shiftKey && e.button === 0) { const together = multi.includes(i.key); if (!together) setMulti([]); drag.current = { group: together ? items.filter((x) => multi.includes(x.key)) : [i], cx: e.clientX, cy: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); } }}
                    className={`absolute flex touch-none flex-col justify-between gap-2 border p-3 text-left shadow-sm transition-shadow hover:shadow-md ${state(i) === 'done' ? '!border-2 !border-solid !border-ok bg-ok-soft' : state(i) === 'doing' ? '!border-2 !border-solid !border-warn bg-warn-soft' : 'bg-surface'} ${i.node_type === 'group' ? 'rounded-full px-5' : 'rounded-xl'} ${i.node_type === 'idea' ? 'border-dashed border-primary' : 'border-line-strong'} ${sel === i.key || multi.includes(i.key) ? 'ring-2 ring-primary-deep' : ''}`}>
                    <span className="line-clamp-2 text-sm font-semibold leading-snug text-ink">{i.title}</span>
                    <span className="flex items-end justify-between gap-2">{badges(i)}{initials(i) && <span title={who(i)} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[11px] font-semibold text-ink">{initials(i)}</span>}</span>
                    {canEdit && <span aria-hidden title="Tarik ke kotak lain untuk menghubungkan" onPointerDown={(e) => pull(e, i)} onClick={(e) => e.stopPropagation()}
                      className="absolute -right-3 top-7 !mt-0 h-6 w-6 cursor-crosshair touch-none rounded-full border-4 border-surface bg-primary-deep" />}
                  </button>
                ))}
              </div>
            </div>
            <div role="group" aria-label="Zoom" className="absolute bottom-4 left-4 flex h-11 items-center rounded-full border border-line bg-surface px-1.5 shadow-md">
              <button type="button" className={zb} aria-label="Perkecil" disabled={zoom <= 0.4} onClick={() => setZoom(step(-0.1))}>−</button>
              <button type="button" className="h-8 w-16 rounded-full text-sm tabular-nums text-ink hover:bg-sunken" title="Kembali ke 100%" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
              <button type="button" className={zb} aria-label="Perbesar" disabled={zoom >= 1.6} onClick={() => setZoom(step(0.1))}>+</button>
              <span aria-hidden className="mx-1.5 h-5 w-px bg-line" />
              <button type="button" className="h-8 rounded-full px-3 text-sm text-ink hover:bg-sunken" onClick={fit}>Paskan</button>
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
        {cur && <aside className="space-y-3 border-t border-line p-4 lg:w-80 lg:border-l lg:border-t-0 lg:p-6">
          <div className="flex justify-between gap-2"><h2 className="font-display text-2xl text-ink">{cur.title}</h2><button aria-label="Tutup" onClick={() => setSel(null)}>✕</button></div>
          {badges(cur)}
          {cur.node_type === 'task' && !['in_review', 'completed'].includes(cur.task.status) && <button className="btn btn-primary w-full" onClick={() => mark(cur)}>{['in_progress', 'revision'].includes(cur.task.status) ? 'Kirim hasil ke review' : 'Mulai kerjakan'}</button>}
          {cur.node_type === 'step' && canEdit && <button className="btn btn-primary w-full" onClick={() => mark(cur)}>{!state(cur) ? 'Tandai dikerjakan' : state(cur) === 'doing' ? 'Tandai selesai' : 'Kosongkan tanda'}</button>}
          {cur.description && <p className="text-sm text-muted">{cur.description}</p>}
          {cur.task && <><dl className="divide-y divide-line text-sm">{[['PIC', who(cur) || '—'], ['Tenggat', tgl(cur.task.due_at)], ['Target', msOf(cur.task_id)?.name ?? '—']].map(([k, v]) => <div key={k} className="flex justify-between gap-3 py-3"><dt className="text-muted">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}</dl>
            <Link className="btn btn-primary w-full" href={`/tasks/${cur.task_id}`}>Buka detail tugas</Link>
            {canEdit && <label className="label">Target<select className="input" value={msOf(cur.task_id)?.id ?? ''} onChange={(e) => run((ws) => e.target.value
              ? sb.from('milestone_tasks').upsert({ task_id: cur.task_id, milestone_id: e.target.value, workspace_id: ws })
              : sb.from('milestone_tasks').delete().eq('task_id', cur.task_id))}><option value="">Tanpa target</option>{milestones.map((m: any) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>}</>}
          {cur.converted_task_id && <Link className="btn w-full" href={`/tasks/${cur.converted_task_id}`}>Buka tugasnya</Link>}
          {canEdit && <div className="flex flex-wrap gap-2">
            {ideBaru([cur]).length > 0 && <button className="btn btn-primary w-full" disabled={save === 'Menyimpan…'} onClick={() => jadikanSaya([cur])}>Jadikan to-do saya</button>}
            {cur.node_type === 'idea' && !cur.converted_task_id && <button className="btn btn-primary w-full" onClick={() => dialog.current?.showModal()}>Atur dulu (PIC, tenggat)…</button>}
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
