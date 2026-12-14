# ARSITEKTUR — SIPHI / IPHI Digital Ecosystem

## 1. Gambaran Umum

```
┌──────────────────────────────────────────────────────────────────┐
│                    PERAMBAN (laptop/tablet/HP)                     │
│   Situs Publik · Portal Anggota · Admin Command Center · PWA-ready │
└───────────────────────────────┬──────────────────────────────────┘
                                │ HTTPS (satu origin, port 3000/443)
┌───────────────────────────────▼──────────────────────────────────┐
│                    NEXT.JS APP ROUTER (Node.js)                    │
│  ┌─────────────┐  ┌──────────────┐  ┌──────────────────────────┐ │
│  │ Server       │  │ API Routes   │  │ Otorisasi (lib/rbac +    │ │
│  │ Components   │  │ (REST JSON)  │  │ api-guard) di SERVER     │ │
│  └──────┬──────┘  └──────┬───────┘  └──────────────────────────┘ │
│  ┌──────▼────────────────▼────────────────────────────────────┐ │
│  │ FEATURES (logika domain terpisah dari UI)                  │ │
│  │ membership · cards · verification · organization · files   │ │
│  │ card-render (SVG→PNG sharp→PDF pdf-lib)                    │ │
│  └──────┬─────────────────────────────────────────────────────┘ │
│  ┌──────▼──────┐  ┌──────────────────┐  ┌─────────────────────┐ │
│  │ lib/db      │  │ lib/security     │  │ lib/audit + rate-   │ │
│  │ (koneksi)   │  │ scrypt/AES/sha   │  │ limit + settings    │ │
│  └──────┬──────┘  └──────────────────┘  └─────────────────────┘ │
└─────────┼────────────────────────────────────────────────────────┘
          │
   ┌──────▼───────┐   ┌──────────────────────────┐
   │ SQLite (dev) │   │ data/uploads (PRIVAT —   │
   │ PostgreSQL   │   │ foto, akses berotorisasi │
   │ (produksi)   │   │ via /api/files/[id])     │
   └──────────────┘   └──────────────────────────┘
```

## 2. Keputusan Teknis & Alasannya (transparan, bukan perubahan diam-diam)

| Keputusan | Alasan | Dampak ke produksi |
|---|---|---|
| Next.js 16 App Router + TS | Sesuai Bagian G spesifikasi; satu runtime untuk UI+API; App Router mendukung server components (data tetap di server) | Hosting Node standar |
| **SQLite (dev) bukan PostgreSQL** | PostgreSQL **tidak tersedia** di environment sandbox ini. Sesuai Bagian G ("jika stack tidak cocok, jelaskan dan pilih alternatif stabil") — inilah penjelasannya | Skema SQL standar; migrasi ke PostgreSQL = ganti driver + konversi tipe (lihat DEPLOYMENT.md). Tabel pelacak `schema_migrations` memudahkan replays |
| better-sqlite3 (sinkron) | Transaksi atomik sederhana → penomoran nasional bebas race condition; tanpa binary eksternal | Ganti dengan `pg`/Prisma saat produksi |
| Session cookie httpOnly + tabel `sessions` (hash-only) | Kontrol penuh, tanpa dependensi pihak ketiga; token 256-bit; pencabutan sesi mudah | Siap multi-instance (session di DB) |
| Token QR: acak 256-bit, DB simpan **SHA-256 + salinan AES-256-GCM** | Hash mencegah pencurian token dari dump DB; salinan terenkripsi hanya untuk render ulang QR oleh pihak berwenang; token dapat dicabut/diterbitkan ulang | Kunci diturunkan dari `SESSION_SECRET` — **jangan ganti secret setelah go-live tanpa reissue kartu** |
| Kartu = template SVG tunggal → PNG (sharp) → PDF (pdf-lib) | Satu sumber desain; QR & Code128 nyata; print-ready ukuran ID-1 | librsvg di server |
| RBAC permission + scope pohon organisasi | Bagian E: otorisasi diperiksa di **backend** (API & server component), bukan sembunyikan tombol | Index `organizations(parent_id)` |
| Rate limit in-memory | Cukup untuk single-instance dev/sandbox; terdokumentasi bahwa produksi multi-instance memakai Redis | Tukar implementasi `checkRateLimit` |
| Tailwind v4 + design token di `globals.css` | Konsisten hijau islami/emas; mudah di-rebrand | — |

## 3. Alur Data Utama

### Pendaftaran → KTA (produk utama)
1. Wizard 7 tahap (client) → `POST /api/register/submit` (zod + rate limit + transaksi).
2. Foto: canvas crop klien → data URL → server **validasi magic bytes** → sharp re-encode
   (strip metadata, 720px) → folder privat → tabel `files`.
3. Duplikasi: HP ternormalisasi + kemiripan nama (Levenshtein) → **penanda untuk pemeriksaan
   manual** (tidak pernah penggabungan otomatis).
4. Operator `mulai_periksa` → pengurus berwenang `setujui` (satu transaksi):
   nomor nasional `member_number_counters` → `members` → kartu aktif + token QR →
   permohonan `card_issued` → notifikasi anggota.
5. QR berisi URL `{APP_URL}/verify/{token}` — verifikasi publik hash-lookup, hanya info minimum.

### Keamanan berlapis pada setiap mutasi
`checkSameOrigin` (anti-CSRF) → `enforceRateLimit` → `requireAuth(permission)` →
`canAccessOrg(scope)` → validasi zod → transaksi DB → `writeAudit`.

## 4. Konfigurasi (`.env`)

Lihat `.env.example`. Nilai yang **sensitif**: `SESSION_SECRET` (kunci sesi + enkripsi token).
Nilai organisasi (format nomor, masa berlaku kartu, kontak sekretariat) diatur lewat
**Admin → Pengaturan Sistem** tanpa menyentuh kode.

## 5. Peta Pengembangan (Tahap 4–8)

| Tahap | Modul | Kesiapan fondasi |
|---|---|---|
| 4 | Organisasi penuh (SK, masa bakti, riwayat pengurus) | Tabel siap: `organization_officers`, kolom tenure/SK |
| 5 | Iuran, pembayaran, kwitansi, kegiatan, QR attendance | Tabel siap: `dues_configurations`, `invoices`, `payments`, `receipts`, `events`, `event_*`; payment gateway = kontrak resmi dahulu |
| 6 | E-office, arsip, program sosial, relawan, helpdesk penuh | Tabel siap: `document_archives`, `social_programs`, `beneficiaries`, `volunteers`, `support_tickets` |
| 7 | Analitik nasional, ekspor PDF/Excel | Agregat scope sudah ada di dashboard |
| 8 | Hardening: CSP nonce, Redis rate-limit, backup teruji, pentest | `docs/SECURITY-PRIVACY.md` § roadmap |
