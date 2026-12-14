# KEAMANAN & PERLINDUNGAN DATA — SIPHI

## 1. Kontrol Keamanan Terimplementasi (Bagian H)

| # | Kontrol | Implementasi |
|---|---|---|
| 1 | HTTPS | Wajib di produksi (reverse proxy/CDN); cookie `secure` otomatis saat NODE_ENV=production |
| 2 | Autentikasi aman | Session token 256-bit, DB simpan hash; cookie httpOnly SameSite=Lax |
| 3 | MFA administrator | Slot siap (Bagian E "bila tersedia") — aktifkan saat penyedia ditetapkan |
| 4 | Role-based access | 17 peran, 30 permission, matriks `role_permissions` |
| 5 | Row-level isolation | Scope pohon organisasi + `scopeSqlCondition` di setiap query admin |
| 6 | Server-side authorization | Semua API & halaman; frontend tidak pernah dipercaya |
| 7 | Input validation | Zod di semua endpoint mutasi + panjang/tipe/enum |
| 8 | SQL injection | Prepared statements 100% (better-sqlite3) |
| 9 | XSS | React escaping; render markdown CMS via elemen React (tanpa dangerouslySetInnerHTML); kartu SVG escape XML |
| 10 | CSRF | SameSite=Lax + `checkSameOrigin` (Origin vs Host) pada semua mutasi |
| 11 | Rate limiting | Login 10/10mnt/IP; verifikasi QR configurable/jam; register 8/jam; kontak 5/jam |
| 12–13 | Secure upload | Magic bytes check + sharp re-encode (strip EXIF/GPS), batas ukuran configurable |
| 14 | Brute force | Kunci akun 15 menit setelah 5 gagal + rate limit IP + audit |
| 15 | Session management | Kedaluwarsa 7 hari; hash-only; logout menghapus baris |
| 16 | Audit logs | Login, workflow permohonan, aksi kartu, transfer, settings, pendaftaran |
| 17–18 | Backup & recovery | Lihat BACKUP-GUIDE.md; uji pemulihan wajib sebelum go-live |
| 19–20 | Secret management | `.env` (git-ignored); tanpa secret di source; `docs/INITIAL-CREDENTIALS-DEV.txt` dev-only |
| 21 | Least privilege | Permission granular; scope minimal per peran |
| 22 | Monitoring | Log server + audit trail; integrasi APM di Tahap 8 |
| 23 | Security headers | X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy |
| 24 | Dependency scanning | Jalankan `npm audit` berkala (Tahap 8: Dependabot) |
| 25 | Error handling | Pesan umum tanpa detail internal; `src/app/error.tsx` |

## 2. Kepatuhan Regulasi

### UU No. 27/2022 (Pelindungan Data Pribadi)
- **Minimisasi**: tidak ada NIK/KK/paspor/salinan dokumen kependudukan; agama bukan data wajib
  (kelayakan keanggotaan melalui pernyataan + verifikasi organisasi — Bagian H.B–C).
- **Dasar pemrosesan**: persetujuan terekam di `privacy_consents` (jenis, versi kebijakan, IP, waktu).
- **Hak subjek**: `privacy_requests` (akses/koreksi/penarikan/penghapusan) + kanal helpdesk.
- **Foto**: akses berotorisasi (pemilik/admin scope `photo.view`); **tidak** dipakai face
  recognition/biometrik (Bagian H.H).
- **Verifikasi publik**: hanya nama, nomor tersamar, jenis, unit, status kartu — tanpa NIK,
  alamat, email, HP, tanggal lahir, dokumen (Bagian H + Modul 4).
- **Transfer lintas negara**: integrasi eksternal (OTP/WA/email/gateway) dinonaktifkan sampai
  kontrak resmi + penilaian perlindungan data selesai.

### PP No. 71/2019 (PSTE) & PSE Lingkup Privat
- Registrasi PSE Lingkup Privat disiapkan organisasi saat mendekati go-live.
- Jejak audit lengkap mendukung kewajiban pencatatan sistem elektronik.

## 3. Yang Memerlukan KEPUTUSAN/PENYETUJUAN MANUSIA (ditandai di sistem)
1. **Masa berlaku kartu** — pengaturan `card_validity_years` kosong sampai kebijakan disahkan.
2. **Persetujuan permohonan** — selalu oleh pengurus berwenang; tidak ada approval otomatis AI.
3. **Pencabutan kartu** — selalu dengan alasan + identitas petugas (audit).
4. **Penetapan penyedia eksternal** (OTP/WA/email/gateway/TTE) — kontrak resmi dahulu.
5. **Logo & desain kartu final** — placeholder sistem diganti setelah pengesahan organisasi.

## 4. Roadmap Hardening (Tahap 8)
- CSP ketat dengan nonce; rotasi & pengetatan sesi; revokasi sesi lain saat ganti password.
- Rate limit terdistribusi (Redis) untuk multi-instance; WAF/CDN; pemantauan intrusi.
- Uji penetrasi independen; uji pemulihan backup terjadwal; Dependabot/audit CI.
