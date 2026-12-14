-- ============================================================
-- SIPHI MIGRATION 003 — KTA DIGITAL (PRIORITAS TERTINGGI)
-- Nomor anggota, kartu, token QR, riwayat penerbitan, verifikasi
-- ============================================================

-- Kartu Tanda Anggota
CREATE TABLE IF NOT EXISTS membership_cards (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uuid TEXT NOT NULL UNIQUE,
  card_code TEXT UNIQUE,                    -- kode kartu (bukan nomor anggota)
  member_id INTEGER NOT NULL REFERENCES members(id),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','active','suspended','expired','revoked','replaced')),
  issued_at TEXT,
  expires_at TEXT,                          -- NULL = berlaku sesuai kebijakan (belum disahkan)
  issued_by INTEGER,
  replaced_by_card_id INTEGER REFERENCES membership_cards(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_cards_member_active
  ON membership_cards(member_id)
  WHERE status IN ('active','suspended','pending');

-- Token QR kriptografis: DB hanya menyimpan hash (SHA-256), token mentah
-- tidak pernah disimpan. Token dapat dicabut & diterbitkan ulang.
CREATE TABLE IF NOT EXISTS qr_tokens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  card_id INTEGER NOT NULL REFERENCES membership_cards(id),
  token_hash TEXT NOT NULL UNIQUE,          -- sha256 hex dari token acak
  token_hint TEXT NOT NULL,                 -- 6 karakter terakhir utk admin
  token_encrypted TEXT,                     -- token mentah terenkripsi AES-256-GCM
                                            -- (hanya server bisa membuka, utk render ulang QR)
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active','revoked','expired')),
  issued_at TEXT NOT NULL DEFAULT (datetime('now')),
  revoked_at TEXT,
  revoked_by INTEGER
);
CREATE INDEX IF NOT EXISTS idx_qr_card ON qr_tokens(card_id, status);

-- Riwayat penerbitan/kartu
CREATE TABLE IF NOT EXISTS card_issuance_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  card_id INTEGER NOT NULL REFERENCES membership_cards(id),
  action TEXT NOT NULL CHECK (action IN
    ('issued','reissued','revoked','suspended','activated','expired','replaced')),
  actor_user_id INTEGER,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_card_hist_card ON card_issuance_history(card_id, created_at);

-- Log permintaan verifikasi (rate limiting + audit, tanpa data pribadi)
CREATE TABLE IF NOT EXISTS verification_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ip TEXT NOT NULL,
  token_preview TEXT,                       -- 4 karakter awal hash saja
  result TEXT NOT NULL,                     -- valid | tidak_aktif | dicabut | tidak_ditemukan | rate_limited
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_verify_ip_time ON verification_requests(ip, created_at);
