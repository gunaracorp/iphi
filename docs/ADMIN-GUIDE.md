# PANDUAN ADMINISTRATOR — SIPHI (IPHI Digital Ecosystem)

Panduan bagi pengurus yang bertugas mengelola sistem sehari-hari. Semua aksi sensitif
tercatat pada **Jejak Audit**.

## 1. Masuk
- Alamat: situs resmi → tombol **Masuk** (pojok kanan atas).
- Gunakan email ATAU nomor HP terdaftar + password.
- 5 kali gagal → akun terkunci 15 menit (proteksi otomatis).

## 2. Memahami Scope Kewenangan
- Header admin menampilkan scope Anda: *Nasional* (pusat) atau *N unit organisasi*.
- Anda hanya melihat dan mengelola unit di bawah kewenangan — data wilayah lain
  **tidak dapat diakses** walau mengetahui tautannya (diperiksa server).

## 3. Memproses Permohonan Anggota (alur wajib)
1. **Permohonan Anggota** → filter *Terkirim* → buka permohonan.
2. Periksa **indikasi duplikasi** (kotak kuning): nomor HP sama / nama mirip.
   → **Jangan menggabung otomatis**; konfirmasi ke pemohon/unit organisasi.
3. Aksi: *Mulai Periksa* → jika data kurang: *Minta Koreksi* (catatan wajib) →
   pemohon memperbaiki → *Setujui & Terbitkan KTA*.
4. Bila tidak memenuhi ketentuan: *Tolak* (alasan wajib).
5. Persetujuan otomatis: **nomor anggota nasional** (format sesuai pengaturan) +
   **KTA digital + QR** — tanpa langkah manual tambahan.

## 4. Mengelola Anggota & Kartu
- **Data Anggota** → cari nama/nomor/HP → *Detail*.
- Aksi kartu: *Terbitkan Ulang* (kartu hilang — QR lama mati, **nomor anggota tetap**),
  *Tangguhkan/Aktifkan*, *Cabut* (permanen, alasan wajib).
- *Pindah Unit Organisasi*: identitas/nomor **tidak berubah**; hanya afiliasi yang pindah
  + riwayat tercatat.
- Status kartu **terpisah dari iuran** — kartu tidak dinonaktifkan otomatis karena
  tunggakan kecuali kebijakan disahkan organisasi.

## 5. Memverifikasi Kartu (bagi pengurus & publik)
- Publik: pindai QR → halaman verifikasi resmi menampilkan status (KARTU VALID /
  TIDAK AKTIF / DICABUT / TIDAK DITEMUKAN) dengan informasi minimum.
- Manual: halaman **Verifikasi KTA** menyediakan kolom kode untuk token yang difoto.

## 6. Dashboard & Angka
Semua angka dashboard dihitung dari database nyata sesuai scope:
total/aktif anggota, pendaftar 30 hari, menunggu verifikasi, KTA aktif/nonaktif,
tren 6 bulan, anggota per wilayah, aktivitas terakhir. Tidak ada angka dummy.

## 7. Berita & Pengumuman (CMS)
- **Berita & Pengumuman** → tulis judul, kategori, isi (dukung `## judul`, `**tebal**`,
  daftar `1.`) → *Terbitkan sekarang* atau simpan draf.
- Halaman statis (profil/sejarah/visi-misi/privasi) dikelola administrator — tanpa
  mengubah source code (Modul 1).

## 7a. Pengurus, SK & Masa Bakti (Tahap 4)
Menu **Pengurus & SK**:
- Pilih unit → kelola **susunan pengurus**: jabatan (dengan urutan tampil), nama, kontak,
  tautan ke anggota terdaftar, **nomor & tanggal SK pengangkatan**, masa bakti (mulai–akhir).
- **Unggah dokumen SK** per pengurus (PDF/JPG/PNG maks 5 MB). Dokumen privat — hanya
  pengurus berwenang dalam scope yang dapat mengunduhnya.
- **Nonaktifkan** saat masa bakti berakhir/diganti: riwayat kepengurusan tetap tersimpan
  (tidak dihapus) dan otomatis hilang dari halaman publik. "Aktifkan kembali" tersedia.
- Pembentukan **unit baru** di bawah unit kewenangan Anda (tingkat otomatis mengikuti
  induk: pusat→wilayah→daerah→cabang→ranting), edit data unit, serta aktivasi/
  penonaktifan unit (diblok bila masih ada unit anak aktif atau anggota aktif).
- Halaman publik **/pengurus** menampilkan struktur + pengurus aktif + nomor SK +
  masa bakti. Dokumen SK tidak dipublikasikan.

## 7b. Keuangan & Iuran (Tahap 5)
Menu **Keuangan & Iuran** (lihat: `finance.view`, kelola: `finance.manage` — peran contoh: Petugas Keuangan):
- **Jenis Iuran** — buat jenis iuran (kode, nama, nominal rupiah, periode tahunan/periodik/sekali).
  Iuran baru selalu **nonaktif**. Tombol **Sahkan & Aktifkan** hanya ditekan setelah rapat pengurus
  memutuskan nominal/kebijakan iuran — aktivasi tercatat di jejak audit.
