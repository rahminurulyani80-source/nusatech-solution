# Kebijakan Retensi dan Penghapusan Data — Draf untuk Persetujuan Institusi

**Status: DRAF OPERASIONAL — BELUM DISETUJUI.** Dokumen ini adalah rancangan awal untuk dibahas dan disahkan oleh pengelola LPK serta penanggung jawab privasi/hukum. Dokumen ini bukan pendapat hukum dan tidak menetapkan bahwa masa retensi di bawah ini sudah memenuhi seluruh kewajiban hukum lembaga.

## 1. Prinsip

1. Kumpulkan dan simpan hanya data yang diperlukan untuk pendaftaran, penyelenggaraan pelatihan, evaluasi kompetensi, administrasi keuangan, sertifikasi, dan tindak lanjut alumni.
2. Batasi akses berdasarkan peran dan kebutuhan kerja; catat akses/perubahan sensitif pada audit log.
3. Pisahkan data aktif, arsip yang wajib dipertahankan, dan data yang sudah disetujui untuk dihapus.
4. Jangan menyimpan database, dokumen peserta, bukti praktik, ekspor, atau backup di repositori Git.
5. Penahanan data untuk sengketa, audit, investigasi, atau kewajiban resmi harus didokumentasikan dan membekukan penghapusan atas data yang relevan.
6. Permintaan akses, koreksi, atau penghapusan ditangani melalui proses terverifikasi; jangan menghapus catatan yang wajib dipertahankan atau mengganggu hak pihak lain.

## 2. Jadwal retensi yang diusulkan — wajib disahkan

| Kategori | Usulan masa retensi | Awal perhitungan | Tindakan setelah masa berakhir |
|---|---:|---|---|
| Pendaftar yang tidak diterima/tidak melanjutkan | 12 bulan | Keputusan akhir atau penutupan pendaftaran | Hapus atau anonimisasi data kontak dan dokumen, kecuali ada dasar sah untuk menyimpan |
| Dokumen identitas/pendukung pendaftar | 12 bulan | Keputusan akhir | Hapus file privat dan metadata yang tidak lagi diperlukan |
| Data peserta aktif | Selama program berjalan | Sejak diterima | Tetap aktif sampai status program selesai/keluar |
| Rekam akademik, kehadiran, nilai, asesmen, dan bukti kelulusan | 5 tahun | Tanggal penyelesaian program | Tinjau kewajiban sertifikasi/akreditasi; arsipkan atau anonimisasi bila boleh |
| Bukti praktik dan lampiran asesmen | 2 tahun | Tanggal keputusan asesmen final | Hapus file privat setelah memastikan tidak ada sengketa/penahanan |
| Dokumen tagihan, pembayaran, refund, kuitansi, dan rekonsiliasi | 10 tahun sebagai usulan konservatif | Tanggal transaksi/penutupan periode | Tinjau kewajiban pembukuan dan pajak sebelum pemusnahan |
| Sertifikat dan catatan verifikasi/pencabutan | 10 tahun setelah kedaluwarsa/pencabutan | Tanggal kedaluwarsa atau pencabutan | Pertahankan data minimum untuk verifikasi historis atau anonimisasi sesuai kebijakan |
| Catatan tindak lanjut alumni | 3 tahun sejak interaksi terakhir | Tanggal tindak lanjut terakhir | Hapus detail kontak yang tidak perlu atau anonimisasi statistik |
| Log audit dan keamanan | 2 tahun | Tanggal kejadian | Hapus terjadwal setelah pemeriksaan legal hold |
| OTP, token pemulihan, dan kode sementara | Maksimum 24 jam setelah kedaluwarsa/konsumsi | Waktu kedaluwarsa/konsumsi | Hapus; jangan masukkan nilai rahasia ke log |
| Backup database dan berkas | 90 hari untuk backup harian; 12 bulan untuk backup bulanan | Tanggal backup | Hapus salinan terlama secara aman setelah backup baru diverifikasi |

**Penting:** seluruh angka pada tabel adalah usulan untuk keputusan institusi, bukan konfigurasi otomatis aplikasi. Masa retensi final harus disesuaikan dengan kewajiban pendidikan, ketenagakerjaan, perpajakan, akreditasi, kontrak, dan aturan perlindungan data yang berlaku.

## 3. Proses permintaan subjek data

1. Terima permintaan melalui kanal resmi yang akan ditetapkan institusi.
2. Verifikasi identitas pemohon dengan cara yang proporsional; jangan meminta atau mengirim kata sandi, OTP, atau dokumen sensitif melalui kanal tidak aman.
3. Catat tanggal, kategori permintaan, identitas petugas, dan nomor tiket; hindari menyalin dokumen identitas ke audit log.
4. Identifikasi data yang diminta dan pihak lain yang mungkin terdampak.
5. Periksa dasar pemrosesan, kewajiban retensi, sengketa, legal hold, dan kebutuhan arsip resmi.
6. Lakukan akses/koreksi/penghapusan/anonimisasi hanya setelah persetujuan pejabat yang ditunjuk.
7. Beri jawaban kepada pemohon dan simpan bukti penyelesaian tanpa menyimpan data berlebihan.

## 4. Proses penghapusan terkontrol

- Penghapusan harus menggunakan daftar kerja yang disetujui dua petugas: pemohon tindakan dan penyetuju.
- Periksa relasi database, sertifikat, transaksi, audit, dan legal hold sebelum menghapus data.
- Untuk dokumen privat, hapus objek file dan metadata referensinya sesuai prosedur; jangan menghapus bukti yang masih diperlukan.
- Catat jenis objek, jumlah, dasar, waktu, pelaksana, penyetuju, dan hasil; jangan mencatat isi dokumen atau rahasia.
- Database dan backup memiliki siklus terpisah. Data yang telah dihapus dari sistem aktif dapat tetap berada dalam backup sampai siklus backup berakhir; akses backup harus sangat dibatasi.
- Sediakan prosedur pemulihan yang mencegah data yang telah dihapus secara sah muncul kembali tanpa penanganan ulang.

## 5. Penahanan (legal hold)

Penghapusan dihentikan untuk data yang terkait sengketa, investigasi, audit, permintaan otoritas, atau kewajiban hukum yang sah. Catat ruang lingkup, pemberi instruksi, alasan, tanggal mulai, peninjau, dan tanggal evaluasi ulang. Lepaskan penahanan hanya setelah otorisasi tertulis.

## 6. Tanggung jawab dan pengesahan

Institusi perlu menunjuk:
- Pemilik proses data dan pejabat yang menyetujui retensi/penghapusan.
- Petugas privasi atau kontak pengaduan subjek data.
- Administrator teknis untuk backup, akses, dan penghapusan berkas.
- Penanggung jawab keuangan untuk dokumen transaksi.
- Penanggung jawab akademik untuk arsip nilai, asesmen, dan sertifikat.

## 7. Lembar persetujuan institusi

- Nama institusi: **[DIISI SETELAH DISAHKAN]**
- Pejabat penyetuju: **[DIISI SETELAH DISAHKAN]**
- Tanggal berlaku: **[DIISI SETELAH DISAHKAN]**
- Versi kebijakan: **Draf 0.1**
- Status: **MENUNGGU PERSETUJUAN**

Jangan mengisi identitas, tanda tangan, cap, atau tanggal persetujuan atas nama institusi sebelum persetujuan resmi diberikan.
