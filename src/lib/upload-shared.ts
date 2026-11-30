// Angka yang dipakai bersama oleh browser dan server untuk upload bertahap.
// Google mewajibkan ukuran potongan = kelipatan 256 KiB (kecuali potongan terakhir).
// 4 MiB = 16 x 256 KiB, dan masih di bawah batas 4,5 MB milik banyak hosting.
export const CHUNK_SIZE = 4 * 1024 * 1024;
// Server menolak potongan yang lebih besar dari ini (mencegah penyalahgunaan memori).
export const MAX_CHUNK = 8 * 1024 * 1024;