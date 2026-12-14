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
> SQLite file tidak bertahan di sana. Prisma Postgres + skema lengkap sudah tersedia
> (`prisma/schema.prisma`), dan `src/lib/prisma.ts` sudah terpasang dengan driver
> adapter — pemindahan kueri per modul (`getDb()` → `getPrisma()`) adalah pekerjaan
> bertahap berikutnya. Untuk produksi penuh hari ini, tetap gunakan deploy ZCode Sites.

---

## Langkah deploy (10 menit)

### 1. Import repositori
1. Buka [vercel.com/new](https://vercel.com/new) dan pilih repo `gunaracorp/iphi`.
2. Vercel mendeteksi Next.js otomatis. `vercel.json` sudah memastikan build
   menjalankan `prisma generate && next build`.

### 2. Aktifkan integrasi **Prisma** (database)
- Pada dialog *Deploy → Marketplace/Integrations* (atau tab **Storage**), pilih
  **Prisma — Prisma Postgres** dan klik **Add**.
- Vercel membuat instance + akun/ruang kerja Prisma **otomatis** dan menyuntikkan
  env var `POSTGRES_PRISMA_URL` ke proyek — tanpa konfigurasi manual.
- Buat skema di database (sekali saja, dari mesin lokal atau terminal Vercel):

```bash
npm ci
# salin POSTGRES_PRISMA_URL dari dashboard Vercel (Settings → Environment Variables)
export POSTGRES_PRISMA_URL="prisma+postgres://..."
npx prisma db push        # membuat 45 tabel di Prisma Postgres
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
