## Audit Log: navigasi riwayat aktivitas

Menu Audit Aktivitas hanya tersedia bagi Super Admin dan Admin LPK. Riwayat ditampilkan 50 aktivitas per halaman, diurutkan dari aktivitas terbaru. Gunakan tombol Sebelumnya/Berikutnya untuk berpindah halaman; informasi halaman dan jumlah seluruh aktivitas ditampilkan di bawah tabel. Tombol Muat ulang kembali menampilkan halaman pertama. Akses langsung melalui API tetap dibatasi untuk administrator.

# Panduan Pengguna — LPK Management System

**Status dokumen:** panduan operasional untuk pengujian dan demonstrasi. Aplikasi masih dalam tahap penerimaan; panduan ini bukan pernyataan bahwa aplikasi sudah siap produksi.

## 1. Gambaran umum

LPK Management System membantu mengelola proses pelatihan dari pendaftaran calon peserta sampai kelulusan, asesmen kompetensi, pembayaran, sertifikat, dan pelacakan alumni.

Modul utama:
- Pendaftaran calon peserta dan verifikasi OTP.
- Data peserta, program, kelas/batch, jadwal, instruktur, dan kehadiran.
- Materi belajar, tugas, pengumpulan, dan penilaian.
- Ujian pilihan ganda dan essay, batas waktu, nilai otomatis, serta penilaian essay manual.
- Unit kompetensi, rubrik berbobot, penugasan asesor, asesmen praktik, rincian nilai per kriteria rubrik, dan bukti praktik.
- Tagihan, diskon/beasiswa dengan alasan, pembayaran bertahap, kuitansi, dan rekonsiliasi.
- Sertifikat, masa berlaku, verifikasi publik, dan pencabutan.
- Laporan operasional, alumni, audit, serta pengaturan identitas institusi.

### Ekspor register sertifikat

Pada tab **Sertifikat**, daftar menampilkan tanggal terbit, tanggal kedaluwarsa, dan status verifikasi efektif: valid, kedaluwarsa, atau dicabut. Status kedaluwarsa dihitung otomatis dari tanggal berlaku; sertifikat yang kedaluwarsa tidak otomatis mengubah catatan penerbitan aslinya. Administrator dapat membuka tab **Sertifikat**, memilih tanggal awal dan akhir penerbitan, lalu mengunduh **register sertifikat CSV**. Laporan berisi nomor sertifikat, nomor registrasi, nama peserta, program, tanggal terbit, masa berlaku, status penerbitan, dan status verifikasi pada saat ekspor. Akses dibatasi untuk administrator. File mengandung data pribadi dan wajib disimpan di lokasi dengan akses terbatas; jangan mengirimkannya melalui kanal publik.

### Pengaturan identitas institusi sebelum pengesahan

Selama status identitas masih **Menunggu pengesahan**, nama institusi, alamat, URL publik HTTPS, nama/jabatan penandatangan, logo, dan tanda tangan boleh dibiarkan kosong. URL publik tidak wajib diisi untuk menyimpan pengaturan berstatus menunggu. Jangan mengunggah logo atau tanda tangan sementara yang belum disetujui. Status **Disahkan** hanya dapat dipilih setelah nama, alamat, URL HTTPS resmi, nama dan jabatan pejabat, logo, serta tanda tangan resmi tersedia. URL publik harus HTTPS dan tidak boleh memuat kredensial, query, atau fragmen.

## 2. Peran pengguna

| Peran | Tanggung jawab utama |
|---|---|
| Super Admin | Mengelola seluruh sistem, akun, pengaturan, dan pencabutan sesi pengguna. |
| Admin LPK | Mengelola data operasional, penerimaan, pelatihan, ujian, asesmen, keuangan, dan sertifikat. |
| Instruktur | Mengakses kelas yang ditugaskan, mengelola materi/tugas, mengisi kehadiran sesi, dan menilai tugas. |
| Asesor | Melihat jadwal asesmen yang ditugaskan, rubrik, bukti praktik, dan mengisi hasil asesmen. |
| Petugas Keuangan | Mengelola tagihan, pembayaran, kuitansi, dan laporan keuangan tanpa akses administrasi pelatihan atau data pribadi peserta secara luas. |
| Peserta | Melihat kelas, materi, tugas, ujian, hasil, asesmen sendiri, tagihan sendiri, dan sertifikat sendiri. |

