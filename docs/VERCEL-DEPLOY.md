# Deploy ke Vercel — dengan Integrasi Sentry & Prisma

Panduan deploy SIPHI ke Vercel dengan **dua integrasi marketplace yang auto-setup**:
**Sentry** (monitoring error) dan **Prisma** (Prisma Postgres — basis data managed).

---

## Ringkasan arsitektur data

| Mode | Database | Status | Keterangan |
| --- | --- | --- | --- |
| Self-host (ZCode Sites/Docker) | SQLite + better-sqlite3 | **Aktif & live** | Cepat, sinkron, cocok monolit |
| Vercel — mode demo | SQLite di `/tmp` (ephemeral) | Berfungsi, data hilang per instance | Hanya untuk melihat-lihat UI |
| Vercel — mode produksi | **Prisma Postgres** (integrasi marketplace) | Skema siap (45 tabel) | Tahap cutover layer kueri bertahap |

> **Jujur & penting:** filesystem Vercel bersifat read-only/ephemeral untuk fungsi.
> SQLite file tidak bertahan di sana. Prisma Postgres + kontrak lengkap sudah
> tersedia (Prisma 8 berbasis kontrak — `prisma/schema.json` di-commit, nol
> generate; klien v8 terpasang di `src/lib/prisma.ts`), pemindahan kueri per
> modul (`getDb()` better-sqlite3 → `getDb()` klien kontrak v8) adalah pekerjaan
> bertahap berikutnya. Untuk produksi penuh hari ini, tetap gunakan deploy ZCode Sites.

---

## Langkah deploy (10 menit)

### 1. Import repositori
1. Buka [vercel.com/new](https://vercel.com/new) dan pilih repo `gunaracorp/iphi`.
2. Vercel mendeteksi Next.js otomatis. `vercel.json` menetapkan `next build` —
   dengan Prisma 8 berbasis kontrak **tidak ada langkah `prisma generate`**:
   kontrak (`prisma/schema.json` + `prisma/schema.d.ts`) ikut repo, klien
   runtime membacanya saat boot. Build lebih cepat dan deterministik.

### 2. Aktifkan integrasi **Prisma** (database)
- Pada dialog *Deploy → Marketplace/Integrations* (atau tab **Storage**), pilih
  **Prisma — Prisma Postgres** dan klik **Add**.
- Vercel membuat instance + akun/ruang kerja Prisma **otomatis** dan menyuntikkan
  env var `POSTGRES_PRISMA_URL` ke proyek — tanpa konfigurasi manual.
- Buat skema di database (sekali saja, dari mesin lokal atau terminal Vercel).
  Prisma 8 memakai `db init` (aditif + menandatangani database dengan kontrak):

```bash
npm ci
# tukar ke paket Postgres v8 (sekali saja — tambah devDependency):
npm i -D @prisma/orm-postgres@8.0.0-rc.28 pg && npm i @prisma/orm-postgres@8.0.0-rc.28
# di prisma.config.ts & src/lib/prisma.ts ganti import orm-sqlite -> orm-postgres
#   config: defineConfig dari '@prisma/orm-postgres/config' (+ capabilities postgres18)
#   runtime: postgres({ contract, url: POSTGRES_PRISMA_URL })
# salin POSTGRES_PRISMA_URL dari dashboard Vercel (Settings → Environment Variables)
export POSTGRES_PRISMA_URL="prisma+postgres://..."
npx prisma contract emit    # samakan kontrak (opsional, file sudah di-commit)
npx prisma db init          # membuat 45 tabel di Prisma Postgres + tanda tangan kontrak
```

> Bila hanya ingin **mode demo** tanpa database: lewati langkah ini dan set
> `DATABASE_PATH=/tmp/siphi.db` (data hilang saat instance hangus — cukup untuk
> mencoba UI).

### 3. Aktifkan integrasi **Sentry** (monitoring)
- Pada dialog integrasi yang sama (atau [vercel.com/integrations/sentry](https://vercel.com/integrations/sentry)),
  pilih **Sentry — Sentry.io** dan klik **Add**.
- Vercel otomatis membuat proyek di sentry.io, menyuntikkan
  `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT`, dan (untuk source map)
  `SENTRY_AUTH_TOKEN`.
- Kode sudah siap menerima semua variabel itu:
  - `next.config.ts` membungkus build dengan `withSentryConfig` (upload source map saat `SENTRY_AUTH_TOKEN` ada),
  - `src/instrumentation.ts` (server) + `src/instrumentation-client.ts` (browser) melakukan init otomatis,
  - error Server Actions ditangkap lewat `onRequestError`.
- Tanpa env tersebut, seluruh instruksi Sentry menjadi no-op — build tetap hijau.

### 4. Environment variables tambahan (Settings → Environment Variables)

| Variabel | Wajib? | Nilai |
| --- | --- | --- |
| `POSTGRES_PRISMA_URL` | otomatis (integrasi Prisma) | jangan isi manual |
| `NEXT_PUBLIC_SENTRY_DSN` dst. | otomatis (integrasi Sentry) | jangan isi manual |
| `SESSION_SECRET` | **ya** | `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| `DATABASE_PATH` | mode demo saja | `/tmp/siphi.db` |
| `STORAGE_DIR` | mode demo saja | `/tmp/siphi-uploads` |
| `SENTRY_ENVIRONMENT` | opsional | `production` |

### 5. Deploy
Klik **Deploy**. Health check: `GET /` harus 200. Setelah live, uji cepat:

```bash
curl -o /dev/null -w "%{http_code}\n" https://<domain-anda>.vercel.app/
curl -o /dev/null -w "%{http_code}\n" https://<domain-anda>.vercel.app/api/public/logo
```

---

## Batasan di Vercel (sebelum cutover Prisma selesai)

| Fitur | Status di Vercel | Sebab | Solusi |
| --- | --- | --- | --- |
| Halaman publik, CMS, admin UI | Berfungsi | — | — |
| Data (anggota, KTA, iuran) | Mode demo: ephemeral | fs Vercel | Cutover Prisma Postgres |
| Foto/KTA render | Berfungsi (sharp) | — | Uploads di `/tmp` tak bertahan |
| Upload dokumen SK | Sementara | fs Vercel | Vercel Blob / S3 pada fase cutover |

## Keamanan

- `.env` tidak pernah di-commit; semua nilai lewat Environment Variables Vercel.
- Kredensial dev hasil seed tidak ada di repositori (`docs/INITIAL-CREDENTIALS-DEV.txt` dibuat lokal oleh `db:seed`).
- Gunakan password superadmin kuat dan ganti segera setelah login pertama di instance produksi.
