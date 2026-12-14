# PANDUAN PEMASANGAN — SIPHI

## Prasyarat
- Node.js ≥ 22 (dikembangkan & diuji pada Node 24)
- npm ≥ 10
- 2 GB RAM minimum untuk build

## Langkah (Pengembangan)

```bash
# 1. Masuk folder proyek
cd siphi

# 2. Instal dependensi
npm install
# bila npm meminta persetujuan build script native:
npm install-scripts approve better-sqlite3 sharp
npm rebuild better-sqlite3 sharp

# 3. Konfigurasi environment
cp .env.example .env
#   WAJIB ganti SESSION_SECRET:
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"

# 4. Siapkan database
npm run db:setup        # migrasi (idempoten) + seed data awal & demo

# 5. Jalankan
npm run dev             # http://localhost:3000
```

## Akun Awal
Password semua akun **dihasilkan acak** saat seed dan ditulis ke
`docs/INITIAL-CREDENTIALS-DEV.txt` (file lokal, dev-only). Langkah pertama setelah login:
ganti password (Portal → Profil → Keamanan Akun) dan **hapus file kredensial**.

## Data Demo Pengembangan (fiktif)
Seed membuat: struktur organisasi contoh (Pusat → 2 Wilayah → 2 Daerah → 2 Cabang → 3 Ranting),
6 anggota + KTA aktif, 4 permohonan pada berbagai status, 3 berita, 2 agenda, pengumuman.
Seluruh nama adalah **identitas fiktif** untuk pengujian — hapus/bersihkan sebelum data resmi.

## Uji Cepat Fungsional
```bash
# halaman publik
curl -s http://localhost:3000/ | grep -o "Ikatan Persaudaraan Haji Indonesia" | head -1
# verifikasi (ambil token dari DB)
npm run db:seed --silent   # (contoh) lihat README bagian verifikasi
```
Skenario lengkap (23 uji): login/RBAC/workflow/KTA/verifikasi — lihat catatan pengujian pada laporan proyek.

## Build Produksi
```bash
npm run build && npm start   # port 3000
```

## Masalah Umum
| Gejala | Solusi |
|---|---|
| `better-sqlite3` error saat `require` | `npm rebuild better-sqlite3` (build script belum disetujui) |
| Login gagal padahal password benar | Database di-reset saat server berjalan → **restart server** (koneksi DB lama masih memegang file) |
| QR kartu tidak tampil | `SESSION_SECRET` berubah setelah kartu diterbitkan → minta admin menerbitkan ulang kartu |
| Port 3000 terpakai | Hentikan proses lain di port tersebut; aplikasi wajib di port 3000 |
