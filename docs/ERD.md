# ERD — Entity Relationship Diagram SIPHI

39 entitas. Penomoran mengikuti file migrasi:
`001_core.sql`, `002_membership.sql`, `003_cards.sql`, `004_content_finance.sql`,
`005_organization_phase4.sql` (pengurus/SK/masa bakti), `006_finance_events.sql`
(pencacah nomor dokumen + indeks Tahap 5).

## Ringkasan Relasi Inti

```
users 1──n user_roles n──1 roles n──n permissions (role_permissions)
users 1──n sessions
users 1──n notifications
organizations (self-ref parent_id → pohon: pusat→wilayah→daerah→cabang→ranting)
organizations 1──n organization_officers (sk_date, sk_file_id → files, note — migrasi 005;
  riwayat kepengurusan = baris is_active=0 dengan end_date)
users n──n organizations (scope RBAC via user_roles.organization_id)

membership_types 1──n membership_applications n──1 organizations
membership_applications 1──0..1 members  (terbentuk saat approval)
members n──1 organizations (unit; perpindahan TIDAK mengubah identitas)
members 1──n membership_history
members 1──1 membership_cards (kartu aktif; riwayat via status replaced)
membership_cards 1──n qr_tokens  (hash SHA-256 + salinan AES-GCM)
membership_cards 1──n card_issuance_history
files 1──0..1 members (photo_file_id) / membership_applications (photo_file_id)
privacy_consents → users / membership_applications / members
verification_requests (log rate-limit & audit verifikasi QR)

registration_counters / member_number_counters (per tahun, transaksional)

news_articles, content_pages, announcements, events 1──n event_registrations
  ── event_attendance (check-in QR KTA / nomor anggota; walk-in = registrasi otomatis),
  event_photos
dues_configurations (is_active = pengesahan pengurus) 1──n invoices 1──n payments
  1──1 receipts ; financial_transactions (penerimaan/pengeluaran; otomatis saat verifikasi
  + manual; pemisahan pencatat/pemeriksa/penyetuju) ; number_sequences (INV/RCP/TRX per tahun)
social_programs 1──n beneficiaries ; volunteers
document_archives (e-office: surat/SK/notulen; revisi self-ref)
support_tickets 1──n support_ticket_replies
audit_logs, system_settings, geographical_regions
```

## Tabel Inti (kolom kunci)

### users, roles, permissions, user_roles, sessions, audit_logs — 001
- `users`: uuid, email UNQ, phone_normalized UNQ, password_hash (`scrypt$salt$hash`),
  status, must_change_password, failed_login_count, locked_until, soft delete.
- `user_roles`: UNIQUE(user_id, role_id, organization_id) — organization_id NULL = scope nasional.
- `sessions`: token_hash UNQ (SHA-256), expires_at.
- `audit_logs`: actor, action, entity, organization_id, ip, metadata JSON, waktu.

### membership_applications — 002
- registration_number UNQ (`REG-YYYY-NNNNNN`), status CHECK
  (draft/submitted/under_review/need_correction/approved/rejected/card_issued),
  statement_agreed, privacy_consented, reviewed_by/approved_by, member_id, source, ip_created.
- **Tanpa NIK/KK/paspor/agama** (minimisasi data — UU PDP).

### members — 002
- member_number UNQ (`IPHI-YYYY-NNNNNN` dari pengaturan), user_id, org_unit_id,
  photo_file_id, status (aktif/nonaktif/menunggu/ditolak), soft delete.
- Riwayat perpindahan unit: `membership_history` (event_type created/pindah_unit).

### membership_cards, qr_tokens — 003
- `membership_cards`: card_code UNQ, status CHECK
  (pending/active/suspended/expired/revoked/replaced), issued_at, expires_at (NULL =
  kebijakan masa berlaku belum disahkan), replaced_by_card_id.
- Partial unique index: satu kartu aktif per anggota (`WHERE status IN (...)`).
- `qr_tokens`: token_hash UNQ, token_hint (6 akhir), token_encrypted (AES-256-GCM),
  status (active/revoked/expired).
- `verification_requests`: ip, token_preview (4 awal hash), result, waktu — rate limit & audit.

### events, event_registrations, event_attendance — 004 (UI Tahap 5)
- `events`: uuid, title, location, start_at/end_at, quota, status CHECK
  (planned/open/closed/done/cancelled), is_published, organization_id.
- `event_registrations`: UNIQUE(event_id, member_id), status CHECK
  (registered/confirmed/checked_in/cancelled) — pendaftaran mandiri anggota.
- `event_attendance`: satu baris per kehadiran, method (qr/manual); check-in QR
  mencocokkan token KTA ke `qr_tokens.token_hash` (kartu harus aktif).

### dues_configurations, invoices, payments, receipts, financial_transactions, number_sequences — 004+006 (UI Tahap 5)
- `dues_configurations`: code UNQ, amount (rupiah integer), period CHECK
  (tahunan/periodik/sekali), **is_active default 0 — aktivasi = pengesahan pengurus**.
- `invoices`: invoice_number UNQ (`INV-YYYY-NNNNNN`), period_label, due_date,
  status CHECK (open/paid/void/overdue); dedup per (member, config, period).
- `payments`: method CHECK, status CHECK (menunggu_verifikasi/terverifikasi/ditolak);
  verifikasi → invoice paid + kuitansi + transaksi kas otomatis (dalam satu transaksi DB).
- `receipts`: receipt_number UNQ (`RCP-YYYY-NNNNNN`).
- `financial_transactions`: type CHECK (penerimaan/pengeluaran), transaction_number UNQ
  (`TRX-YYYY-NNNNNN`), payment_id (untuk penerimaan iuran otomatis).
- `number_sequences`: pencacah nomor dokumen per (name, year) — pola sama dengan
  member_number_counters.

## Konvensi
- PK INTEGER AUTOINCREMENT + `uuid` (referensi eksternal, mis. URL unduh KTA).
- `created_at`/`updated_at` (UTC). Soft delete untuk data sensitif/penting.
- Semua FK dengan CHECK constraint status (enum di level DB).
- Counter transaksional (INSERT ON CONFLICT DO UPDATE) → nomor bebas duplikasi.

## Migrasi ke PostgreSQL
Tipe `TEXT` → tetap; `INTEGER` → tetap; `datetime('now')` → `now()`;
partial index → didukung; `WITH RECURSIVE` → didukung; `RETURNING` → didukung.
Jalankan 6 file migrasi berurutan pada PostgreSQL setelah penyesuaian minor, lalu
`INSERT INTO schema_migrations` untuk sinkronisasi pelacak.
