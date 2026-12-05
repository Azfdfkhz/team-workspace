// Daftar pilihan notifikasi di Pengaturan. Kunci harus sama dengan yang dikenal fungsi set_notification_pref (migration 0010).
export type KunciNotif = 'tugas_baru' | 'deadline_dekat' | 'revisi_keputusan' | 'submission_baru' | 'tugas_terlambat' | 'gdd_diperbarui' | 'asset_diubah';

export type ItemNotif = { kunci: KunciNotif; judul: string; ket: string; bawaan: boolean; segera?: boolean };
export type GrupNotif = { judul: string; hanyaMgr?: boolean; item: ItemNotif[] };

// segera = pengirimnya belum ada di aplikasi (pilihan tetap tersimpan, notifikasinya menyusul).
export const GRUP_NOTIF: GrupNotif[] = [
  { judul: 'Tugas', item: [
    { kunci: 'tugas_baru', judul: 'Tugas baru untukku', ket: 'Saat seseorang memberimu tugas', bawaan: true },
    { kunci: 'deadline_dekat', judul: 'Mendekati deadline', ket: 'Pengingat 1 hari sebelum jatuh tempo', bawaan: true, segera: true },
    { kunci: 'revisi_keputusan', judul: 'Revisi diminta atau disetujui', ket: 'Keputusan review atas hasil kerjamu', bawaan: true },
  ] },
  { judul: 'Review', hanyaMgr: true, item: [
    { kunci: 'submission_baru', judul: 'Submission baru', ket: 'Saat anggota mengirim hasil untuk direview', bawaan: true },
    { kunci: 'tugas_terlambat', judul: 'Tugas terlambat', ket: 'Ringkasan tugas yang melewati deadline', bawaan: false, segera: true },
  ] },
  { judul: 'Dokumen', item: [
    { kunci: 'gdd_diperbarui', judul: 'GDD diperbarui', ket: 'Saat Google Docs GDD berubah', bawaan: true, segera: true },
    { kunci: 'asset_diubah', judul: 'Asset diubah', ket: 'Saat status asset di spreadsheet berubah', bawaan: false, segera: true },
  ] },
];

export const SEMUA_KUNCI = new Set(GRUP_NOTIF.flatMap((g) => g.item.map((i) => i.kunci)));

/** Gabungkan pilihan tersimpan dengan nilai bawaan. */
export function nilaiNotif(prefs: Record<string, unknown> | null | undefined): Record<KunciNotif, boolean> {
  const out = {} as Record<KunciNotif, boolean>;
  for (const g of GRUP_NOTIF) for (const i of g.item) out[i.kunci] = typeof prefs?.[i.kunci] === 'boolean' ? (prefs![i.kunci] as boolean) : i.bawaan;
  return out;
}
