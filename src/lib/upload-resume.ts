// Menyimpan "tiket sesi" upload yang belum selesai di browser (localStorage), supaya setelah halaman ditutup /
// laptop dimatikan, upload bisa DILANJUTKAN dari bagian yang sudah diterima Google Drive.
// Yang disimpan hanya tiket bersegel (tidak berarti apa-apa bagi orang lain; server memeriksa pemiliknya) dan info
// untuk mencocokkan file. ISI FILE tidak disimpan: file harus dipilih lagi oleh pengguna.
export const RESUME_TTL_MS = 23 * 3600 * 1000;   // tiket server berlaku 24 jam; kita sisakan 1 jam

export type Pending = { token: string; name: string; size: number; modified: number; sent: number; createdAt: number };
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
type FileLike = { name: string; size: number; lastModified: number };

const KEY = (taskId: string) => `tw-upload-resume:${taskId}`;
const defaultStore = (): Store | null => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };

/** Sama = nama, ukuran, dan tanggal-ubah file persis sama (agar tidak menyambung ke file yang berbeda isinya). */
export const sameFile = (p: Pick<Pending, 'name' | 'size' | 'modified'>, f: FileLike) =>
  p.name === f.name && p.size === f.size && p.modified === f.lastModified;

const valid = (p: any): p is Pending =>
  p && typeof p.token === 'string' && typeof p.name === 'string' && Number.isFinite(p.size) && Number.isFinite(p.modified) && Number.isFinite(p.sent) && Number.isFinite(p.createdAt);

function read(taskId: string, store: Store | null, now: number): Pending[] {
  if (!store) return [];
  try {
    const raw = JSON.parse(store.getItem(KEY(taskId)) ?? '[]');
    return Array.isArray(raw) ? raw.filter((p) => valid(p) && now - p.createdAt < RESUME_TTL_MS) : [];
  } catch { return []; }
}
function write(taskId: string, list: Pending[], store: Store | null) {
  if (!store) return;
  try { list.length ? store.setItem(KEY(taskId), JSON.stringify(list)) : store.removeItem(KEY(taskId)); } catch { /* penyimpanan penuh / diblokir: abaikan */ }
}

export function loadPending(taskId: string, store: Store | null = defaultStore(), now = Date.now()): Pending[] {
  return read(taskId, store, now);
}

/** Simpan / perbarui satu entri. Bila tiketnya sama, `createdAt` lama dipertahankan (masa berlaku tiket tidak ikut bertambah). */
export function savePending(taskId: string, p: Pending, store: Store | null = defaultStore(), now = Date.now()) {
  const list = read(taskId, store, now);
  const i = list.findIndex((x) => sameFile(x, { name: p.name, size: p.size, lastModified: p.modified }));
  if (i >= 0) list[i] = { ...p, createdAt: list[i].token === p.token ? list[i].createdAt : p.createdAt }; else list.push(p);
  write(taskId, list, store);
}

export function removePending(taskId: string, f: FileLike, store: Store | null = defaultStore(), now = Date.now()) {
  write(taskId, read(taskId, store, now).filter((p) => !sameFile(p, f)), store);
}
