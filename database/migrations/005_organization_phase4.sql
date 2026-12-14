-- ============================================================
-- SIPHI MIGRATION 005 — TAHAP 4: PENGURUS, SK, MASA BAKTI
-- Fondasi tabel organization_officers (migrasi 002) dilengkapi:
-- - sk_date    : tanggal SK pengangkatan
-- - sk_file_id : dokumen SK (file privat, akses via API berwenang)
-- - note       : catatan kepengurusan (penugasan, perubahan jabatan)
-- Riwayat kepengurusan = baris lama dengan is_active = 0 (tidak dihapus).
-- ============================================================

ALTER TABLE organization_officers ADD COLUMN sk_date TEXT;
ALTER TABLE organization_officers ADD COLUMN sk_file_id INTEGER REFERENCES files(id);
ALTER TABLE organization_officers ADD COLUMN note TEXT;
