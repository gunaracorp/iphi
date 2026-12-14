-- ============================================================
-- SIPHI MIGRATION 006 — TAHAP 5: PELLENGKAP KEUANGAN & KEGIATAN
-- Tabel inti (migrasi 004) sudah ada; migrasi ini menambahkan:
-- - number_sequences : pencacah nomor transaksional
--   (INV-YYYY-NNNNNN, RCP-YYYY-NNNNNN, TRX-YYYY-NNNNNN)
-- - indeks query rutin modul keuangan & kegiatan
-- ============================================================

-- Pencacah nomor dokumen (pola sama dengan member_number_counters)
CREATE TABLE IF NOT EXISTS number_sequences (
  name TEXT NOT NULL,                       -- 'invoice' | 'receipt' | 'trx'
  year INTEGER NOT NULL,
  last_seq INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (name, year)
);

-- Keuangan
CREATE INDEX IF NOT EXISTS idx_invoices_member ON invoices(member_id, status);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status, due_date);
CREATE INDEX IF NOT EXISTS idx_payments_member ON payments(member_id);
CREATE INDEX IF NOT EXISTS idx_payments_invoice ON payments(invoice_id);
CREATE INDEX IF NOT EXISTS idx_ftx_date ON financial_transactions(transaction_date);

-- Kegiatan
CREATE INDEX IF NOT EXISTS idx_event_reg_event ON event_registrations(event_id, status);
CREATE INDEX IF NOT EXISTS idx_event_att_event ON event_attendance(event_id);