Akses dibatasi di sisi server. Menyembunyikan menu pada browser bukan pengganti pemeriksaan otorisasi API.

## 3. Alur kerja administrator

### 3.1 Persiapan awal
1. Jalankan aplikasi sesuai panduan instalasi lokal.
2. Buat akun Super Admin melalui skrip bootstrap. Gunakan email dan kata sandi milik institusi; jangan menyimpan kata sandi pada repositori.
3. Masuk ke aplikasi dan buat program pelatihan.
4. Buat akun instruktur, asesor, dan petugas keuangan sesuai kewenangannya.

### 3.2 Penerimaan peserta
1. Atur persyaratan dokumen untuk program.
2. Calon peserta mengisi formulir pendaftaran publik dan persetujuan pemrosesan data.
3. Calon peserta memverifikasi kontak dengan OTP melalui penyedia email/SMS/WhatsApp yang telah dikonfigurasi.
4. Admin meninjau pendaftaran dan dokumen. Dokumen yang belum lolos pemindaian antivirus tetap dikarantina dan tidak boleh dipakai untuk keputusan penerimaan.
5. Admin menetapkan keputusan penerimaan dan membuat/menghubungkan data peserta sesuai prosedur lembaga.

### 3.3 Kelas dan kehadiran
1. Buat kelas/batch pada program yang sesuai.
2. Daftarkan peserta ke kelas.
3. Buat jadwal sesi dan tetapkan instruktur. Sistem menolak jadwal yang bertabrakan untuk kelas yang sama atau instruktur yang sama; atur ulang salah satu sesi sebelum menyimpan.
4. Administrator dapat memilih **Ubah jadwal** untuk mengatur ulang kelas, waktu, instruktur atau lokasi. **Batalkan sesi** mengubah status sesi menjadi dibatalkan tanpa menghapus baris sesi maupun riwayat absensi yang sudah tercatat. Sesi yang dibatalkan tidak dapat diedit, menerima absensi baru, atau dibatalkan ulang.
5. Instruktur mengisi kehadiran hanya untuk sesi yang menjadi tugasnya. Tanggal kehadiran harus sama dengan tanggal sesi.
6. Admin meninjau daftar peserta, jadwal, dan rekap kehadiran. Setiap pencatatan atau koreksi absensi disimpan dalam riwayat perubahan yang mencatat status/catatan lama dan baru, waktu, serta pengguna yang melakukan perubahan. Administrator dapat memilih **Lihat perubahan** pada baris absensi; akses riwayat dibatasi untuk administrator. Koreksi dilakukan dengan mengirim ulang absensi untuk peserta, tanggal, dan sesi yang sama; catatan sebelumnya tidak ditimpa tanpa jejak. Riwayat hanya mulai terbentuk sejak fitur ini diterapkan; sistem tidak membuat riwayat historis palsu untuk absensi lama.

### 3.4 Materi dan tugas
1. Instruktur membuka kelas yang ditugaskan.
2. Terbitkan materi dan tautan pendukung.
3. Buat tugas dengan instruksi, tenggat, dan nilai maksimal.
4. Peserta mengirim jawaban melalui akun masing-masing.
5. Instruktur menilai pengumpulan dan memberikan umpan balik. Pengumpulan yang sudah dinilai tidak dapat dikirim ulang tanpa proses koreksi yang disetujui.

