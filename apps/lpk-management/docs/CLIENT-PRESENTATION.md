# LPK Management — Materi Presentasi untuk Calon Klien

> Materi demonstrasi produk. Status aplikasi: **dalam tahap pengembangan dan penerimaan; belum dinyatakan siap produksi**. Gunakan hanya data sintetis pada demonstrasi.

## Slide 1 — LPK Management System
**Satu alur digital untuk mengelola pelatihan, peserta, ujian, asesmen, keuangan, dan sertifikat.**

Tujuan: membantu lembaga pelatihan mengelola proses dari pendaftaran sampai alumni dalam satu aplikasi.

## Slide 2 — Tantangan operasional LPK
- Data pendaftar, peserta, kelas, dan dokumen tersebar.
- Rekap kehadiran dan hasil ujian memerlukan pekerjaan manual.
- Penilaian teori dan praktik sulit ditelusuri bila bukti terpisah.
- Tagihan, pembayaran bertahap, dan diskon perlu jejak audit.
- Validasi sertifikat dan tindak lanjut alumni perlu proses yang konsisten.

## Slide 3 — Alur layanan end-to-end
1. Calon peserta mendaftar melalui portal publik dan menyetujui pemberitahuan privasi.
2. Kontak diverifikasi dengan OTP setelah provider email/SMS/WhatsApp dikonfigurasi.
3. Admin menyeleksi berkas dan menetapkan penerimaan.
4. Peserta ditempatkan pada program dan kelas; instruktur mengelola sesi dan kehadiran.
5. Materi dan tugas dibagikan; peserta mengumpulkan pekerjaan.
6. Peserta mengikuti ujian teori dan asesmen kompetensi praktik.
7. Admin memproses kelulusan, pembayaran, dan sertifikat sesuai kebijakan lembaga.
8. Laporan operasional dan alumni digunakan untuk evaluasi.

## Slide 4 — Modul akademik dan administrasi
- Program pelatihan, angkatan/kelas, peserta, instruktur, dan jadwal sesi.
- Pendaftaran publik, seleksi, dokumen peserta, dan status penerimaan.
- Kehadiran per sesi dengan pembatasan akses berdasarkan penugasan.
- Materi belajar, tugas, pengumpulan, penilaian, dan umpan balik.
- Laporan operasional dan jejak audit aktivitas.

## Slide 5 — Ujian dan remedial
- Ujian pilihan ganda dan esai.
- Durasi dan batas waktu diverifikasi oleh server.
- Penilaian otomatis untuk pilihan ganda.
- Penilaian esai manual oleh petugas berwenang.
- Batas jumlah percobaan dan jeda remedial dapat diatur.
- Bank soal yang telah dipublikasikan dikunci dari perubahan langsung.

## Slide 6 — Asesmen kompetensi praktik
- Unit kompetensi dan rubrik berbobot.
- Penugasan asesor berdasarkan kelas.
- Jadwal asesmen per peserta.
- Unggah bukti praktik PDF, PNG, atau JPEG maksimal 512 KiB per file.
- Penyimpanan bukti bersifat privat; berkas harus lolos pemindaian antivirus. Jika scanner tidak tersedia/gagal, unggahan ditolak.
- Peserta hanya mengakses bukti asesmennya sendiri; asesor hanya bukti pada asesmen yang ditugaskan; unduhan tercatat pada audit log.
- Rubrik berbobot dinilai per kriteria; hasil kompeten/belum kompeten dan umpan balik asesor.
- Setelah asesmen dinilai, hasil terkunci dari penilaian ulang biasa dan bukti baru tidak dapat ditambahkan.

## Slide 7 — Keuangan dan sertifikat
- Tagihan peserta, pembayaran penuh/bertahap, dan saldo berjalan.
- Diskon/beasiswa dengan alasan wajib.
- Refund parsial/penuh dengan batas nominal, tanggal dan alasan wajib serta jejak audit.
- Pembatalan tagihan hanya setelah saldo pembayaran bersih nol; tagihan batal dikeluarkan dari piutang aktif.
- Riwayat penerimaan dan refund, kuitansi, serta rekonsiliasi penerimaan bersih berdasarkan tanggal transaksi.
- Penerbitan, pencetakan, verifikasi publik, masa berlaku, dan pencabutan sertifikat.
- Akses petugas keuangan dibatasi pada fungsi keuangan dan referensi peserta minimum.

## Slide 8 — Hak akses dan perlindungan data
- Peran: Super Admin, Admin LPK, Finance Officer, Instruktur, Asesor, dan Peserta.
- Pemeriksaan otorisasi dilakukan di sisi server, bukan hanya menyembunyikan menu.
- Dokumen privat dikarantina sampai pemindaian antivirus menyatakan bersih.
- Kata sandi di-hash; sesi, CSRF, pembatasan percobaan login, dan audit log diterapkan.
- Uji keamanan menyeluruh, kebijakan retensi, dan tinjauan privasi masih menjadi gerbang penerimaan.

## Slide 9 — Laporan dan evaluasi
Contoh area laporan:
- Pendaftar dan status penerimaan.
- Peserta per program/kelas.
- Rekap kehadiran dan penyelesaian pelatihan.
- Hasil ujian dan asesmen.
- Tagihan, pembayaran, dan rekonsiliasi.
- Sertifikat dan tindak lanjut alumni.

Ketersediaan dan format laporan harus diverifikasi terhadap kebutuhan lembaga saat sesi penerimaan.

## Slide 10 — Rencana demonstrasi
1. Login dengan akun demo sesuai peran.
2. Buat program, kelas, sesi, dan peserta sintetis.
3. Tunjukkan pengisian kehadiran oleh instruktur yang ditugaskan.
4. Buat ujian contoh, publikasikan, kerjakan, lalu tinjau nilai MCQ dan antrean esai.
5. Tunjukkan rubrik, penugasan asesor, dan bukti praktik sintetis (maksimal 512 KiB) termasuk penolakan saat pemindaian antivirus tidak tersedia; jangan unggah dokumen peserta nyata.
6. Catat tagihan dan pembayaran contoh dengan akun keuangan.
7. Tunjukkan sertifikat demo dan status verifikasi tanpa identitas resmi lembaga.
8. Tunjukkan laporan dan audit log yang sesuai hak akses.

## Slide 11 — Persiapan sebelum operasional
- Uji end-to-end melalui browser pada seluruh alur utama.
- Lengkapi matriks otorisasi dan pengujian IDOR lintas peran/objek.
- Konfigurasikan dan uji pengiriman OTP nyata.
- Pasang ClamAV pada host target dan verifikasi EICAR.
- Selesaikan instalasi bersih, backup, dan simulasi restore.
- Siapkan HTTPS/reverse proxy, secret management, monitoring, dan runbook.
- Selesaikan kebijakan privasi, retensi, dan persetujuan institusi.

## Slide 12 — Identitas institusi dan keputusan penerimaan
**Nama institusi, alamat resmi, URL publik HTTPS, logo, tanda tangan pejabat, cap, dan redaksi sertifikat tetap kosong sampai disahkan secara resmi.**

Tahap berikutnya adalah lokakarya kebutuhan, uji penerimaan bersama, penutupan temuan, dan persetujuan tertulis institusi. Aplikasi tidak boleh dipresentasikan sebagai produksi siap pakai sebelum semua gerbang penerimaan terpenuhi.

---
Dokumen ini adalah naskah sumber presentasi. Klaim fitur harus dicocokkan dengan build yang sedang diuji dan tidak menggantikan bukti penerimaan.
