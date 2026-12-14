# RBAC MATRIX — Peran × Permission (Bagian E)

Prinsip: **otorisasi diperiksa di backend** (API route + server component) — penyembunyian
tombol di frontend hanyalah pengalaman pengguna, bukan keamanan. Scope organisasi = unit
`organization_id` pada `user_roles` **plus seluruh turunannya** di pohon organisasi.

## Daftar Permission (30)

| Kode | Modul | Arti |
|---|---|---|
| dashboard.view | umum | Melihat dashboard sesuai scope |
| settings.manage | pengaturan | Mengubah pengaturan sistem |
| user.manage | keamanan | Mengelola akun & peran |
| audit.view | keamanan | Melihat jejak audit |
| application.view / create / review / correction / approve / reject | keanggotaan | Workflow permohonan |
| member.view / create / update / transfer / archive | keanggotaan | Data anggota |
| photo.view | keanggotaan | Melihat foto anggota sesuai kebijakan |
| card.view / issue / reissue / revoke / suspend | kta | Kelola KTA |
| org.view / org.manage | organisasi | Struktur organisasi |
| news.view / news.manage | konten | CMS berita |
| finance.view / finance.manage | keuangan | Iuran & transaksi |
| event.view / event.manage | kegiatan | Agenda & kehadiran |
| ticket.view / ticket.manage | helpdesk | Tiket bantuan |

## Matriks Peran

| Peran | Scope default | Permission inti |
|---|---|---|
| SUPER ADMIN | Seluruh sistem (NULL) | **Semua** |
| ADMIN PUSAT | Pusat (nasional via root) | Semua operasional + settings.manage |
| OPERATOR PUSAT | Pusat | application.view/create/review/correction, member.view/create/update, card.view, photo.view, dashboard, org.view |
| ADMIN WILAYAH / DAERAH | Unit wilayah/daerah + turunannya | application.* lengkap (termasuk approve/reject), member.view/update/transfer, card.view/issue/reissue/revoke/suspend, org.view/manage, audit.view (wilayah) |
| OPERATOR WILAYAH / DAERAH | Idem | application.view/create/review/correction, member.view, card.view |
| ADMIN / OPERATOR CABANG, RANTING | Unit cabang/ranting | Set serupa dengan cakupan lebih kecil (admin ranting tanpa approve) |
| VERIFIKATOR ANGGOTA | Sesuai penugasan | application.review/correction, member.view, photo.view, card.view |
| PETUGAS KEUANGAN | — | finance.view/manage, member.view |
| AUDITOR | — | audit.view + view-only (dashboard, member, card, org, finance) |
| EVENT MANAGER | — | event.view/manage |
| HELP DESK | — | ticket.view/manage |
| ANGGOTA | data sendiri | Tanpa permission admin; portal anggota milik sendiri saja |
| PUBLIC VISITOR | — | Halaman publik + verifikasi KTA |

## Penegakan di Kode

1. **Server component**: `getAuthContext()` → cek `hasPermission` → kalau tidak, kartu
   "tidak berwenang" atau `notFound()`; data query dibatasi `scopeSqlCondition()`.
2. **API route**: `requireAuth(req, permission)` → `canAccessOrg(ctx, orgId)` → aksi →
   `writeAudit`. Contoh teruji: admin wilayah DKI mencoba memproses permohonan wilayah
   lain → **403**; anggota/admin tanpa izin membuka `/admin` → diblokir.
3. **Anggota**: seluruh endpoint portal hanya mengembalikan data milik sesi sendiri.

## Catatan Keamanan
- MFA administrator: **slot tersedia** (kolom & alur login); aktifkan saat penyedia
  resmi ditetapkan organisasi (Bagian E "bila tersedia").
- `user.manage` (manajemen akun admin lanjutan) disiapkan untuk Tahap 4 — saat ini akun
  admin dikelola terkontrol via seed/admin pusat.