### 3.5 Ujian pilihan ganda dan essay
1. Admin membuat ujian, memilih program, durasi, nilai lulus, batas percobaan, dan jeda remedial.
2. Tambahkan soal satu per satu atau impor bank soal melalui JSON (1–200 soal per proses). Impor menerima array soal JSON maupun file ekspor Nusatech LPK berformat `nusatech-lpk-question-bank-v1`; file ekspor dapat langsung ditempel untuk menyalin bank soal ke ujian draft lain. Pilihan ganda memerlukan opsi A–D dan kunci jawaban; essay cukup berisi pertanyaan dan bobot nilai.
3. Pada ujian draft yang belum memiliki percobaan, administrator dapat memilih **Edit bank soal** untuk memperbarui pertanyaan, tipe, opsi, kunci jawaban, bobot, dan urutan. Perubahan dicatat pada audit log. Soal tidak dapat diedit setelah publikasi atau setelah percobaan ujian dibuat.
4. Jika ujian sudah diterbitkan dan perlu diperbarui, gunakan **Buat revisi ujian**. Sistem membuat salinan draft beserta bank soal; ujian lama dan riwayat percobaan peserta tetap tidak berubah. Edit draft revisi, tinjau, lalu terbitkan sebagai ujian baru.
5. Periksa kembali bank soal sebelum publikasi. Administrator dapat menekan **Ekspor bank soal JSON** pada daftar ujian untuk mengunduh salinan soal beserta opsi, kunci jawaban, tipe, bobot, dan urutan. File ekspor mengandung kunci jawaban; simpan hanya di lokasi privat dan jangan dibagikan kepada peserta. Ekspor tersedia untuk ujian draft maupun yang sudah diterbitkan.
6. Peserta memulai ujian melalui menu Ruang Ujian. Waktu diperiksa oleh server; bukan hanya penghitung waktu browser.
7. Jawaban pilihan ganda dinilai otomatis. Jawaban essay masuk antrean penilaian manual.
8. Admin membuka bagian **Penilaian jawaban essay**, membaca jawaban, memberi nilai untuk setiap soal sesuai bobot, menulis umpan balik, lalu menyimpan.
9. Hasil essay yang telah dinilai tidak dapat ditimpa melalui pengiriman penilaian biasa.

### 3.6 Asesmen kompetensi praktik
1. Admin membuat unit kompetensi dan kriteria rubrik beserta bobot.
2. Admin menugaskan asesor ke kelas yang sesuai dengan program peserta.
3. Admin memilih kelas pada formulir jadwal asesmen; daftar peserta kemudian dimuat khusus dari peserta yang terdaftar di kelas tersebut. Pilih peserta, unit kompetensi dari program kelas, asesor yang telah ditugaskan, dan tanggal asesmen. Jika kelas belum memiliki peserta, daftarkan peserta ke kelas terlebih dahulu.
4. Peserta membuka asesmen miliknya dan mengunggah bukti praktik sebelum asesmen dinilai. Format yang diterima adalah PDF, PNG, atau JPEG dengan ukuran maksimum 512 KiB per file. Nama file disimpan sebagai metadata; berkas ditempatkan di penyimpanan privat.
5. Berkas harus lolos pemindaian antivirus sebelum dapat diakses. Jika antivirus tidak tersedia atau pemindaian gagal, unggahan ditolak; jangan menganggap bukti sudah tersimpan hanya karena file dipilih pada browser.
6. Peserta hanya dapat melihat bukti pada asesmennya sendiri. Asesor hanya dapat melihat bukti untuk asesmen yang ditugaskan kepadanya, dan administrator dapat meninjau sesuai kewenangan. Unduhan dicatat pada audit log.
7. Asesor memeriksa bukti, mengisi setiap kriteria rubrik tepat satu kali dengan nilai tidak melebihi bobot maksimal, lalu menetapkan hasil kompeten/belum kompeten dan umpan balik.
8. Setelah asesmen dinilai, hasil tidak dapat ditimpa melalui alur penilaian biasa dan bukti baru tidak dapat ditambahkan. Asesor yang ditugaskan, peserta pemilik, dan administrator dapat melihat rincian nilai per kriteria, bobot maksimal, catatan kriteria, waktu penilaian, dan nama asesor. Koreksi harus mengikuti prosedur resmi lembaga dan dicatat terpisah.
9. Admin meninjau hasil dan bukti sesuai prosedur moderasi lembaga. Gunakan hanya data sintetis selama pengembangan; bukti peserta nyata hanya boleh diproses setelah penyimpanan privat, antivirus host, kebijakan retensi, dan persetujuan institusi siap.

