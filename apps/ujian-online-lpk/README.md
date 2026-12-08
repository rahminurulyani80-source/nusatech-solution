# Ujian Online LPK

Aplikasi ujian online mandiri untuk Lembaga Pelatihan Kerja (LPK).

## Status
Fondasi proyek dan rancangan teknis awal. Belum dinyatakan siap produksi; pengujian menyeluruh dilakukan setelah implementasi fitur selesai.

## Stack
- Node.js 22+
- Express
- SQLite melalui better-sqlite3
- HTML, CSS, JavaScript

## Modul sasaran
1. Autentikasi dan role Admin, Pengajar, Siswa
2. Data program, kelas, dan peserta
3. Bank soal: pilihan ganda, benar/salah, esai
4. Paket ujian, jadwal, durasi, batas percobaan
5. Acak urutan soal dan opsi
6. Sesi ujian dan autosave jawaban
7. Penilaian otomatis dan penilaian esai manual
8. Hasil, riwayat, rekap, ekspor laporan
9. Pengaturan lembaga (identitas resmi tetap kosong sampai disahkan)
10. Audit log, backup, dan restore

## Pengembangan lokal
1. Install Node.js 22 atau lebih baru.
2. Salin `.env.example` menjadi `.env`, lalu isi `SESSION_SECRET` dengan nilai acak minimal 32 karakter.
3. Jalankan `npm install`.
4. Jalankan `npm run dev`.
5. Buka `http://localhost:3000`.

Database SQLite dibuat otomatis pada direktori `data/` saat server dijalankan.

## Prinsip keamanan
- Password disimpan sebagai hash bcrypt.
- Session cookie HttpOnly, SameSite=Lax; Secure aktif di production.
- Rate limit endpoint login.
- Validasi input di server.
- Siswa hanya dapat mengakses ujian dan hasil miliknya.
- Jawaban benar tidak dikirim ke browser sebelum ujian dinilai/diizinkan.
- Semua operasi sensitif harus diperiksa otorisasi di server.

## Identitas lembaga
Nama lembaga, logo, tanda tangan pejabat, alamat publik dan identitas legal tidak diisi dengan data rekaan. Kolom pengaturan dibiarkan kosong sampai ada persetujuan resmi.

## Pengujian
Tahap pengujian final belum dijalankan. Sebelum rilis wajib ada unit/integration/E2E, uji otorisasi, uji autosave dan timer, serta simulasi backup-restore.
