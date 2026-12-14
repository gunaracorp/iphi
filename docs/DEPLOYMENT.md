# DEPLOYMENT PRODUKSI — SIPHI

> Prinsip Bagian O.22: jangan klaim deployment sukses bila belum dilakukan. Dokumen ini adalah
> panduan; eksekusi dilakukan tim infrastruktur IPHI pada server/domain resmi.

## 1. Pilihan Arsitektur Produksi

| Komponen | Rekomendasi | Catatan |
|---|---|---|
| Aplikasi | Node.js 22+ / Docker di VPS Indonesia | Data di Indonesia (pendekatan kedudukan data PDP) |
| Database | **PostgreSQL 16** | Wajib produksi (lihat migrasi di bawah) |
| Object storage | Bucket privat (S3-kompatibel) | Foto/dokumen; signed URL berotorisasi |
| HTTPS | Nginx/Caddy/Traefik + Let's Encrypt | Wajib; HSTS |
| Domain | domain resmi IPHI | Set `APP_URL` |
| Backup | pg_dump harian + snapshot storage | Lihat BACKUP-GUIDE.md |
| Monitoring | Uptime + log terpusat + APM | Tahap 8 |

## 2. Migrasi SQLite → PostgreSQL

Skema ditulis SQL-standar. Penyesuaian minor:

1. Ganti `datetime('now')` → `now()`, `strftime` → fungsi PG setara.
2. `INTEGER PRIMARY KEY AUTOINCREMENT` → `BIGSERIAL PRIMARY KEY`.
3. Partial unique index & `WITH RECURSIVE` & `ON CONFLICT ... DO UPDATE` → didukung PostgreSQL as-is.
4. Jalankan 4 file `database/migrations/*.sql` berurutan; catat ke `schema_migrations`.
5. Ganti driver: buat `lib/db.ts` versi `pg` (API tetap: query parameterized), atau
   adopsi Prisma dengan schema hasil reverse-engineer ERD (`docs/ERD.md`).
6. `better-sqlite3` transaksi → gunakan transaksi `pg` (BEGIN/COMMIT) di titik yang sama
   (penomoran nasional, approval, aksi kartu).

## 3. Environment Produksi (contoh)

```
NODE_ENV=production
APP_URL=https://domain-iphi.id
SESSION_SECRET=<64+ karakter acak, disimpan di secret manager>
DATABASE_URL=postgresql://siphi_user:***@db.internal:5432/siphi
STORAGE_DIR=/var/lib/siphi/uploads     # atau bucket URI
PHOTO_MAX_BYTES=2097152
VERIFY_RATE_PER_HOUR=30
```

**Jangan** memasukkan secret ke repository. Hapus `docs/INITIAL-CREDENTIALS-DEV.txt`.

## 4. Langkah Go-Live (Checklist)

- [ ] Server + PostgreSQL + backup otomatis terpasang di Indonesia
- [ ] Domain + HTTPS aktif (HSTS), redirect HTTP→HTTPS
- [ ] Migrasi skema + seed **data awal resmi** (tanpa data demo fiktif)
- [ ] Buat akun admin pusat dengan password kuat (bukan seed acak dev)
- [ ] Ganti semua password awal; hapus kredensial dev
- [ ] Isi Pengaturan Sistem: format nomor anggota final, kontak sekretariat, kebijakan
      masa berlaku kartu (setelah disahkan pengurus)
- [ ] Unggah logo resmi IPHI & sesuaikan identitas visual (saat ini placeholder jelas-marked)
- [ ] Uji pemulihan backup (restore ke staging)
- [ ] Uji verifikasi QR end-to-end dari kartu pertama yang diterbitkan
- [ ] Registrasi PSE Lingkup Privat & tinjauan PDP selesai
- [ ] Monitoring + alert aktif; audit log berjalan

## 5. Pembaruan Aplikasi

```bash
git pull            # atau pipeline CI/CD
npm ci --omit=dev
npm run build
npm run db:migrate  # migrasi idempoten aman
systemctl restart siphi
```

## 6. Skala Nasional
- Single instance menangani ribuan anggota; untuk skala provinsi-nasional gunakan 2+ instance
  behind load balancer → wajib: sesi di DB (sudah), rate-limit Redis, PostgreSQL.
- Index tersedia pada kolom filter utama (status, org, waktu); tambahkan index sesi pola query
  aktual dari `pg_stat_statements`.