### 3.7 Keuangan
1. Buat tagihan untuk peserta dan periksa subtotal, diskon/beasiswa, alasan diskon, serta tanggal jatuh tempo.
2. Catat pembayaran penuh atau bertahap berdasarkan bukti transaksi. Sistem menolak pembayaran yang melebihi sisa tagihan.
3. Untuk pengembalian dana, buka riwayat penerimaan lalu pilih **Refund** pada transaksi terkait. Isi nominal (tidak boleh melebihi sisa nilai transaksi yang belum dikembalikan), tanggal refund, dan alasan wajib. Setiap refund tersimpan sebagai catatan terpisah; transaksi penerimaan asli tidak dihapus.
4. Tagihan hanya dapat dibatalkan jika saldo pembayaran bersihnya sudah nol. Jika masih ada dana bersih yang diterima, lakukan refund yang sah terlebih dahulu. Pembatalan wajib disertai alasan dan tercatat pada audit log.
5. Periksa saldo tagihan dan laporan rekonsiliasi. Nilai penerimaan bersih mengurangi refund berdasarkan tanggal refund; tagihan yang dibatalkan tidak dihitung sebagai piutang aktif. Pada kolom **Diterima pada Periode**, pembayaran dihitung menurut tanggal penerimaan dan seluruh refund atas tagihan yang sama dihitung menurut tanggal refund, termasuk refund dari pembayaran yang diterima sebelum periode laporan. Karena itu, refund tetap mengurangi arus kas periode yang benar dan tidak hilang hanya karena pembayaran asal terjadi pada periode sebelumnya.
6. Simpan bukti transfer, persetujuan refund/pembatalan, dan dokumen pendukung sesuai kebijakan keuangan lembaga. Fitur ini tidak menggantikan persetujuan pejabat atau prosedur akuntansi internal.

### 3.8 Kelulusan dan sertifikat
1. Pastikan status peserta dan seluruh bukti penyelesaian telah diverifikasi.
2. Admin menetapkan status peserta selesai sesuai keputusan lembaga.
3. Terbitkan sertifikat dengan nomor dan, bila diperlukan, tanggal kedaluwarsa.
4. Administrator dapat mencabut sertifikat berstatus aktif melalui tombol **Cabut sertifikat** pada daftar sertifikat. Konfirmasi tindakan sebelum melanjutkan; sertifikat yang sudah dicabut tidak dapat diaktifkan kembali melalui menu ini.
5. Uji QR/verifikasi publik, tampilan cetak, status kedaluwarsa, dan pencabutan sertifikat pada penerimaan akhir.
6. Jangan mendistribusikan sertifikat publik sebelum URL HTTPS dan identitas resmi lembaga disahkan.

### 3.9 Alumni dan laporan

Laporan operasional menampilkan hasil per program (termasuk program tanpa peserta) dan metrik asesmen praktik: jumlah asesmen dinilai, rata-rata nilai, jumlah kompeten, belum kompeten, serta persentase kompetensi. Data ringkasan JSON dan ekspor CSV disiapkan dengan indikator yang sama.

1. Catat tindak lanjut lulusan dengan tanggal dan status pekerjaan/studi.
2. Gunakan laporan alumni, operasional, dan keuangan sesuai hak akses.
3. Buka menu **Audit Aktivitas** sebagai Super Admin atau Admin LPK. Riwayat ditampilkan 50 aktivitas per halaman, diurutkan dari yang terbaru. Gunakan pencarian untuk memfilter tindakan, objek, detail, atau nama pengguna; tombol Sebelumnya/Berikutnya untuk berpindah halaman; dan Muat ulang untuk kembali ke halaman pertama dengan kata kunci yang sedang digunakan. Akses API dan hasil pencarian tetap dibatasi di sisi server.

