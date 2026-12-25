'use server';
import { revalidatePath } from 'next/cache';
import { getCtx } from '@/lib/auth/session';
import { parseImport } from '@/lib/task-import';

export async function importTasks(key: string, projectId: string, json: string) {
  const { sb } = await getCtx();
  let tasks;
  try { tasks = parseImport(json); } catch (e) { return { error: (e as Error).message }; }
  const r = await sb.rpc('import_tasks', { p_key: key, p_project: projectId || null, p_tasks: tasks });
  if (r.error) return { error: 'Import gagal, tidak ada tugas yang dibuat. Cek izin Anda dan migration 0026.' };
  revalidatePath('/', 'layout');
  return { count: r.data as number };
}
