import { z } from 'zod';

export const TEMPLATE = `# Template Tugas Team Workspace

Instruksi untuk AI:
Ubah brief di bagian bawah menjadi daftar tugas. Jawab HANYA dengan satu blok JSON seperti contoh.
- Maksimal 50 tugas. "id" unik. "priority": low, medium, high, atau urgent.
- "due": format YYYY-MM-DD, atau null bila brief tidak menyebut tanggal. Jangan mengarang.
- "after": id tugas yang harus selesai lebih dulu. Jangan membuat lingkaran.

{"tasks":[
  {"id":"T1","title":"Desain hero section","description":"","priority":"medium","due":null,"checklist":["Sketsa","Versi HP"],"after":[]},
  {"id":"T2","title":"Uji tampilan di HP","description":"","priority":"high","due":null,"checklist":[],"after":["T1"]}
]}

Brief:
(tulis brief di sini)
`;

const task = z.object({
  id: z.string().min(1).max(20),
  title: z.string().trim().min(1).max(200),
  description: z.string().max(5000).default(''),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  due: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((d) => { const t = new Date(`${d}T00:00:00Z`); return !isNaN(+t) && t.toISOString().startsWith(d); }, 'tanggal tidak valid').nullable().default(null),
  checklist: z.array(z.string().trim().min(1).max(300)).max(20).default([]),
  after: z.array(z.string()).max(20).default([]),
});
export type ImportTask = z.infer<typeof task> & { level: number; row: number };

/** Membaca jawaban AI. Menghitung posisi peta: kolom = kedalaman dependency. */
export function parseImport(text: string): ImportTask[] {
  const a = text.indexOf('{'), b = text.lastIndexOf('}');
  let raw: unknown;
  try { raw = JSON.parse(text.slice(a, b + 1)); } catch { throw new Error('JSON tidak bisa dibaca. Salin ulang jawaban AI secara utuh.'); }
  const r = z.object({ tasks: z.array(task).min(1).max(50) }).safeParse(raw);
  if (!r.success) { const e = r.error.issues[0]; throw new Error(`Salah di ${e.path.map((p) => (typeof p === 'number' ? p + 1 : p)).join(' > ')}: ${e.message}`); }
  const byId = new Map(r.data.tasks.map((t) => [t.id, t]));
  if (byId.size !== r.data.tasks.length) throw new Error('Ada "id" tugas yang dobel.');
  const depth = new Map<string, number>(), visiting = new Set<string>(), rows: number[] = [];
  const level = (id: string): number => {
    if (depth.has(id)) return depth.get(id)!;
    if (visiting.has(id)) {
      const path = [...visiting], loop = [...path.slice(path.indexOf(id)), id];
      throw new Error(`Dependency melingkar di ${id}. ${loop.slice(0, -1).map((x, i) => `${x} menunggu ${loop[i + 1]}`).join(', ')}, jadi tidak ada yang bisa dimulai.`);
    }
    const t = byId.get(id);
    if (!t) throw new Error(`"after" menunjuk id yang tidak ada: ${id}.`);
    visiting.add(id);
    const d = t.after.length ? Math.max(...t.after.map(level)) + 1 : 0;
    visiting.delete(id);
    depth.set(id, d);
    return d;
  };
  return r.data.tasks.map((t) => { const l = level(t.id); rows[l] = (rows[l] ?? -1) + 1; return { ...t, level: l, row: rows[l] }; });
}
