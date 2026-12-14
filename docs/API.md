# DOKUMENTASI API — SIPHI

Semua endpoint JSON: `Content-Type: application/json`.
Autentikasi via cookie sesi `siphi_session` (httpOnly) setelah login.
Mutasi memeriksa `Origin` (anti-CSRF). Kesalahan: `{ "ok": false, "error": "pesan" }`.
Rate limit per IP berlaku pada endpoint sensitif (429 bila terlampaui).

## Publik

| Metode | Path | Keterangan | Otorisasi |
|---|---|---|---|
| POST | `/api/auth/login` | `{identifier, password}` → `{ok, user, redirect}` + Set-Cookie. Redirect: `/admin` (pengurus) / `/portal` (anggota) | rate 10/10mnt + lock akun |
| POST | `/api/auth/logout` | Hapus sesi | sesi aktif |
| GET | `/api/register/org-units` | Daftar unit aktif untuk wizard | publik |
| POST | `/api/register/check-duplicate` | `{fullName, phone, orgUnitId}` → `{possibleDuplicate}` — **tanpa identitas** | rate 20/jam |
| POST | `/api/register/submit` | Payload wizard lengkap (+`photoDataUrl` opsional, +`createAccount/password`) → `{registrationNumber, trackingUrl, duplicateFlagged, accountCreated}` | rate 8/jam, zod ketat |
| POST | `/api/contact` | Tiket helpdesk → `{ticketNumber}` (TGT-YYYY-NNNNNN) | rate 5/jam |
| GET | `/verify/{token}` | Halaman verifikasi QR (HTML) — hash lookup, info minimum | rate sesuai pengaturan |

## Anggota (sesi pemilik data)

| Metode | Path | Keterangan |
|---|---|---|
| POST | `/api/portal/change-password` | `{currentPassword, newPassword}` — rate 5/15mnt |
| GET | `/api/kta/pdf/{memberUuid}` | PDF print-ready 2 halaman (ID-1) |
| GET | `/api/kta/png/{memberUuid}?side=front\|back` | PNG kartu |
| GET | `/api/files/{id}` | Foto privat (pemilik, atau admin `photo.view` dalam scope) |

## Admin (permission + scope organisasi — diperiksa server)

| Metode | Path | Permission | Keterangan |
|---|---|---|---|
| POST | `/api/admin/applications/{id}/action` | sesuai aksi | `{action: mulai_periksa\|minta_koreksi\|tolak\|setujui, notes}` — setujui menerbitkan nomor nasional + KTA + QR otomatis; respons memuat `memberNumber` |
| POST | `/api/admin/members/{id}/card` | card.reissue/revoke/suspend | `{action: reissue\|revoke\|suspend\|activate, reason}` |
| POST | `/api/admin/members/{id}/transfer` | member.transfer | `{targetOrgUnitId, note}` — nomor anggota tetap |
| POST | `/api/admin/settings` | settings.manage | `{settings: {key: value}}` — whitelist key |
| POST | `/api/admin/news` | news.manage | `{title, excerpt, content, category, publish}` |
| POST | `/api/admin/officers` | org.manage + scope | Tambah pengurus: `{organization_id, name, position, position_order?, phone?, sk_number?, sk_date?, start_date?, end_date?, note?, member_id?}` |
| POST | `/api/admin/officers/{id}/action` | org.manage + scope | `{action: ubah\|nonaktifkan\|aktifkan\|hapus, ...field}` — nonaktifkan = akhir masa bakti (riwayat tersimpan) |
| POST | `/api/admin/officers/{id}/sk` | org.manage + scope | Unggah dokumen SK (multipart `file`, PDF/JPG/PNG maks 5 MB, privat) |
| GET | `/api/admin/officers/{id}/sk` | org.manage + scope | Unduh dokumen SK (inline) |
| POST | `/api/admin/organizations` | org.manage + scope induk | Pembentukan unit baru: `{parent_id, code, name, address?, work_area?, phone?, email?, sk_number?, sk_date?, tenure_start?, tenure_end?}` |
| POST | `/api/admin/organizations/{id}/action` | org.manage + scope | `{action: ubah\|aktifkan\|nonaktifkan}` — penonaktifan diblok bila ada unit anak aktif/anggota aktif |
| POST | `/api/admin/organization/logo` | settings.manage | Unggah logo resmi organisasi (multipart `file` JPEG/PNG/WEBP → PNG maks 512px, aset publik) |
| DELETE | `/api/admin/organization/logo` | settings.manage | Hapus logo resmi (kembali ke placeholder) |
| GET | `/api/public/logo` | publik | Menyajikan logo resmi (satu-satunya file publik dinamis); 404 bila belum diunggah |