- **Terbitkan Tagihan** — pilih jenis iuran yang sudah disahkan + label periode (mis. `2026`)
  + jatuh tempo. Tagihan dibuat untuk seluruh anggota **aktif dalam scope Anda**
  (nomor `INV-YYYY-NNNNNN`). Tagihan ganda (jenis & periode sama) otomatis dilewati.
  Anggota menerima notifikasi dan melihat tagihan di **Portal → Iuran**.
- **Catat Pembayaran** — untuk tagihan terbuka: pilih metode (transfer manual/tunai/gateway/lainnya).
  Nominal pembayaran harus sama dengan tagihan. Pembayaran masuk ke antrean
  **Menunggu Verifikasi**.
- **Verifikasi** — setujui → tagihan lunas, **kuitansi** (`RCP-YYYY-NNNNNN`) terbit,
  **transaksi kas penerimaan** (`TRX-YYYY-NNNNNN`) tercatat otomatis, anggota dinotifikasi.
  Tolak → wajib alasan; tagihan tetap terbuka.
- **Buku Kas** — catat penerimaan/pengeluaran non-iuran; ringkasan saldo tampil di kartu atas.
- Status kartu anggota **tidak** terpengaruh tunggakan iuran (keputusan kebijakan terpisah).

## 7c. Kegiatan & QR Check-in (Tahap 5)
Menu **Kegiatan & QR Check-in** (lihat: `event.view`, kelola: `event.manage` — peran contoh: Event Manager):
- **Buat kegiatan**: judul, unit penyelenggara (dalam scope), lokasi, waktu mulai/selesai,
  kuota (kosong = tanpa batas), deskripsi, dan pilihan publikasi ke **/agenda**.
  Kegiatan baru langsung **terbuka untuk pendaftaran**.
- Anggota mendaftar mandiri lewat **Portal → Kegiatan** (kuota dijaga, tanpa duplikasi) dan
  dapat membatalkan selama belum check-in.
- **Check-in di lokasi** (halaman detail kegiatan):
  1. *Pindai QR kamera* — minta anggota menampilkan **KTA Digital**; arahkan QR ke kamera
     (peramban yang mendukung `BarcodeDetector`, mis. Chrome). Atau gunakan pemindai QR
     perangkat (USB/ponsel) ke kolom input manual.
  2. *Input manual* — tempel token QR / ketik nomor anggota (`IPHI-…`).
  - QR dicocokkan ke token kriptografis kartu aktif (bukan data pribadi). Peserta yang belum
    mendaftar otomatis masuk sebagai **walk-in** bila kuota tersedia. Satu anggota satu
    kehadiran; kehadiran ganda/lebih kuota ditolak (409).
- **Status kegiatan**: buka/tutup pendaftaran, tandai selesai, batalkan, publikasikan/sembunyikan.
- Rekap: daftar peserta terdaftar + daftar kehadiran (metode QR/manual, waktu) tersedia di
  halaman detail; kegiatan selesai tetap terlihat di portal anggota.

## 8. Pengaturan Sistem (pengurus pusat)
| Pengaturan | Dampak | Catatan |
|---|---|---|
| `member_number_format` | Format nomor nasional | Wajib memuat `{year}` & `{seq:6}` |
| `card_validity_years` | Masa berlaku KTA | **Kosong = kebijakan belum disahkan** — isi hanya setelah keputusan pengurus |
| `photo_max_bytes` | Batas foto | Default 2 MB |
| `verification_rate_per_hour` | Anti-abuse verifikasi | Default 30/IP/jam |
| `secretariat_*` | Kontak di kartu & situs | Tampil di KTA belakang |
| `org_name_official` | Nama resmi organisasi | Tampil di halaman publik; kosong = default IPHI |
| **Logo resmi** (unggahan) | Identitas situs | Unggah di atas formulir pengaturan; PNG transparan disarankan; hapus untuk kembali ke placeholder |
| `otp/wa/payment_provider` | Integrasi eksternal | Isi **hanya setelah kontrak resmi** |

## 9. Jejak Audit
- **Jejak Audit** mencatat: login, perubahan status permohonan, aksi kartu, pindah unit,
  perubahan pengaturan, pendaftaran, **keuangan (jenis iuran, pengesahan, tagihan, pembayaran,
  verifikasi, transaksi kas)**, dan **kegiatan (buat, ubah status, check-in, pendaftaran portal)**.
  Kolom: waktu, aksi, pelaku, objek, IP.
- Gunakan untuk investigasi & pelaporan tata kelola.

## 10. Dukungan Anggota Senior
- Operator dapat mendaftarkan anggota yang tidak familiar teknologi (bagian wizard
  menyebut opsi bantuan). Formulir pendek, tombol besar, teks jelas, Bahasa Indonesia.
- Untuk perubahan data anggota: ajukan lewat halaman Kontak (membuat tiket helpdesk).
