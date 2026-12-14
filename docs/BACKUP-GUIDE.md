# PANDUAN BACKUP & PEMULIHAN — SIPHI

## Lingkungan Pengembangan (SQLite)

```bash
# Backup penuh (database + foto)
tar czf siphi-backup-$(date +%F).tgz data/

# Backup database saja (aman saat server berjalan — WAL mode)
cp data/siphi.db data/backup-$(date +%F).db

# Pemulihan
# 1. Hentikan aplikasi
# 2. Kembalikan berkas
tar xzf siphi-backup-TANGGAL.tgz
# 3. Jalankan aplikasi; verifikasi login & verifikasi QR
```

## Uji Pemulihan (wajib rutin — Bagian M.18)

1. Restore backup ke folder terpisah (staging).
2. Jalankan aplikasi mengarah ke database hasil restore.
3. Verifikasi: login admin, data anggota tampil, **verifikasi QR token lama tetap VALID**
   (menandakan SESSION_SECRET sama & data kartu utuh), audit log terbaca.
4. Catat hasil uji (tanggal, penanggung jawab, hasil).

## Produksi (PostgreSQL + Storage)

```bash
# Dump harian (cron)
pg_dump -Fc -U siphi_user siphi > /backup/siphi-$(date +%F).dump
# Storage foto: rsync/sync bucket → bucket sekunder
# Retensi: 30 hari harian, 12 bulan bulanan
# Enkripsi backup at-rest; simpan salinan di lokasi terpisah (Indonesia)
```

### RTO/RPO yang disarankan
- RPO ≤ 24 jam (dump harian) atau ≤ 5 menit (WAL archiving/PITR).
- RTO ≤ 2 jam (restore + verifikasi + buka layanan).

## Perlindungan Data Pribadi dalam Backup
- Backup = data pribadi → diperlakukan dengan kontrol akses sama ketatnya (UU PDP).
- Retensi backup mengikuti kebijakan retensi data organisasi; hapus backup lama sesuai jadwal.
- Dokumentasikan: siapa berwenang mengakses backup, lokasi fisik/logis, dan prosedur penghapusan.
