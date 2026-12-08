import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';
import { dbMessage } from '@/lib/documents/server';
import { EXTRA_FIELDS, cleanExtra, joinTabRef } from '@/lib/documents/task-sheet';
import { syncTaskToSheet, warningOf } from '@/lib/documents/task-sync';

/**
 * Membaca isian kartu "Simpan ke Spreadsheet" (sheet_on / sheet_doc / sheet_tab / sheet_table), menautkan tugas ke sheet
 * lalu menulis barisnya. Dipakai form Buat tugas, panel tambah tugas di Kalender, dan halaman detail tugas.
 * Mengembalikan teks peringatan bila gagal, null bila berhasil atau kartu tidak diaktifkan. Tugasnya sendiri sudah tersimpan.
 */
export async function linkTaskSheetFromForm(sb: SupabaseClient, taskId: string, fd: FormData): Promise<string | null> {
  if (fd.get('sheet_on') !== '1') return null;
  const doc = String(fd.get('sheet_doc') ?? '');
  const tabName = String(fd.get('sheet_tab') ?? '').trim();
  const tab = joinTabRef(tabName, String(fd.get('sheet_table') ?? '').trim() || null);
  if (!z.string().uuid().safeParse(doc).success || !tabName) return 'Spreadsheet atau tab belum dipilih.';
  if (tab.length > 100) return 'Nama tab + nama tabel terlalu panjang (maksimal 100 huruf). Perpendek judul tabel di sheet.';
  const l = await sb.rpc('link_task_sheet', { p_task: taskId, p_document: doc, p_tab: tab });
  if (l.error) return dbMessage(l.error.message);
  // Isian khusus tabel (Script: DoD, Kebutuhan Implementasi, Kategori). Selalu disimpan ulang agar sisa isian tautan lama tidak terbawa.
  const extra = cleanExtra(Object.fromEntries(EXTRA_FIELDS.map((k) => [k, fd.get(`sheet_x_${k}`)])));
  const ex = await sb.rpc('set_task_sheet_extra', { p_task: taskId, p_extra: extra });
  if (ex.error && Object.keys(extra).length) return `Isian tambahan belum bisa disimpan (jalankan migrasi 0014 di Supabase): ${dbMessage(ex.error.message)}`;
  return warningOf(await syncTaskToSheet(sb, taskId));
}
