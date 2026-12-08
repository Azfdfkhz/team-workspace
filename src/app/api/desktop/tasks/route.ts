import { z } from 'zod';
import { summarize, TASK_SELECT } from '@/lib/desktop/tasks';
import { syncTaskToSheet, warningOf, sheetWarning } from '@/lib/documents/task-sync';
import { cleanExtra, joinTabRef } from '@/lib/documents/task-sheet';
import { dbMessage } from '@/lib/documents/server';
import { ApiError, ACTIVE, ctx, json, must, parseBody, parseQuery, requireMgr, route } from '@/lib/desktop/http';
export const dynamic = 'force-dynamic';

const STATUSES = ['not_started', 'todo', 'in_progress', 'in_review', 'revision', 'completed', 'cancelled'];

export const GET = route(async (req) => {
  const c = await ctx(req);
  const q = parseQuery(req, z.object({
    scope: z.enum(['mine', 'all']).default('mine'), status: z.string().optional(), q: z.string().max(100).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(30), offset: z.coerce.number().int().min(0).max(10000).default(0),
  }));
  const statuses = q.status ? q.status.split(',').filter((s) => STATUSES.includes(s)) : ACTIVE;
  let query = c.sb.from('tasks').select(TASK_SELECT).is('archived_at', null).in('status', statuses.length ? statuses : ACTIVE);
  if (q.scope === 'mine') {
    const ids = must(await c.sb.from('task_assignees').select('task_id').eq('user_id', c.user.id).limit(1000)) as any[];
    if (!ids.length) return json({ items: [], has_more: false });
    query = query.in('id', ids.map((r) => r.task_id));
  }
  if (q.q) query = query.ilike('title', `%${q.q.replace(/[%_,()]/g, ' ')}%`);
  // Deadline first (nulls last), then newest; fetch one extra row to know if there is more.
  const rows = must(await query.order('due_at', { ascending: true, nullsFirst: false }).order('created_at', { ascending: false }).range(q.offset, q.offset + q.limit)) as any[];
  return json({ items: rows.slice(0, q.limit).map(summarize), has_more: rows.length > q.limit });
});

export const POST = route(async (req) => {
  const c = await ctx(req); requireMgr(c);
  const b = await parseBody(req, z.object({
    title: z.string().trim().min(1, 'Judul wajib diisi').max(200), description: z.string().max(10000).nullish(),
    priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
    due_at: z.string().datetime({ offset: true }).nullish(), project_id: z.string().uuid().nullish(),
    assignee_ids: z.array(z.string().uuid()).max(50).default([]), checklist: z.array(z.string().trim().min(1).max(300)).max(50).default([]),
    // Opsional: simpan juga ke Spreadsheet (sama dengan kartu "Simpan ke Spreadsheet" di web).
    sheet: z.object({ doc_id: z.string().uuid(), tab: z.string().trim().min(1).max(100), table: z.string().trim().max(100).nullish(), extra: z.record(z.string().max(5000)).nullish() }).nullish(),
  }));
  // Anti-duplicate (double click / retry): same creator + same title within the last 15s returns the existing task.
  const since = new Date(Date.now() - 15_000).toISOString();
  const dup = await c.sb.from('tasks').select('id').eq('created_by', c.user.id).eq('title', b.title).gte('created_at', since).limit(1);
  if (dup.data?.[0]) return json({ id: dup.data[0].id });
  const id = must(await c.sb.rpc('create_task', {
    p_title: b.title, p_description: b.description ?? null, p_priority: b.priority, p_due: b.due_at ?? null,
    p_project: b.project_id ?? null, p_assignees: b.assignee_ids, p_checklist: b.checklist }));
  if (!id) throw new ApiError(500, 'server', 'Task gagal dibuat.');
  // Tugas sudah tersimpan; kegagalan Google hanya jadi peringatan (sama dengan web).
  let sheet_warning: string | null = null;
  if (b.sheet) {
    const tab = joinTabRef(b.sheet.tab, b.sheet.table?.trim() || null);
    if (tab.length > 100) sheet_warning = sheetWarning('Nama tab + nama tabel terlalu panjang (maksimal 100 huruf).');
    else {
      const l = await c.sb.rpc('link_task_sheet', { p_task: id, p_document: b.sheet.doc_id, p_tab: tab });
      if (!l.error) await c.sb.rpc('set_task_sheet_extra', { p_task: id, p_extra: cleanExtra(b.sheet.extra) });   // isian khusus tabel (Script); diabaikan bila migrasi 0014 belum ada
      const w = l.error ? dbMessage(l.error.message) : warningOf(await syncTaskToSheet(c.sb, id as string));
      sheet_warning = w ? sheetWarning(w) : null;
    }
  }
  return json({ id, sheet_warning }, 201);
});