### 3.10 Laporan operasional
1. Buka menu **Laporan** menggunakan akun Super Admin atau Admin LPK.
2. Tentukan tanggal awal dan akhir periode, lalu pilih **Tampilkan laporan**.
3. Tinjau ringkasan status peserta, rekap per program (total peserta, aktif, lulus program, dan mengundurkan diri), kehadiran, percobaan ujian yang selesai, nilai rata-rata, jumlah dan persentase kelulusan, hasil asesmen praktik (jumlah dinilai, nilai rata-rata, kompeten/belum kompeten dan persentase kompetensi), beban sesi instruktur, serta status sertifikat.
4. Pilih **Unduh CSV laporan operasional** untuk menyimpan rekap yang dapat dibuka pada aplikasi spreadsheet.
5. Angka status peserta adalah snapshot seluruh peserta pada saat laporan dibuat; metrik kehadiran, ujian, sesi instruktur, dan sertifikat menggunakan rentang tanggal yang dipilih.
6. Akses laporan dibatasi untuk administrator. File CSV tidak memuat nama peserta atau data pribadi peserta.
7. Pada bagian Alumni, pilih periode dan tampilkan ringkasan status lulusan; unduh CSV untuk rekap agregat tanpa nama, nomor registrasi, atau catatan pribadi alumni.

## 4. Pengaturan identitas lembaga

Modul pengaturan menyediakan tempat untuk nama/alamat institusi, URL publik HTTPS, logo, dan tanda tangan pejabat. **Semua identitas resmi, logo, tanda tangan, cap, serta redaksi sertifikat harus tetap kosong atau berstatus menunggu pengesahan sampai ada persetujuan tertulis dari institusi.** Jangan menggunakan logo contoh atau tanda tangan rekaan.

URL publik hanya diisi setelah domain dan deployment HTTPS resmi disetujui serta diuji. Jangan menerbitkan QR sertifikat untuk alamat yang belum diverifikasi.

## 5. Instalasi dan akun pertama

Lihat [LOCAL-INSTALLATION.md](./LOCAL-INSTALLATION.md) untuk prasyarat, menjalankan server, bootstrap admin, backup, dan restore. Kata sandi admin pertama wajib dibuat secara privat melalui environment variable saat bootstrap; jangan menaruh kredensial di source code atau GitHub.

## 6. Keamanan dan privasi

- Gunakan data sintetis selama pengembangan dan penerimaan.
- Gunakan akun terpisah untuk setiap orang; jangan berbagi akun admin.
- Aktifkan email dan SMS/WhatsApp OTP sebelum membuka pendaftaran publik.
- Pasang ClamAV, perbarui signature, dan uji EICAR pada host target sebelum menerima dokumen nyata.
- Simpan database, dokumen, bukti praktik, dan backup di lokasi privat di luar repositori.
- Tetapkan kebijakan retensi/penghapusan, kontak privasi, dan proses permintaan subjek data sebelum produksi.
- Jangan membuka server lokal langsung ke internet. Produksi memerlukan HTTPS, reverse proxy, secret management, monitoring, dan runbook.

## 7. Retensi dan permintaan data

Ikuti [draf kebijakan retensi dan penghapusan](./PRIVACY-RETENTION.md) sebagai bahan persetujuan institusi. Jadwal di dalamnya masih usulan dan belum aktif sebagai penghapusan otomatis. Sebelum produksi, institusi harus menetapkan masa retensi final, kontak privasi, proses verifikasi permintaan subjek data, legal hold, persetujuan dua petugas, serta prosedur penghapusan file privat dan siklus backup. Jangan menghapus rekam akademik, transaksi, atau bukti yang masih wajib dipertahankan.

## 8. Batas status saat ini

Aplikasi masih **IN PROGRESS — NOT PRODUCTION-READY**. CI yang berhasil hanya membuktikan pemeriksaan otomatis yang dijalankan pada commit tersebut. Sebelum produksi tetap wajib dilakukan uji browser end-to-end, uji provider OTP nyata, uji antivirus pada host target, tinjauan keamanan/privasi/aksesibilitas, simulasi restore independen, serta persetujuan resmi institusi. Ikuti [RELEASE-ACCEPTANCE-PLAN.md](./RELEASE-ACCEPTANCE-PLAN.md) dan [AUTHORIZATION-MATRIX.md](./AUTHORIZATION-MATRIX.md).


## Riwayat keputusan pendaftaran

