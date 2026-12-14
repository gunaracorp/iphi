-- ============================================================
-- SIPHI MIGRATION 002 — FILE & KEANGGOTAAN
-- Prinsip privasi (Bagian H): TIDAK ADA field NIK/KK/paspor/agama.
-- Data yang dikumpulkan diminimalkan sesuai kebutuhan keanggotaan.
-- ============================================================

-- File privat (foto, dokumen). Disimpan di luar folder publik.
CREATE TABLE IF NOT EXISTS files (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uuid TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL DEFAULT 'photo',       -- photo | document | other
  owner_user_id INTEGER,
  mime TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  sha256 TEXT,
  storage_path TEXT NOT NULL,
  width INTEGER,
  height INTEGER,
  uploaded_by INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Jenis keanggotaan (hanya bisa ditambah bila disahkan organisasi)
CREATE TABLE IF NOT EXISTS membership_types (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Unit organisasi (pohon hierarki) — Bagian C
CREATE TABLE IF NOT EXISTS organizations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uuid TEXT NOT NULL UNIQUE,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  level TEXT NOT NULL CHECK (level IN
    ('pusat','wilayah','daerah','cabang','ranting','perwakilan_luar_negeri')),
  parent_id INTEGER REFERENCES organizations(id),
  address TEXT,
  work_area TEXT,
  phone TEXT,
  email TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  sk_number TEXT,
  sk_date TEXT,
  tenure_start TEXT,
  tenure_end TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_org_parent ON organizations(parent_id);
CREATE INDEX IF NOT EXISTS idx_org_level ON organizations(level);

-- Pengurus per unit organisasi
CREATE TABLE IF NOT EXISTS organization_officers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  organization_id INTEGER NOT NULL REFERENCES organizations(id),
  member_id INTEGER,
  name TEXT NOT NULL,
  position TEXT NOT NULL,
  position_order INTEGER NOT NULL DEFAULT 100,
  phone TEXT,
  sk_number TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  start_date TEXT,
  end_date TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_officers_org ON organization_officers(organization_id, is_active);

-- Wilayah administratif referensi (isi bertahap oleh admin)
CREATE TABLE IF NOT EXISTS geographical_regions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE,
  name TEXT NOT NULL,
  level TEXT NOT NULL CHECK (level IN ('provinsi','kabupaten_kota','kecamatan','desa_kelurahan')),
  parent_id INTEGER REFERENCES geographical_regions(id)
);
CREATE INDEX IF NOT EXISTS idx_regions_parent ON geographical_regions(parent_id);

-- Anggota (identitas nasional permanen; tidak berubah saat pindah wilayah)
CREATE TABLE IF NOT EXISTS members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uuid TEXT NOT NULL UNIQUE,
  member_number TEXT UNIQUE,               -- diisi saat approval (nomor nasional)
  user_id INTEGER REFERENCES users(id),
  membership_type_id INTEGER NOT NULL REFERENCES membership_types(id),
  full_name TEXT NOT NULL,
  gender TEXT CHECK (gender IN ('L','P')),
  phone_normalized TEXT,
  email TEXT,
  address_text TEXT,
  org_unit_id INTEGER NOT NULL REFERENCES organizations(id),
  photo_file_id INTEGER REFERENCES files(id),  -- foto identitas anggota
  status TEXT NOT NULL DEFAULT 'aktif'
    CHECK (status IN ('aktif','nonaktif','menunggu','ditolak')),
  joined_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_members_org ON members(org_unit_id, status);
CREATE INDEX IF NOT EXISTS idx_members_name ON members(full_name);

-- Riwayat keanggotaan (perpindahan wilayah dll — identitas tidak berubah)
CREATE TABLE IF NOT EXISTS membership_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id INTEGER NOT NULL REFERENCES members(id),
  event_type TEXT NOT NULL,
  from_value TEXT,
  to_value TEXT,
  note TEXT,
  actor_user_id INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Permohonan keanggotaan (workflow Bagian D Modul 2)
CREATE TABLE IF NOT EXISTS membership_applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uuid TEXT NOT NULL UNIQUE,
  registration_number TEXT UNIQUE,          -- contoh: REG-2026-000123
  user_id INTEGER REFERENCES users(id),     -- akun (bila daftar mandiri)
  full_name TEXT NOT NULL,
  phone_normalized TEXT NOT NULL,
  email TEXT,
  address_text TEXT,
  gender TEXT CHECK (gender IN ('L','P')),
  org_unit_id INTEGER NOT NULL REFERENCES organizations(id),
  membership_type_id INTEGER NOT NULL REFERENCES membership_types(id),
  photo_file_id INTEGER REFERENCES files(id),
  statement_agreed INTEGER NOT NULL DEFAULT 0,   -- pernyataan kelayakan anggota
  privacy_consented INTEGER NOT NULL DEFAULT 0,  -- persetujuan pemberitahuan privasi
  status TEXT NOT NULL DEFAULT 'submitted'
    CHECK (status IN ('draft','submitted','under_review','need_correction','approved','rejected','card_issued')),
  review_notes TEXT,
  submitted_at TEXT,
  reviewed_at TEXT,
  reviewed_by INTEGER,
  approved_at TEXT,
  approved_by INTEGER,
  member_id INTEGER REFERENCES members(id), -- terisi setelah approval
  source TEXT NOT NULL DEFAULT 'mandiri'
    CHECK (source IN ('mandiri','operator','kolektif')),
  ip_created TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_apps_status ON membership_applications(status, created_at);
CREATE INDEX IF NOT EXISTS idx_apps_org ON membership_applications(org_unit_id, status);
CREATE INDEX IF NOT EXISTS idx_apps_phone ON membership_applications(phone_normalized);

-- Persetujuan privasi (jejak persetujuan + versi kebijakan)
CREATE TABLE IF NOT EXISTS privacy_consents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  application_id INTEGER,
  member_id INTEGER,
  consent_type TEXT NOT NULL CHECK (consent_type IN
    ('ketentuan','pemberitahuan_privasi','komunikasi')),
  granted INTEGER NOT NULL DEFAULT 1,
  policy_version TEXT,
  ip TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Permintaan hak subjek data (akses, koreksi, hapus) — Bagian H.F
CREATE TABLE IF NOT EXISTS privacy_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  member_id INTEGER,
  request_type TEXT NOT NULL CHECK (request_type IN
    ('akses','koreksi','penarikan_persetujuan','penghapusan')),
  detail TEXT,
  status TEXT NOT NULL DEFAULT 'baru'
    CHECK (status IN ('baru','diproses','selesai','ditolak')),
  handled_by INTEGER,
  handled_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Penghitung nomor registrasi per tahun (transaksional)
CREATE TABLE IF NOT EXISTS registration_counters (
  year INTEGER PRIMARY KEY,
  last_seq INTEGER NOT NULL DEFAULT 0
);

-- Penghitung nomor anggota nasional per tahun (transaksional)
CREATE TABLE IF NOT EXISTS member_number_counters (
  year INTEGER PRIMARY KEY,
  last_seq INTEGER NOT NULL DEFAULT 0
);
