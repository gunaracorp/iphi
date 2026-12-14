<div align="center">

<!-- HEADER ANIMASI -->
<img src="https://capsule-render.vercel.app/api?type=waving&height=220&color=0:065F46,50:0E9F6E,100:34D399&section=header&text=SIPHI&fontSize=88&fontColor=ffffff&desc=IPHI%20Digital%20Ecosystem%20%E2%80%94%20Portal%20Keanggotaan%20Ikatan%20Persaudaraan%20Haji%20Indonesia&descSize=18&descY=72&animation=fadeIn" width="100%" alt="SIPHI — IPHI Digital Ecosystem"/>

<!-- TYPING ANIMASI -->
<a href="https://siphi-iphi-3fbu.zai-ai.site">
  <img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=600&size=22&pause=1200&color=0E9F6E&center=true&vCenter=true&multiline=true&repeat=true&width=820&height=110&lines=Sistem+Informasi+dan+Keanggotaan+IPHI;Kartu+Tanda+Anggota+Digital+dengan+QR;Verifikasi+Publik+24%2F7;Asosiasi+Haji+Terlama+di+Indonesia+%E2%80%94+sejak+1990" alt="SIPHI dalam satu kalimat"/>
</a>

<!-- BADGES -->
<p>
  <a href="https://siphi-iphi-3fbu.zai-ai.site"><img src="https://img.shields.io/badge/Status-Live_Production-10B981?style=for-the-badge&logo=safari&logoColor=white" alt="Status Live"/></a>
  <a href="https://nextjs.org"><img src="https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=next.js&logoColor=white" alt="Next.js 16"/></a>
  <a href="https://react.dev"><img src="https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React 19"/></a>
  <a href="https://www.typescriptlang.org"><img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript 5"/></a>
  <a href="https://tailwindcss.com"><img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4"/></a>
  <a href="https://www.sqlite.org"><img src="https://img.shields.io/badge/SQLite-WAL-003B57?style=for-the-badge&logo=sqlite&logoColor=white" alt="SQLite WAL"/></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/badge/Node.js-24-339933?style=for-the-badge&logo=node.js&logoColor=white" alt="Node.js 24"/></a>
</p>

**Portal keanggotaan resmi digital untuk Ikatan Persaudaraan Haji Indonesia (IPHI) — asosiasi haji terlama di Indonesia, berdiri 20–22 Maret 1990 (Muktamar I, Jakarta).**