Setiap perubahan status pendaftaran dicatat secara berurutan beserta waktu, petugas/pemohon, dan catatan keputusan. Riwayat tersedia pada bagian **Riwayat keputusan** di kartu pendaftaran. Penolakan wajib disertai alasan. Rekaman riwayat digunakan untuk audit dan tidak dihapus saat status berubah.


## Antrean tindak lanjut alumni

Pada menu **Pelacakan Lulusan & Alumni**, administrator dapat melihat antrean tindak lanjut yang jatuh tempo berdasarkan tanggal tindak lanjut berikutnya pada catatan terbaru setiap lulusan. Ringkasan membedakan tindak lanjut yang sudah terlambat dan yang jatuh tempo hari ini. Daftar menampilkan nomor registrasi, nama, kontak, status pekerjaan terakhir, perusahaan, dan jabatan untuk membantu petugas menghubungi lulusan.

Antrean hanya dapat dilihat oleh Super Admin dan Admin LPK. Peserta hanya dapat melihat riwayat tindak lanjut miliknya sendiri dan tidak memperoleh akses ke daftar kontak alumni lain. Catat tindak lanjut baru setelah komunikasi dilakukan; tanggal berikutnya pada catatan terbaru menjadi dasar antrean. Entri tanpa tanggal tindak lanjut berikutnya tidak muncul di antrean.

### Perhitungan laporan rekonsiliasi keuangan

Laporan keuangan menggunakan rentang tanggal berdasarkan tanggal pembuatan tagihan untuk daftar tagihan, tanggal pembayaran untuk penerimaan kas, dan tanggal refund untuk pengurang penerimaan kas. Total dibayar per tagihan adalah pembayaran dikurangi refund yang tercatat pada pembayaran tersebut. Sisa tagihan dihitung dari nilai tagihan dikurangi total dibayar bersih. Tagihan yang belum lunas dan memiliki tanggal jatuh tempo pada atau sebelum tanggal akhir laporan sudah dihitung terlambat pada tanggal akhir tersebut. Dengan demikian, tagihan yang jatuh tempo tepat pada tanggal akhir periode tidak terlewat dari indikator keterlambatan.
### Pembayaran lanjutan setelah refund

Jika sebagian pembayaran dikembalikan kepada peserta, sisa tagihan dihitung dari pembayaran bersih setelah refund. Petugas keuangan tetap dapat mencatat pembayaran tambahan untuk melunasi sisa tagihan; sistem tidak menganggap nilai pembayaran bruto lama sebagai saldo yang masih dibayar. Pastikan setiap refund memiliki alasan dan tanggal yang benar, lalu cocokkan pembayaran dan refund pada laporan rekonsiliasi.
### Akses asesor ke materi dan tugas

Asesor dapat melihat materi pembelajaran, daftar tugas, dan pengumpulan tugas hanya pada kelas yang menugaskannya melalui pengaturan asesor kelas. Asesor dapat memberi nilai pada pengumpulan berstatus `submitted` dalam kelas yang ditugaskan. Akses ke kelas lain ditolak. Penugasan asesor dikelola oleh administrator; instruktur dan peserta tetap mengikuti batas akses kelas masing-masing.


### Pencarian Audit Aktivitas
Pada menu Audit Aktivitas, masukkan kata kunci untuk mencari aktivitas berdasarkan tindakan, objek, detail, atau nama pengguna, lalu pilih **Cari** atau tekan Enter. Hasil tetap dibatasi 50 baris per halaman dan hak akses hanya untuk Super Admin/Admin LPK. Tombol Muat ulang mengembalikan tampilan ke halaman pertama dengan kata kunci yang sedang digunakan.


### Mengelola materi pembelajaran

Admin dapat mengubah atau menghapus materi dari daftar materi. Instruktur hanya dapat mengubah atau menghapus materi yang dibuatnya sendiri pada kelas yang memiliki sesi penugasan aktif. Perubahan judul, isi, dan tautan divalidasi; tautan eksternal hanya menerima HTTP/HTTPS. Materi yang dihapus tidak lagi tampil pada daftar kelas.
