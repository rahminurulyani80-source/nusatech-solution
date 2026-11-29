# Nusatech Product Engineering — aturan kerja

## Arahan pemilik
- Fokus fase ini adalah membangun aplikasi dan source code di GitHub.
- Jangan mengerjakan redesign website perusahaan atau deployment publik sebelum aplikasi prioritas mencapai kriteria rilis.
- Semua source code, dokumentasi, dan metadata produk dikelola dalam repository Nusatech Solution.
- Identitas produk menggunakan merek **Nusatech Solution**. Nama badan hukum PT harus diisi setelah pemilik mengonfirmasi nama legal persis; jangan mengarang nama PT, nomor AHU, alamat, atau identitas pajak.

## Portofolio produk
Katalog induk: `catalog/apps-1000.json`. Angka 1.000 adalah backlog konsep, bukan aplikasi selesai.

## Urutan implementasi
1. Shared platform foundation: autentikasi, role/permission, tenant isolation, API, audit log, konfigurasi, backup, testing.
2. Operasional usaha: Laundry Manager, Car Wash Manager, Retail/POS, Restaurant, Inventory, Garment.
3. Pendidikan: sekolah, pesantren, madrasah, TPQ.
4. Layanan dan industri lainnya mengikuti katalog dan validasi kebutuhan.

## Kriteria aplikasi lengkap
Sebuah produk tidak boleh diberi status Production sebelum memiliki:
- spesifikasi kebutuhan dan alur kerja;
- backend dan database persisten;
- autentikasi, otorisasi, dan isolasi data pelanggan/tenant;
- validasi input, audit log, dan penanganan error;
- pengujian otomatis untuk alur kritis;
- backup dan prosedur pemulihan;
- dokumentasi instalasi, konfigurasi, operasi, dan dukungan;
- pemeriksaan keamanan serta persetujuan rilis.

## Status jujur
- Idea: konsep katalog.
- Specified: kebutuhan dan acceptance criteria terdokumentasi.
- Prototype: demonstrasi alur; data dapat bersifat lokal/dummy.
- MVP: alur utama berjalan dengan backend dan database yang layak diuji pengguna.
- Production: semua kriteria rilis dipenuhi dan lingkungan produksi diverifikasi.

## Batasan prototipe Laundry
`public/laundry.html` adalah prototipe front-end browser dengan localStorage. Belum mendukung server database, login, sinkronisasi multi-perangkat, notifikasi WhatsApp, payment gateway, atau backup otomatis. Jangan gunakan untuk data pelanggan sungguhan sampai backend dan keamanan ditambahkan.
