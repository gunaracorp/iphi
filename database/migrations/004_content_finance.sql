-- ============================================================
-- SIPHI MIGRATION 004 — KONTEN PUBLIK, KEGIATAN, KEUANGAN (SIAP PENGEMBANGAN)
-- Skema disiapkan sejak awal agar seluruh modul ekosistem
-- dapat dikembangkan tanpa restrukturisasi besar.
-- ============================================================

-- Berita / artikel (CMS Modul 1)
CREATE TABLE IF NOT EXISTS news_articles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uuid TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  excerpt TEXT,
  body TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'berita'
    CHECK (category IN ('berita','artikel','siaran_pers')),
  cover_file_id INTEGER REFERENCES files(id),
  is_published INTEGER NOT NULL DEFAULT 0,
  published_at TEXT,
  author_id INTEGER,
  organization_id INTEGER,
  views INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_news_pub ON news_articles(is_published, published_at);

-- Halaman statis CMS (profil, sejarah, visi misi, dll)
CREATE TABLE IF NOT EXISTS content_pages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  is_published INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Agenda / kegiatan (Modul 9 — siap pengembangan)
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uuid TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT,
  location TEXT,
  start_at TEXT NOT NULL,
  end_at TEXT,
  quota INTEGER,
  organization_id INTEGER,
  status TEXT NOT NULL DEFAULT 'planned'
    CHECK (status IN ('planned','open','closed','done','cancelled')),
  is_published INTEGER NOT NULL DEFAULT 1,
  created_by INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_events_time ON events(start_at);

CREATE TABLE IF NOT EXISTS event_registrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES events(id),
  member_id INTEGER REFERENCES members(id),
  user_id INTEGER REFERENCES users(id),
  name TEXT NOT NULL,
  phone_normalized TEXT,
  status TEXT NOT NULL DEFAULT 'registered'
    CHECK (status IN ('registered','confirmed','checked_in','cancelled')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (event_id, member_id)
);

CREATE TABLE IF NOT EXISTS event_attendance (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES events(id),
  member_id INTEGER REFERENCES members(id),
  registration_id INTEGER REFERENCES event_registrations(id),
  checked_in_at TEXT NOT NULL DEFAULT (datetime('now')),
  method TEXT NOT NULL DEFAULT 'qr'
);

-- Dokumentasi foto kegiatan (galeri)
CREATE TABLE IF NOT EXISTS event_photos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER REFERENCES events(id),
  file_id INTEGER NOT NULL REFERENCES files(id),
  caption TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ---------- KEUANGAN (Modul 8 — skema siap, UI menyusul setelah kebijakan) ----------
CREATE TABLE IF NOT EXISTS dues_configurations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  amount INTEGER NOT NULL,                  -- dalam rupiah (integer, tanpa desimal)
  period TEXT NOT NULL DEFAULT 'tahunan'
    CHECK (period IN ('tahunan','periodik','sekali')),
  is_active INTEGER NOT NULL DEFAULT 0,     -- aktif HANYA setelah disahkan organisasi
  organization_id INTEGER,                  -- NULL = berlaku nasional
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS invoices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uuid TEXT NOT NULL UNIQUE,
  invoice_number TEXT UNIQUE,
  member_id INTEGER NOT NULL REFERENCES members(id),
  dues_configuration_id INTEGER REFERENCES dues_configurations(id),
  amount INTEGER NOT NULL,
  period_label TEXT,
  due_date TEXT,
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open','paid','void','overdue')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uuid TEXT NOT NULL UNIQUE,
  invoice_id INTEGER REFERENCES invoices(id),
  member_id INTEGER NOT NULL REFERENCES members(id),
  amount INTEGER NOT NULL,
  method TEXT NOT NULL DEFAULT 'transfer_manual'
    CHECK (method IN ('transfer_manual','gateway','tunai','lainnya')),
  proof_file_id INTEGER REFERENCES files(id),
  status TEXT NOT NULL DEFAULT 'menunggu_verifikasi'
    CHECK (status IN ('menunggu_verifikasi','terverifikasi','ditolak')),
  verified_by INTEGER,
  verified_at TEXT,
  gateway_ref TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS financial_transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uuid TEXT NOT NULL UNIQUE,
  transaction_number TEXT UNIQUE,
  type TEXT NOT NULL CHECK (type IN ('penerimaan','pengeluaran')),
  category TEXT,
  amount INTEGER NOT NULL,
  organization_id INTEGER,
  note TEXT,
  payment_id INTEGER REFERENCES payments(id),
  recorded_by INTEGER,
  checked_by INTEGER,                       -- pemisahan pencatat / pemeriksa / penyetuju
  approved_by INTEGER,
  transaction_date TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS receipts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  payment_id INTEGER NOT NULL REFERENCES payments(id),
  receipt_number TEXT UNIQUE,
  issued_at TEXT,
  issued_by INTEGER
);

-- ---------- PROGRAM SOSIAL (Modul 10 — siap pengembangan) ----------
CREATE TABLE IF NOT EXISTS social_programs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uuid TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'santunan'
    CHECK (type IN ('santunan','bantuan_kemanusiaan','dakwah','bakti_sosial','lainnya')),
  description TEXT,
  organization_id INTEGER,
  start_date TEXT,
  end_date TEXT,
  budget INTEGER,
  status TEXT NOT NULL DEFAULT 'rencana'
    CHECK (status IN ('rencana','berjalan','selesai','dibatalkan')),
  created_by INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS beneficiaries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  program_id INTEGER NOT NULL REFERENCES social_programs(id),
  name TEXT NOT NULL,
  identifier TEXT,
  category TEXT,
  amount INTEGER,
  note TEXT,                                 -- data sensitif: akses terbatas petugas berwenang
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS volunteers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id INTEGER REFERENCES members(id),
  user_id INTEGER REFERENCES users(id),
  name TEXT NOT NULL,
  phone_normalized TEXT,
  skills TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ---------- E-OFFICE (Modul 11 — siap pengembangan) ----------
CREATE TABLE IF NOT EXISTS document_archives (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uuid TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'umum'
    CHECK (category IN ('sk','berita_acara','notulen','proposal','laporan','surat','umum')),
  file_id INTEGER NOT NULL REFERENCES files(id),
  organization_id INTEGER,
  letter_number TEXT,
  letter_date TEXT,
  direction TEXT CHECK (direction IN ('masuk','keluar')),
  disposition TEXT,
  status TEXT NOT NULL DEFAULT 'arsip'
    CHECK (status IN ('draft','menunggu_persetujuan','arsip')),
  revision_of INTEGER REFERENCES document_archives(id),
  uploaded_by INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);

-- ---------- BANTUAN / HELPDESK (Modul 13) ----------
CREATE TABLE IF NOT EXISTS support_tickets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uuid TEXT NOT NULL UNIQUE,
  ticket_number TEXT UNIQUE,
  user_id INTEGER,
  requester_name TEXT NOT NULL,
  requester_phone TEXT,
  requester_email TEXT,
  category TEXT NOT NULL DEFAULT 'pertanyaan'
    CHECK (category IN ('akun','kta','perubahan_data','iuran','pertanyaan','lainnya')),
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'normal'
    CHECK (priority IN ('rendah','normal','tinggi','urgent')),
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open','diproses','menunggu_pemohon','selesai','ditutup')),
  assigned_to INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS support_ticket_replies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id INTEGER NOT NULL REFERENCES support_tickets(id),
  user_id INTEGER,
  author_label TEXT,
  is_staff INTEGER NOT NULL DEFAULT 0,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