## Tahap 5 — Keuangan/Iuran

| Metode | Path | Permission | Keterangan |
|---|---|---|---|
| POST | `/api/admin/dues` | finance.manage + scope | Jenis iuran baru: `{code, name, amount, period: tahunan\|periodik\|sekali, organization_id?}` — selalu **nonaktif** awal (aktivasi = pengesahan pengurus) |
| POST | `/api/admin/dues/{id}/action` | finance.manage | `{action: ubah\|aktifkan\|nonaktifkan}` |
| POST | `/api/admin/invoices` | finance.manage | Terbitkan tagihan massal anggota aktif dalam scope: `{dues_configuration_id, period_label, due_date?}` → `{created, skipped, totalAmount}`; dedup per jenis+periode; nomor `INV-YYYY-NNNNNN` |
| POST | `/api/admin/payments` | finance.manage | Catat pembayaran tagihan: `{invoice_id, method: transfer_manual\|tunai\|gateway\|lainnya, amount?}` — nominal wajib = tagihan; status `menunggu_verifikasi` |
| POST | `/api/admin/payments/{id}/action` | finance.manage | `{action: verifikasi\|tolak, reason?}` — verifikasi menerbitkan kuitansi `RCP-YYYY-NNNNNN`, melunasi tagihan, dan membuat transaksi kas `TRX-YYYY-NNNNNN` otomatis |
| POST | `/api/admin/transactions` | finance.manage + scope | Buku kas manual: `{type: penerimaan\|pengeluaran, category, amount, transaction_date, note?}` |

## Tahap 5 — Kegiatan & QR Check-in

| Metode | Path | Permission | Keterangan |
|---|---|---|---|
| POST | `/api/admin/events` | event.manage + scope | Kegiatan baru: `{title, description?, location?, start_at, end_at?, quota?, organization_id, is_published}` — langsung status `open` |
| POST | `/api/admin/events/{uuid}/action` | event.manage + scope | `{action: ubah\|buka\|tutup\|selesai\|batal\|publikasikan\|unpublish}` |
| POST | `/api/admin/events/{uuid}/checkin` | event.manage + scope | Check-in peserta: `{qr_token}` (token QR KTA 256-bit, dicocokkan ke hash `qr_tokens`) atau `{member_number}`; walk-in otomatis bila kuota tersedia; satu kehadiran per anggota (409 bila ganda/kuota penuh) |
| POST | `/api/portal/events/register` | sesi anggota | Anggota mendaftar kegiatan sendiri: `{event_uuid}` — kuota dijaga, tanpa duplikasi |
| POST | `/api/portal/events/cancel` | sesi anggota | Batalkan pendaftaran sendiri (tidak bisa setelah check-in) |

## Kode Status
`200` sukses · `201` dibuat · `400` validasi · `401` tanpa sesi · `403` permission/scope/origin ·
`404` tidak ditemukan · `409` konflik (duplikasi akun / sudah terdaftar / sudah check-in / kuota penuh) · `429` rate limit · `500` server.

## Contoh

```bash
# Login (simpan cookie)
curl -c jar.txt -X POST https://host/api/auth/login \
  -H 'Content-Type: application/json' -H 'Origin: https://host' \
  -d '{"identifier":"admin@iphi.id","password":"***"}'

# Setujui permohonan #12 (pengurus berwenang)
curl -b jar.txt -X POST https://host/api/admin/applications/12/action \
  -H 'Content-Type: application/json' -H 'Origin: https://host' \
  -d '{"action":"setujui","notes":"Verifikasi lengkap"}'
# → {"ok":true,"status":"card_issued","memberNumber":"IPHI-2026-000123"}
```