[ Buka Portal Live ](https://siphi-iphi-3fbu.zai-ai.site) · [ Verifikasi KTA ](https://siphi-iphi-3fbu.zai-ai.site/verifikasi) · [ Panduan Instalasi ](docs/INSTALLATION.md) · [ Arsitektur ](docs/ARCHITECTURE.md)

</div>

---

## Tentang Proyek

**SIPHI** (Sistem Informasi dan Keanggotaan IPHI) adalah ekosistem digital yang menggabungkan tiga pilar: **keanggotaan** (pendaftaran, verifikasi, KTA digital dengan kode QR), **organisasi** (struktur pengurus, SK, CMS berita/agenda), dan **teknologi** (Next.js 16 App Router + SQLite WAL, siap migrasi PostgreSQL).

Sistem ini sudah berjalan di produksi dengan **data resmi IPHI hasil riset sumber publik terverifikasi** — logo resmi terdaftar Kemenkumham (IDM000993315), sekretariat Gedung Persaudaraan Haji Matraman Jakarta Timur, serta susunan Pengurus Pusat masa bakti 2026–2031.

| Fakta Organisasi | Nilai |
| --- | --- |
| Nama resmi | Ikatan Persaudaraan Haji Indonesia (IPHI) |
| Berdiri | 20–22 Maret 1990 (Muktamar I, Jakarta) — asosiasi haji terlama di Indonesia |
| Ketua Umum pertama | Dr. H. Sulastomo (dua periode) |
| Ketua Umum 2026–2031 | Mayjen TNI (Pur) Dr. H. Ahmad Yani Basuki, M.Si. |
| Sekretaris Jenderal | Abidinsyah Siregar |
| Masa bakti berjalan | Muktamar VIII, 20 September 2026, Jakarta |
| Sekretariat | Gedung Persaudaraan Haji, Jl. Tegalan No. 1, Matraman, Jakarta Timur 13140 |
| Telepon | (021) 8576645 |
| Surel | ppiphi@yahoo.co.id |

---

## Tangkapan Layar

<table>
  <tr>
    <td width="50%" align="center"><strong>Halaman Utama — logo resmi & hero</strong><br/><img src="docs/screenshots/home.png" width="100%" alt="Halaman utama SIPHI"/></td>
    <td width="50%" align="center"><strong>Pengurus & Struktur Organisasi</strong><br/><img src="docs/screenshots/pengurus.png" width="100%" alt="Halaman pengurus"/></td>
  </tr>
  <tr>
    <td width="50%" align="center"><strong>Verifikasi KTA Publik</strong><br/><img src="docs/screenshots/verifikasi.png" width="100%" alt="Halaman verifikasi KTA"/></td>
    <td width="50%" align="center"><strong>Kontak & Bantuan</strong><br/><img src="docs/screenshots/kontak.png" width="100%" alt="Halaman kontak"/></td>
  </tr>
</table>

---

## Fitur Unggulan

<table>
<tr><td width="50%" valign="top">

### Keanggotaan
- Pendaftaran online dengan kode registrasi otomatis (`/daftar`)
- Pelacakan status pendaftaran publik (`/tracking/[reg]`)
- Verifikasi pendaftaran oleh admin sebelum diangkat jadi anggota
- Nomor anggota & KTA digenerate otomatis saat persetujuan
- Kartu Tanda Anggota digital: PNG + PDF, logo resmi, **QR unik per anggota**

### Verifikasi Publik
- Halaman `/verifikasi` — siapa pun bisa memindai QR KTA
- Hasil verifikasi menyebut status anggota & masa berlaku
- Rate-limit per IP untuk mencegah penyalahgunaan
- Jejak audit penuh atas setiap akses sensitif

</td><td width="50%" valign="top">

### Organisasi & CMS
- Struktur pengurus hierarkis (Pengurus Pusat → Wilayah → Daerah)
- Unggah dokumen SK resmi pengurus (PDF/gambar, tervalidasi)
- CMS lengkap: berita & pengumuman, agenda/kegiatan, DAN **editor halaman statis** (Profil, Sejarah, Visi & Misi, FAQ, Kebijakan Privasi, Ketentuan) langsung dari dashboard admin
- Pengaturan organisasi: logo resmi, kontak sekretariat, masa bakti
- Log audit dengan pencatatan aktor, entitas, dan IP

### Keamanan Berlapis
- RBAC multi-peran dengan matriks izin eksplisit ([RBAC-MATRIX.md](docs/RBAC-MATRIX.md))
- Enkripsi at-rest: kunci diturunkan dari `SESSION_SECRET` via scrypt
- Validasi magic bytes (bukan ekstensi) untuk semua unggahan
- Re-encode sharp: strip EXIF/GPS, batasi dimensi & ukuran
- Header keamanan: `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy, Permissions-Policy

</td></tr>
</table>

---

## Arsitektur

```mermaid
flowchart LR
    subgraph Klien["Peramban"]
        P["Halaman Publik<br/>profil · pengurus · berita"]
        A["Portal Anggota<br/>KTA · iuran · kegiatan"]
        M["Dashboard Admin<br/>verifikasi · CMS · audit"]
    end

    subgraph App["Next.js 16 — App Router"]
        RSC["React Server Components"]
        API["Route Handlers /api"]
    end

    subgraph Data["Lapisan Data"]
        DB[("SQLite WAL<br/>better-sqlite3")]
        FS[("Storage Privat<br/>foto · SK · logo")]
    end

    KTA["Render KTA<br/>SVG + sharp + pdf-lib"]
    QR["QR & Barcode<br/>qrcode + bwip-js"]

    P --> RSC
    A --> RSC
    A --> API
    M --> API
    RSC --> DB
    API --> DB
    API --> FS
    API --> KTA
    KTA --> QR
```

**Alur KTA digital:** admin menyetujui pendaftaran → sistem membuat `anggota` + nomor KTA → kartu dirender dari template SVG dengan logo resmi (data-URI) dan QR unik → ekspor PNG/PDF → publik memverifikasi lewat QR ke `/verifikasi`.

---

## Teknologi

| Lapisan | Teknologi | Peran |
| --- | --- | --- |
| Framework | Next.js 16 (App Router, standalone output) | SSR + API dalam satu runtime |
| UI | React 19, Tailwind CSS 4, lucide-react | Antarmuka responsif |
| Bahasa | TypeScript 5 (strict) | Keamanan tipe penuh |
| Database | SQLite (better-sqlite3, journal WAL) | Skema SQL standar, siap ke PostgreSQL |
| Gambar | sharp | Re-encode aman, strip metadata, kompresi |
| Kartu | SVG + pdf-lib, qrcode + bwip-js | KTA PNG/PDF + QR + barcode |
| Validasi | zod | Validasi input di seluruh API |
| Monitoring | Sentry 11 (auto-setup integrasi Vercel) | Error server & browser + source map |
| Data produksi | **Prisma 8** berbasis kontrak + Prisma Postgres (kontrak 45 tabel di-commit) | Jalur cutover PostgreSQL Vercel |
| Deployment | ZCode Sites (live) & Vercel (integrasi 2 marketplace) | Health check `GET /` 200 |

---

## Mulai Cepat

```bash
# 1. Kloning & dependensi
git clone https://github.com/gunaracorp/iphi.git
cd iphi
npm install

# 2. Konfigurasi lingkungan
cp .env.example .env
# Isi SESSION_SECRET (wajib):
# node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"

# 3. Basis data: migrasi + seed dasar
npm run db:setup

# 4. Data resmi IPHI: logo, pengurus, CMS, jejak audit sumber
node scripts/apply-official-data.mjs

# 5. Uji end-to-end alur inti (daftar+foto → approve → KTA terbit)
BASE_URL=http://localhost:3000 ADMIN_EMAIL=<email> ADMIN_PASSWORD=<sandi> \
  node scripts/e2e-registration-kta.mjs

# 6. Jalankan
npm run dev          # http://localhost:3000
npm run build && npm start   # mode produksi
```

> Akun awal dibuat oleh proses seed dan tercatat di `docs/INITIAL-CREDENTIALS-DEV.txt` (file ini **tidak** ikut repository — dihasilkan lokal saat seed).

---

## Struktur Proyek

```text
iphi/
├── assets/brand/            # Logo resmi IPHI (PNG transparan hasil olahan)
├── database/                # Skema SQL + berkas migrasi
├── docs/                    # Panduan lengkap + tangkapan layar
│   ├── ARCHITECTURE.md      #   Arsitektur & keputusan desain
│   ├── API.md               #   Referensi API
│   ├── ERD.md               #   Diagram relasi basis data
│   ├── RBAC-MATRIX.md       #   Matriks peran & izin
│   ├── SECURITY-PRIVACY.md  #   Keamanan & privasi
│   ├── DEPLOYMENT.md        #   Panduan deployment
│   ├── BACKUP-GUIDE.md      #   Prosedur cadangan
│   └── ADMIN-GUIDE.md       #   Panduan operator/admin
├── scripts/                 # Migrasi, seed, normalisasi, data resmi
└── src/
    ├── app/                 # App Router: (public), portal, admin, /api
    ├── features/            # Logika domain: anggota, KTA, file, CMS, audit
    └── lib/                 # db, sesi, keamanan, util
```

---

## Ringkasan API

| Endpoint | Metode | Akses | Fungsi |
| --- | --- | --- | --- |
| `/api/public/logo` | GET | publik | Logo resmi organisasi (PNG) |
| `/api/register/org-units` | GET | publik | Daftar unit organisasi untuk formulir |
| `/api/register/submit` | POST | publik | Kirim pendaftaran anggota baru |
| `/api/kta/png` · `/api/kta/pdf` | GET | anggota/admin | Kartu Tanda Anggota PNG/PDF |
| `/api/files/[id]` | GET | per peran | Berkas privat dengan otorisasi |
| `/verify/[token]` | GET | publik | Verifikasi QR KTA |
| `/tracking/[reg]` | GET | publik | Lacak status pendaftaran |

Dokumentasi lengkap: [docs/API.md](docs/API.md).

---

## Data Resmi & Sumber Riset

Data organisasi di atas diisi dari **enam sumber publik terverifikasi**, tercatat permanen di `audit_logs`:

| # | Sumber | Temuan |
| --- | --- | --- |
| 1 | ihram.republika.co.id | Merek & logo IPHI terdaftar Kemenkumham, IDM000993315 (1 September 2022) |
| 2 | repository.umj.ac.id (SK PW IPHI Jateng) | Letterhead: Gedung Persaudaraan Haji, Jl. Tegalan No. 1 Matraman, Jakarta Timur 13140; Telp/Fax (021) 8576645 |
| 3 | repository.radenintan.ac.id (SK PW IPHI Lampung) | Surel resmi ppiphi@yahoo.co.id / ppiphi2@gmail.com |
| 4 | hajinews.co.id | AD/ART: Muktamar 22–24 Sya'ban 1410 H / 20–22 Maret 1990; Ketua Umum Ahmad Yani Basuki |
| 5 | khazanah.republika.co.id | Muktamar VIII 20 September 2026 Jakarta; masa bakti 2026–2031; formatur Abidinsyah Siregar dkk |
| 6 | kemenag.go.id | Dr. H. Sulastomo, Ketua Umum pertama (dua periode) |

> Item yang **sengaja dikosongkan** menunggu keputusan pengurus: nomor SK resmi Pengurus Pusat, nama Bendahara Umum, dan kebijakan masa berlaku KTA. Sistem tidak mengarang data — hanya menunggu dokumen resmi.

---

## Deployment

### ZCode Sites — live production
Portal live berjalan di [ZCode Sites](https://siphi-iphi-3fbu.zai-ai.site) dengan pola self-host standar Next.js:

- `output: "standalone"` — `.next/standalone` berisi `server.js` + `node_modules` hasil trace
- `DATABASE_PATH` & `STORAGE_DIR` diarahkan ke `$DATA_DIR` (volume sementara per-instance)
- Seed basis data + logo di-boot otomatis pada start pertama
- `SESSION_SECRET` digenerate saat runtime, tidak pernah ikut paket
- Health check: `GET /` harus menjawab 200 dalam 90 detik

Untuk produksi permanen (VPS/Docker), ikuti [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) dan migrasi ke PostgreSQL sesuai [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

### Vercel — dengan Sentry & Prisma auto-setup
Repositori ini siap deploy ke Vercel dengan **dua integrasi marketplace**: **Sentry** (monitoring) dan **Prisma Postgres** (database managed) — keduanya auto-membuat akun dan menyuntikkan env var saat deploy, tanpa konfigurasi manual.

- `src/instrumentation.ts` + `src/instrumentation-client.ts` — init Sentry otomatis saat env tersedia (no-op tanpa DSN)
- `next.config.ts` — `withSentryConfig` untuk source map & release
- `prisma/schema.prisma` — kontrak data **45 tabel** hasil mirror dari skema SQLite hidup (generator: `scripts/generate-prisma-schema.mjs`)
- `prisma/schema.json` + `prisma/schema.d.ts` — kontrak ter-emit (`npm run prisma:emit`), di-commit setara package-lock
- `src/lib/prisma.ts` — klien **Prisma 8** berbasis kontrak (`@prisma/orm-sqlite`, nol generate)
- `vercel.json` — build `next build` murni; Prisma 8 tak butuh langkah generate saat build
- **Bootstrap otomatis** — di Vercel, database SQLite dibuat di `/tmp/siphi/` pada
  cold start pertama: migrasi tersemat (`src/generated/migrations.generated.ts`,
  generator `npm run migrations:embed`) + seed data awal (`scripts/lib/seed-core.mjs`,
  satu sumber dengan `npm run db:seed`). Situs langsung hidup dengan data demo —
  tidak ada halaman error "database tidak siap". Login awal via
  `SEED_ADMIN_PASSWORD` (atau ambil password acak dari Runtime Logs).

Panduan langkah demi langkah: **[docs/VERCEL-DEPLOY.md](docs/VERCEL-DEPLOY.md)**.

---

## Peta Jalan

| Tahap | Ruang Lingkup | Status |
| --- | --- | --- |
| 1–3 | Fondasi, keanggotaan, KTA digital + QR | Selesai |
| 4 | Data resmi IPHI + logo + CMS + audit sumber | Selesai |
| 4.5 | CMS editor halaman statis + uji E2E otomatis + Sentry + Prisma | Selesai |
| 5 | Modul keuangan & iuran; kegiatan + QR check-in | Siap dibangun (tabel dasar tersedia) |
| 6 | Hardening produksi: CSP ketat + nonce, cutover Prisma Postgres | Direncanakan |
| 7 | Integrasi WhatsApp/OTP & payment gateway | Menunggu kontrak resmi |

---

## Animasi Kontributor

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/snake/github-contribution-grid-snake-dark.svg" />
  <img src="assets/snake/github-contribution-grid-snake.svg" width="100%" alt="Animasi ular kontribusi"/>
</picture>

*(Dihasilkan otomatis oleh GitHub Actions setiap push ke `main` — lihat `.github/workflows/snake.yml`.)*

---

<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&height=140&color=0:065F46,50:0E9F6E,100:34D399&section=footer" width="100%" alt="footer"/>

**SIPHI — IPHI Digital Ecosystem**

Dirangkai untuk Ikatan Persaudaraan Haji Indonesia · Gunara Corp

© 2026 — Hak cipta dilindungi. Lisensi resmi mengikuti keputusan pengurus IPHI.

</div>
