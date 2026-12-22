import { STATUS } from '@/components/ui';
/** Mengubah baris activity_logs menjadi kalimat yang mudah dibaca. Data tetap dari database; ini hanya pelabelan. */
export function describeActivity(l: { event_type: string; metadata?: any }, taskTitle?: string | null): string {
  const t = taskTitle ? `“${taskTitle}”` : 'sebuah tugas';
  switch (l.event_type) {
    case 'task.created': return `membuat tugas ${t}`;
    case 'task.updated': return `memperbarui ${t}`;
    case 'task.assigned': return `mengubah penugasan ${t}`;
    case 'task.status_changed': return `mengubah status ${t} menjadi ${STATUS[l.metadata?.to]?.label ?? l.metadata?.to ?? '—'}`;
    case 'task.archived': return `mengarsipkan ${t}`;
    case 'task.restored': return `mengembalikan ${t} dari arsip`;
    case 'task.deleted': return `menghapus tugas “${l.metadata?.title ?? 'tanpa judul'}”`;
    case 'project.created': return `membuat project “${l.metadata?.name ?? 'tanpa nama'}”`;
    case 'project.deleted': return `menghapus project “${l.metadata?.name ?? 'tanpa nama'}”${l.metadata?.tasks ? (l.metadata?.tasks_deleted ? ` beserta ${l.metadata.tasks} tugasnya` : ` (${l.metadata.tasks} tugas dipertahankan tanpa project)`) : ''}`;
    case 'submission.created': return `mengirim hasil untuk ${t}`;
    case 'review.approved': return `menyetujui ${t}`;
    case 'review.revision_requested': return `meminta revisi ${t}`;
    case 'comment.added': return `mengomentari ${t}`;
    case 'document.added': return `menambahkan dokumen “${l.metadata?.title ?? 'tanpa judul'}”`;
    case 'document.removed': return `menghapus dokumen “${l.metadata?.title ?? 'tanpa judul'}” dari daftar`;
    case 'document.sheet_updated': return `memperbarui ${l.metadata?.cells ?? 0} sel di “${l.metadata?.title ?? 'sheet'}”`;
    case 'workspace.ownership_transferred': return 'memindahkan kepemilikan workspace';
    default: return l.event_type;
  }
}
export function ago(iso: string, now = Date.now()): string {
  const s = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'baru saja';
  if (s < 3600) return `${Math.floor(s / 60)} mnt lalu`;
  if (s < 86400) return `${Math.floor(s / 3600)} jam lalu`;
  if (s < 172800) return 'Kemarin';
  return `${Math.floor(s / 86400)} hari lalu`;
}
export const initials = (n?: string | null) => (n ?? '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';
// Sage, biru, ochre, ungu, teal, terakota — selaras dengan token tema (Phase 05); tetap hex supaya bisa diberi alpha (`${warna}33`).
const COLORS = ['#566C49', '#3A6A8C', '#8A5F0F', '#6E5E8A', '#2F7F86', '#A5603D'];
/** Warna tetap per id (project/orang) agar konsisten di sidebar, daftar, dan kalender. */
export function colorFor(id?: string | null): string {
  let h = 0; for (const ch of id ?? '') h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return COLORS[h % COLORS.length];
}

/** Judul singkat satu baris untuk kartu "Aktivitas" di Detail tugas (pelakunya ditampilkan terpisah). */
export function shortActivity(l: { event_type: string; metadata?: any }): string {
  const m = l.metadata ?? {};
  switch (l.event_type) {
    case 'task.created': return 'Tugas dibuat';
    case 'task.status_changed':
      if (m.to === 'in_progress') return m.from === 'completed' ? 'Tugas dibuka kembali' : m.from === 'revision' ? 'Revisi dikerjakan' : 'Tugas dimulai';
      if (m.to === 'todo') return 'Dikembalikan ke To do';
      if (m.to === 'cancelled') return 'Tugas dibatalkan';
      return `Status menjadi ${STATUS[m.to]?.label ?? m.to ?? '—'}`;
    case 'submission.created': return m.submission_number ? `Submission #${m.submission_number} dikirim` : 'Submission dikirim';
    case 'review.approved': return 'Submission disetujui';
    case 'review.revision_requested': return 'Revisi diminta';
    case 'comment.added': return 'Komentar ditambahkan';
    case 'task.updated': return 'Detail tugas diperbarui';
    case 'task.assigned': return 'PIC diubah';
    case 'task.archived': return 'Tugas diarsipkan';
    case 'task.restored': return 'Dikembalikan dari arsip';
    default: return l.event_type;
  }
}
