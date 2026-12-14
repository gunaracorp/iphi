/**
 * SEED SIPHI — data awal sistem + data pengembangan fiktif.
 *
 * PENTING:
 * - Seluruh nama orang/organisasi daerah di bawah adalah IDENTITAS FIKTIF
 *   untuk pengembangan (development), bukan data organisasi sungguhan.
 * - Struktur & kebijakan (masa berlaku kartu, format nomor) bisa diubah
 *   admin pusat lewat modul pengaturan; seed hanya memberi nilai awal.
 * - Password semua akun dihasilkan ACAK (tidak dapat ditebak) dan ditulis
 *   sekali ke docs/INITIAL-CREDENTIALS-DEV.txt — WAJIB diganti setelah login.
 *
 * Jalankan: npm run db:seed   (idempoten: lewati bila sudah ter-seed)
 */
import Database from "better-sqlite3";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  hashPassword,
  makeRandomToken,
  sha256Hex,
  encryptForStorage,
  normalizePhone,
} from "../src/lib/security.ts";
import { randomInt, randomUUID } from "node:crypto";
import "./lib/env-loader.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const DB_PATH = process.env.DATABASE_PATH
  ? join(ROOT, process.env.DATABASE_PATH.replace("./", ""))
  : join(DATA_DIR(), "siphi.db");
function DATA_DIR() {
  return join(ROOT, "data");
}

mkdirSync(dirname(DB_PATH), { recursive: true });
const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

const now = () => new Date().toISOString().slice(0, 19).replace("T", " ");
const uuid = () => randomUUID();
const YEAR = new Date().getFullYear();

// ---------- Penjaga idempoten ----------
const seeded = db
  .prepare("SELECT value FROM system_settings WHERE key = 'seed_version'")
  .get();
if (seeded) {
  console.log("[seed] Database sudah pernah di-seed. Lewati (gunakan db:reset untuk mulai dari nol).");
  process.exit(0);
}

const creds = [];
function addCred(label, login, password, role) {
  creds.push({ label, login, password, role });
}

const run = db.transaction(() => {
  // ============================================================
  // 1. PENGATURAN SISTEM (dapat diubah admin pusat)
  // ============================================================
  const settings = [
    ["seed_version", "1", "Versi seed terakhir"],
    ["org_name_official", "", "Nama resmi organisasi sesuai AD/ART (kosong = pakai nama default IPHI)"],
    ["member_number_format", "IPHI-{year}-{seq:6}", "Format nomor anggota nasional ({year} tahun, {seq:6} urutan 6 digit)"],
    ["registration_number_format", "REG-{year}-{seq:6}", "Format nomor registrasi permohonan"],
    ["card_validity_years", "", "Masa berlaku KTA (tahun). KOSONG = kebijakan masa berlaku BELUM disahkan organisasi; kartu diterbitkan tanpa tanggal akhir"],
    ["photo_max_bytes", "2097152", "Batas ukuran foto anggota (bytes)"],
    ["verification_rate_per_hour", "30", "Batas permintaan verifikasi QR per IP per jam"],
    ["privacy_policy_version", "v1.0", "Versi pemberitahuan privasi berlaku"],
    ["duplication_check_threshold", "0.85", "Ambang kemiripan nama untuk antrian pemeriksaan manual (bukan penggabungan otomatis)"],
    ["site_statistics_public", "1", "Tampilkan statistik agregat di beranda publik"],
    ["otp_provider", "", "Penyedia OTP (kosong = nonaktif sampai kontrak resmi ada)"],
    ["wa_provider", "", "Penyedia WhatsApp resmi (kosong = nonaktif)"],
    ["payment_provider", "", "Penyedia payment gateway (kosong = nonaktif sampai kontrak resmi ada)"],
    ["secretariat_address", "Sekretariat IPHI — alamat resmi menyusul dari pengurus pusat", "Alamat sekretariat pusat"],
    ["secretariat_phone", "", "Kontak resmi pusat"],
    ["secretariat_email", "", "Email resmi pusat"],
  ];
  const insSetting = db.prepare(
    "INSERT OR IGNORE INTO system_settings (key, value, description) VALUES (?, ?, ?)"
  );
  for (const s of settings) insSetting.run(...s);

  // ============================================================
  // 2. PERMISSION MATRIX (Bagian E)
  // ============================================================
  const permissions = [
    // modul umum
    ["dashboard.view", "umum", "Melihat dashboard ringkasan sesuai scope"],
    ["settings.manage", "pengaturan", "Mengubah pengaturan sistem (pengurus pusat)"],
    ["user.manage", "keamanan", "Mengelola akun pengguna & role"],
    ["audit.view", "keamanan", "Melihat jejak audit"],
    // permohonan keanggotaan
    ["application.view", "keanggotaan", "Melihat permohonan keanggotaan dalam scope"],
    ["application.create", "keanggotaan", "Mendaftarkan calon anggota (operator)"],
    ["application.review", "keanggotaan", "Memverifikasi & memeriksa permohonan"],
    ["application.correction", "keanggotaan", "Meminta koreksi data permohonan"],
    ["application.approve", "keanggotaan", "Menyetujui permohonan (pengurus berwenang)"],
    ["application.reject", "keanggotaan", "Menolak permohonan"],
    // anggota
    ["member.view", "keanggotaan", "Melihat data anggota dalam scope"],
    ["member.create", "keanggotaan", "Membuat data anggota"],
    ["member.update", "keanggotaan", "Mengubah data anggota"],
    ["member.transfer", "keanggotaan", "Memindahkan anggota antar unit (identitas tetap)"],
    ["member.archive", "keanggotaan", "Mengarsipkan/menonaktifkan anggota"],
    ["photo.view", "keanggotaan", "Melihat foto anggota sesuai kebijakan privasi"],
    // KTA
    ["card.view", "kta", "Melihat KTA dalam scope"],
    ["card.issue", "kta", "Menerbitkan KTA"],
    ["card.reissue", "kta", "Menerbitkan ulang KTA/token QR"],
    ["card.revoke", "kta", "Mencabut KTA"],
    ["card.suspend", "kta", "Menonaktifkan sementara KTA"],
    // organisasi
    ["org.view", "organisasi", "Melihat struktur organisasi dalam scope"],
    ["org.manage", "organisasi", "Mengelola unit, pengurus, SK, masa bakti"],
    // konten
    ["news.view", "konten", "Melihat berita/artikel (manajemen)"],
    ["news.manage", "konten", "Mengelola berita, halaman CMS, pengumuman"],
    // keuangan
    ["finance.view", "keuangan", "Melihat laporan keuangan"],
    ["finance.manage", "keuangan", "Mengelola iuran & transaksi"],
    // kegiatan
    ["event.view", "kegiatan", "Melihat kegiatan"],
    ["event.manage", "kegiatan", "Mengelola kegiatan & kehadiran"],
    // bantuan
    ["ticket.view", "helpdesk", "Melihat tiket bantuan"],
    ["ticket.manage", "helpdesk", "Menangani tiket bantuan"],
  ];
  const insPerm = db.prepare("INSERT OR IGNORE INTO permissions (code, module, description) VALUES (?, ?, ?)");
  for (const p of permissions) insPerm.run(...p);

  const roles = [
    ["super_admin", "Super Admin", 1],
    ["admin_pusat", "Admin Pusat", 2],
    ["operator_pusat", "Operator Pusat", 3],
    ["admin_wilayah", "Admin Wilayah", 4],
    ["operator_wilayah", "Operator Wilayah", 5],
    ["admin_daerah", "Admin Daerah", 6],
    ["operator_daerah", "Operator Daerah", 7],
    ["admin_cabang", "Admin Cabang", 8],
    ["operator_cabang", "Operator Cabang", 9],
    ["admin_ranting", "Admin Ranting", 10],
    ["operator_ranting", "Operator Ranting", 11],
    ["verifikator", "Verifikator Anggota", 12],
    ["petugas_keuangan", "Petugas Keuangan", 13],
    ["auditor", "Auditor", 14],
    ["event_manager", "Event Manager", 15],
    ["helpdesk", "Help Desk", 16],
    ["anggota", "Anggota", 17],
  ];
  const insRole = db.prepare("INSERT OR IGNORE INTO roles (code, name, level, description) VALUES (?, ?, ?, ?)");
  for (const [code, name, level] of roles)
    insRole.run(code, name, level, `Role sistem ${name}`);

  // Matriks role → permission
  const ALL = permissions.map((p) => p[0]);
  const matrix = {
    super_admin: ALL,
    admin_pusat: ALL.filter((c) => c !== "user.manage" || true), // admin pusat: hampir semua
    operator_pusat: ["dashboard.view", "application.view", "application.create", "application.review", "application.correction", "member.view", "member.create", "member.update", "photo.view", "card.view", "org.view", "news.view", "event.view"],
    admin_wilayah: ["dashboard.view", "application.view", "application.review", "application.correction", "application.approve", "application.reject", "application.create", "member.view", "member.update", "member.transfer", "photo.view", "card.view", "card.issue", "card.reissue", "card.revoke", "card.suspend", "org.view", "org.manage", "news.view", "event.view", "audit.view"],
    operator_wilayah: ["dashboard.view", "application.view", "application.review", "application.correction", "application.create", "member.view", "photo.view", "card.view", "org.view", "event.view"],
    admin_daerah: ["dashboard.view", "application.view", "application.review", "application.correction", "application.approve", "application.reject", "application.create", "member.view", "member.update", "member.transfer", "photo.view", "card.view", "card.issue", "card.reissue", "card.revoke", "card.suspend", "org.view", "org.manage", "event.view"],
    operator_daerah: ["dashboard.view", "application.view", "application.review", "application.correction", "application.create", "member.view", "photo.view", "card.view", "org.view", "event.view"],
    admin_cabang: ["dashboard.view", "application.view", "application.review", "application.correction", "application.approve", "application.reject", "application.create", "member.view", "member.update", "photo.view", "card.view", "card.issue", "org.view", "event.view"],
    operator_cabang: ["dashboard.view", "application.view", "application.review", "application.create", "member.view", "photo.view", "card.view", "org.view", "event.view"],
    admin_ranting: ["dashboard.view", "application.view", "application.review", "application.create", "member.view", "member.update", "photo.view", "card.view", "org.view", "event.view"],
    operator_ranting: ["dashboard.view", "application.view", "application.create", "member.view", "photo.view", "card.view", "org.view", "event.view"],
    verifikator: ["dashboard.view", "application.view", "application.review", "application.correction", "member.view", "photo.view", "card.view"],
    petugas_keuangan: ["dashboard.view", "finance.view", "finance.manage", "member.view"],
    auditor: ["dashboard.view", "audit.view", "member.view", "card.view", "org.view", "finance.view"],
    event_manager: ["dashboard.view", "event.view", "event.manage", "member.view"],
    helpdesk: ["dashboard.view", "ticket.view", "ticket.manage", "member.view", "card.view"],
    anggota: [],
  };
  const getRole = db.prepare("SELECT id FROM roles WHERE code = ?");
  const getPerm = db.prepare("SELECT id FROM permissions WHERE code = ?");
  const insRP = db.prepare("INSERT OR IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)");
  for (const [roleCode, perms] of Object.entries(matrix)) {
    const r = getRole.get(roleCode);
    for (const code of perms) {
      const p = getPerm.get(code);
      if (r && p) insRP.run(r.id, p.id);
    }
  }

  // ============================================================
  // 3. AKUN PENGUNU (password acak, tidak dapat ditebak)
  // ============================================================
  const insUser = db.prepare(
    `INSERT INTO users (uuid, email, phone_normalized, password_hash, full_name, status, must_change_password, created_at)
     VALUES (?, ?, ?, ?, ?, 'active', 1, ?)`
  );
  const genPass = () => {
    // Format mudah dibaca manusia namun ber-entropi tinggi: 4 blok acak
    const words = ["Bulan", "Sabil", "Nurani", "Kayuhi", "Sabuk", "Mabrur", "Hilal", "Arus", "Taufan", "Pelita"];
    const pick = (n) => randomInt(n);
    const w1 = words[pick(words.length)], w2 = words[pick(words.length)];
    return `${w1}-${w2}-${randomInt(100, 999)}-${randomInt(100, 999)}`;
  };

  const mkUser = (email, name) => {
    const pw = genPass();
    const info = insUser.run(uuid(), email, null, hashPassword(pw), name, now());
    addCred(name, email, pw, "");
    return info.lastInsertRowid;
  };

  const uidSuper = mkUser("superadmin@siphi-dev.local", "SUPER ADMIN (DEV)");
  const uidAdminPusat = mkUser("admin.pusat@siphi-dev.local", "ADMIN PUSAT (DEV)");
  const uidOperatorPusat = mkUser("operator.pusat@siphi-dev.local", "OPERATOR PUSAT (DEV)");
  const uidAnggotaDemo = mkUser("anggota.demo@siphi-dev.local", "H. Muhammad Rizaldi (Demo)");

  const insUR = db.prepare(
    "INSERT OR IGNORE INTO user_roles (user_id, role_id, organization_id, granted_by) VALUES (?, (SELECT id FROM roles WHERE code = ?), ?, ?)"
  );
  insUR.run(uidSuper, "super_admin", null, uidSuper);
  insUR.run(uidAdminPusat, "admin_pusat", null, uidSuper); // pusat: scope nasional via root org (ditautkan setelah org dibuat)
  insUR.run(uidOperatorPusat, "operator_pusat", null, uidSuper);
  insUR.run(uidAnggotaDemo, "anggota", null, uidSuper);

  // ============================================================
  // 4. STRUKTUR ORGANISASI DEMO (fiktif, dapat diubah/dihapus admin)
  // ============================================================
  const insOrg = db.prepare(
    `INSERT INTO organizations (uuid, code, name, level, parent_id, address, work_area, is_active, tenure_start, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
  );
  const orgRoot = insOrg.run(uuid(), "PUSAT-00", "Pengurus Pusat IPHI", "pusat", null,
    "Jakarta", "Seluruh Indonesia", "2024-04-01", now()).lastInsertRowid;

  // Admin pusat & operator pusat ditautkan ke root (scope nasional)
  db.prepare("UPDATE user_roles SET organization_id = ? WHERE user_id = ? AND organization_id IS NULL AND role_id IN (SELECT id FROM roles WHERE code IN ('admin_pusat','operator_pusat'))")
    .run(orgRoot, uidAdminPusat);
  db.prepare("UPDATE user_roles SET organization_id = ? WHERE user_id = ? AND organization_id IS NULL AND role_id = (SELECT id FROM roles WHERE code = 'operator_pusat')")
    .run(orgRoot, uidOperatorPusat);

  const uidAdminWil = mkUser("admin.dki@siphi-dev.local", "ADMIN WILAYAH DKI (DEV)");
  insUR.run(uidAdminWil, "admin_wilayah", null, uidSuper);
  const uidAdminDaerah = mkUser("admin.jaksel@siphi-dev.local", "ADMIN DAERAH JAKSEL (DEV)");
  insUR.run(uidAdminDaerah, "admin_daerah", null, uidSuper);

  const wJakarta = insOrg.run(uuid(), "W-DKI", "IPHI Wilayah DKI Jakarta", "wilayah", orgRoot,
    "Jakarta", "Provinsi DKI Jakarta", "2024-04-01", now()).lastInsertRowid;
  db.prepare("UPDATE user_roles SET organization_id = ? WHERE user_id = ?").run(wJakarta, uidAdminWil);

  const dJakSel = insOrg.run(uuid(), "D-DKI-JAKSEL", "IPHI Daerah Jakarta Selatan", "daerah", wJakarta,
    "Jakarta Selatan", "Kota Adm. Jakarta Selatan", "2024-04-01", now()).lastInsertRowid;
  db.prepare("UPDATE user_roles SET organization_id = ? WHERE user_id = ?").run(dJakSel, uidAdminDaerah);

  const cMatraman = insOrg.run(uuid(), "C-DKI-JAKSEL-MATRAMAN", "IPHI Cabang Matraman", "cabang", dJakSel,
    "Matraman, Jakarta Selatan", "Kecamatan Matraman", "2024-04-01", now()).lastInsertRowid;
  const cTebet = insOrg.run(uuid(), "C-DKI-JAKSEL-TEBET", "IPHI Cabang Tebet", "cabang", dJakSel,
    "Tebet, Jakarta Selatan", "Kecamatan Tebet", "2024-04-01", now()).lastInsertRowid;
  const rKebon = insOrg.run(uuid(), "R-DKI-JAKSEL-MATRAMAN-KBKA", "IPHI Ranting Kebon Kacang", "ranting", cMatraman,
    "Kebon Kacang, Matraman", "Kel. Kebon Kacang", "2024-04-01", now()).lastInsertRowid;
  const rPalem = insOrg.run(uuid(), "R-DKI-JAKSEL-MATRAMAN-PLMA", "IPHI Ranting Palmerah Utara", "ranting", cMatraman,
    "Palmerah Utara", "Kel. Palmerah Utara", "2024-04-01", now()).lastInsertRowid;
  const rManggarai = insOrg.run(uuid(), "R-DKI-JAKSEL-TEBET-MGG", "IPHI Ranting Manggarai", "ranting", cTebet,
    "Manggarai, Tebet", "Kel. Manggarai", "2024-04-01", now()).lastInsertRowid;

  // Wilayah kedua untuk uji isolasi scope
  const wJabar = insOrg.run(uuid(), "W-JABAR", "IPHI Wilayah Jawa Barat (Contoh)", "wilayah", orgRoot,
    "Bandung", "Provinsi Jawa Barat", "2024-04-01", now()).lastInsertRowid;
  const dBandung = insOrg.run(uuid(), "D-JABAR-BDG", "IPHI Daerah Kota Bandung (Contoh)", "daerah", wJabar,
    "Bandung", "Kota Bandung", "2024-04-01", now()).lastInsertRowid;

  // Pengurus contoh (fiktif)
  const insOfficer = db.prepare(
    `INSERT INTO organization_officers (organization_id, name, position, position_order, is_active, start_date, sk_number)
     VALUES (?, ?, ?, ?, 1, ?, ?)`
  );
  insOfficer.run(orgRoot, "PENGURUS PUSAT (ISI DATA RESMI)", "Ketua Umum", 1, "2024-04-01", "MENUNGGU SK RESMI");
  insOfficer.run(orgRoot, "PENGURUS PUSAT (ISI DATA RESMI)", "Sekretaris Jenderal", 2, "2024-04-01", "MENUNGGU SK RESMI");
  insOfficer.run(orgRoot, "PENGURUS PUSAT (ISI DATA RESMI)", "Bendahara Umum", 3, "2024-04-01", "MENUNGGU SK RESMI");

  // ============================================================
  // 5. JENIS KEANGGOTAAN
  // ============================================================
  const insType = db.prepare("INSERT INTO membership_types (code, name, description) VALUES (?, ?, ?)");
  insType.run("BIASA", "Anggota Biasa", "Alumni haji Indonesia yang mendaftar sesuai ketentuan organisasi");
  insType.run("KEHORMATAN", "Anggota Kehormatan", "Ditetapkan sesuai keputusan organisasi yang disahkan");

  // ============================================================
  // 6. HALAMAN CMS PUBLIK
  // ============================================================
  const insPage = db.prepare(
    "INSERT OR IGNORE INTO content_pages (slug, title, body) VALUES (?, ?, ?)"
  );
  insPage.run(
    "profil",
    "Profil IPHI",
    `## Tentang Kami\n\nIkatan Persaudaraan Haji Indonesia (IPHI) adalah organisasi kebajikan independen, berakidah Islam, berasaskan Pancasila, dan menjadi wadah persaudaraan para alumni haji Indonesia.\n\n**Berdiri:** 22 Maret 1990 di Jakarta.\n\n*Catatan pengembangan: isi halaman ini dikelola oleh administrator melalui CMS tanpa mengubah source code. Isi resmi organisasi ditambahkan oleh pengurus.*`
  );
  insPage.run(
    "sejarah",
    "Sejarah Organisasi",
    `## Sejarah\n\nIPHI berdiri pada 22 Maret 1990 di Jakarta sebagai wadah persaudaraan para alumni haji Indonesia.\n\n*Catatan pengembangan: narasi sejarah lengkap ditambahkan oleh pengurus pusat melalui CMS.*`
  );
  insPage.run(
    "visi-misi",
    "Visi dan Misi",
    `## Visi\n\nTerwujudnya Haji Mabrur Sepanjang Hayat.\n\n## Misi\n\n1. Menjaga kemabruran haji.\n2. Memberdayakan potensi haji.\n3. Mengembangkan dakwah bilhal demi kemaslahatan umat dan bangsa.`
  );
  insPage.run(
    "kebijakan-privasi",
    "Kebijakan Privasi",
    `## Pemberitahuan Privasi\n\nSistem ini mengelola data pribadi anggota sesuai UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi dan PP No. 71 Tahun 2019.\n\n### Data yang kami kumpulkan\n- Nama lengkap, nomor telepon, email (opsional), alamat teks, dan foto profil anggota.\n- Kami **tidak** meminta NIK, nomor KK, nomor paspor, maupun salinan dokumen kependudukan secara default.\n- Kami **tidak** menjadikan data agama sebagai data wajib.\n\n### Tujuan pemrosesan\n- Pengelolaan keanggotaan, penerbitan dan verifikasi KTA, komunikasi kegiatan, dan pelaporan agregat organisasi.\n\n### Hak Anda\n- Meminta akses, koreksi, penarikan persetujuan, dan penghapusan data melalui menu pengajuan di portal anggota atau bantuan sekretariat.\n\n### Keamanan\n- Foto dan dokumen disimpan pada penyimpanan privat; akses melalui otorisasi per peran.\n- Token QR kartu dihasilkan secara kriptografis dan tidak memuat data pribadi.\n\n*Versi kebijakan: v1.0 — dokumen resmi disahkan oleh pengurus pusat akan menggantikan teks ini.*`
  );
  insPage.run(
    "ketentuan-penggunaan",
    "Ketentuan Penggunaan",
    `## Ketentuan Penggunaan\n\nDengan menggunakan SIPHI (Sistem Informasi dan Keanggotaan IPHI), Anda menyetujui:\n\n1. Menggunakan sistem untuk keperluan keanggotaan yang sah.\n2. Memberikan data yang benar dan tidak menyalahgunakan fitur verifikasi.\n3. Kerahasiaan kredensial akun Anda.\n\n*Catatan pengembangan: ketentuan resmi disahkan oleh pengurus pusat.*`
  );
  insPage.run(
    "faq",
    "Pertanyaan Umum (FAQ)",
    `## Siapa yang dapat menjadi anggota?\n\nAlumni haji Indonesia yang menyatakan kesediaan mengikuti AD/ART organisasi. Persetujuan akhir dilakukan pengurus berwenang sesuai alur verifikasi.\n\n## Bagaimana cara mendaftar?\n\nKlik **Daftar Anggota** di beranda, lengkapi 6 langkah formulir, lalu kirim. Anda menerima nomor registrasi untuk memantau status. Operator unit organisasi juga dapat membantu mendaftarkan Anda.\n\n## Apakah data NIK/paspor diminta?\n\nTidak. Sistem menerapkan minimisasi data sesuai UU Pelindungan Data Pribadi. Bila organisasi memerlukan verifikasi kelayakan, dilakukan melalui pernyataan dan proses verifikasi yang ditetapkan pengurus.\n\n## Bagaimana mendapatkan KTA digital?\n\nSetelah permohonan **disetujui pengurus berwenang**, nomor anggota nasional dan KTA digital dengan QR diterbitkan otomatis. Anda dapat mengunduhnya di portal anggota.\n\n## Apa yang terjadi bila kartu hilang?\n\nHubungi sekretariat unit organisasi. Pengurus berwenang akan menerbitkan ulang kartu — nomor anggota Anda tidak berubah, token QR lama dicabut.\n\n## Apakah KTA dapat diverifikasi publik?\n\nYa. Pindai QR pada kartu — halaman verifikasi resmi menampilkan status keaslian dengan informasi minimum tanpa data pribadi sensitif.`
  );

  // ============================================================
  // 7. BERITA & AGENDA DEMO (fiktif)
  // ============================================================
  const insNews = db.prepare(
    `INSERT INTO news_articles (uuid, slug, title, excerpt, body, category, is_published, published_at, organization_id)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`
  );
  insNews.run(
    uuid(), "selamat-datang-portal-digital",
    "Portal Digital IPHI Memasuki Fase Pengembangan MVP",
    "SIPHI dibangun bertahap dengan prioritas pendaftaran anggota digital dan KTA digital yang dapat diverifikasi publik.",
    "SIPHI (Sistem Informasi dan Keanggotaan IPHI) adalah platform digital terintegrasi organisasi dari tingkat pusat sampai ranting.\n\nPada fase awal, sistem menyediakan:\n\n1. Pendaftaran anggota secara daring dengan verifikasi berjenjang.\n2. Penerbitan KTA digital dengan QR code yang dapat diverifikasi publik.\n3. Manajemen organisasi berjenjang sesuai struktur IPHI.\n\nModul selanjutnya (iuran, kegiatan, e-office, program sosial) dikembangkan bertahap sesuai roadmap.",
    "berita", now(), orgRoot
  );
  insNews.run(
    uuid(), "panduan-pendaftaran-anggota",
    "Panduan Singkat: Cara Mendaftar Menjadi Anggota",
    "Empat langkah mudah: isi data, pilih wilayah organisasi, unggah foto, dan kirim permohonan untuk diverifikasi pengurus.",
    "Pendaftaran anggota melalui SIPHI dirancang sederhana, termasuk bagi anggota senior:\n\n1. Klik tombol **Daftar Anggota** pada beranda.\n2. Isi data dasar dan kontak (nomor HP aktif).\n3. Pilih unit organisasi terdekat (ranting/cabang).\n4. Unggah foto wajah dengan panduan yang tersedia.\n5. Bacalah pernyataan keanggotaan dan pemberitahuan privasi, lalu kirim.\n\nAnda akan menerima nomor registrasi untuk memantau status permohonan. Jika membutuhkan bantuan, operator unit organisasi dapat membantu mendaftarkan Anda.",
    "artikel", now(), orgRoot
  );
  insNews.run(
    uuid(), "kta-digital-verifikasi",
    "KTA Digital IPHI: Satu Identitas, Satu Data, Satu Persaudaraan",
    "Setiap anggota disetujui mendapatkan nomor anggota nasional unik dan kartu digital dengan QR yang dapat diverifikasi di situs resmi.",
    "Kartu Tanda Anggota (KTA) digital diterbitkan otomatis setelah permohonan disetujui pengurus berwenang.\n\nFitur keamanan KTA:\n\n- Nomor anggota unik secara nasional dan tidak berubah saat pindah wilayah.\n- QR code berisi token kriptografis acak (bukan data pribadi).\n- Verifikasi publik hanya menampilkan informasi minimum.\n- Token dapat dicabut dan diterbitkan ulang bila kartu hilang.",
    "berita", now(), orgRoot
  );

  const insEvent = db.prepare(
    `INSERT INTO events (uuid, title, description, location, start_at, end_at, quota, organization_id, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open')`
  );
  insEvent.run(
    uuid(),
    "Silaturahmi Nasional Alumni Haji (Acara Contoh Pengembangan)",
    "Acara contoh untuk pengujian modul kegiatan. Data fiktif — dikelola admin melalui modul kegiatan.",
    "Jakarta (contoh)",
    `${YEAR}-12-20 08:00:00`, `${YEAR}-12-20 15:00:00`, 500, orgRoot
  );
  insEvent.run(
    uuid(),
    "Kajian Dakwah Bil-Hal Bulanan (Acara Contoh Pengembangan)",
    "Acara contoh untuk pengujian. Data fiktif.",
    "Kantor Wilayah DKI (contoh)",
    `${YEAR}-12-28 09:00:00`, `${YEAR}-12-28 11:30:00`, 120, wJakarta
  );

  // Konfigurasi iuran demo — NONAKTIF (aktivasi = pengesahan pengurus
  // lewat menu Keuangan & Iuran, Tahap 5)
  const insDues = db.prepare(
    `INSERT INTO dues_configurations (code, name, amount, period, is_active, organization_id)
     VALUES (?, ?, ?, ?, 0, ?)`
  );
  insDues.run("IURAN-TAHUNAN", "Iuran Keanggotaan Tahunan (contoh — sahkan dulu)", 100000, "tahunan", orgRoot);
  insDues.run("IURAN-PENDAFTARAN", "Iuran Pendaftaran Anggota (contoh — sahkan dulu)", 50000, "sekali", orgRoot);

  // ============================================================
  // 8. DATA KEANGGOTAAN DEMO (fiktif) — menguji seluruh pipeline
  //    nomor nasional → anggota → kartu → token QR → verifikasi
  // ============================================================
  const insMember = db.prepare(
    `INSERT INTO members (uuid, member_number, user_id, membership_type_id, full_name, gender, phone_normalized, email, address_text, org_unit_id, status, joined_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'aktif', ?, ?)`
  );
  const insApp = db.prepare(
    `INSERT INTO membership_applications
       (uuid, registration_number, user_id, full_name, phone_normalized, email, address_text, gender, org_unit_id, membership_type_id, photo_file_id,
        statement_agreed, privacy_consented, status, submitted_at, approved_at, approved_by, member_id, source, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 1, 1, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insCard = db.prepare(
    `INSERT INTO membership_cards (uuid, card_code, member_id, status, issued_at, issued_by, created_at)
     VALUES (?, ?, ?, 'active', ?, NULL, ?)`
  );
  const insQR = db.prepare(
    `INSERT INTO qr_tokens (card_id, token_hash, token_hint, token_encrypted, issued_at)
     VALUES (?, ?, ?, ?, ?)`
  );
  const insCardHist = db.prepare(
    "INSERT INTO card_issuance_history (card_id, action, note) VALUES (?, 'issued', 'Penerbitan awal (seed pengembangan)')"
  );
  const bumpCounter = (table, year) => {
    db.prepare(`INSERT INTO ${table} (year, last_seq) VALUES (?, 1)
                ON CONFLICT(year) DO UPDATE SET last_seq = last_seq + 1`).run(year);
    return db.prepare(`SELECT last_seq FROM ${table} WHERE year = ?`).get(year).last_seq;
  };

  // 6 anggota aktif tersebar di unit demo
  const demoMembers = [
    ["H. Muhammad Rizaldi", "L", "Jakarta Timur", rKebon, uidAnggotaDemo],
    ["Hj. Siti Nurhaliza Aminah", "P", "Jakarta Timur", rKebon, null],
    ["H. Ahmad Syafiq Baswedan", "L", "Jakarta Pusat", rPalem, null],
    ["Hj. Rahmi Wulandari", "P", "Jakarta Selatan", rManggarai, null],
    ["H. Bambang Sutrisno Kurniawan", "L", "Matraman", cMatraman, null],
    ["H. Dedi Mulyadi Ramadhan", "L", "Bandung", dBandung, null],
  ];
  const typeBiasa = db.prepare("SELECT id FROM membership_types WHERE code='BIASA'").get().id;
  let memberIds = [];
  for (const [name, gender, addr, unit, userId] of demoMembers) {
    const seq = bumpCounter("member_number_counters", YEAR);
    const memberNumber = `IPHI-${YEAR}-${String(seq).padStart(6, "0")}`;
    const phone = normalizePhone("08" + String(1200000000 + Math.floor(Math.random() * 899999999)) ) || "6281234567890";
    const mid = insMember.run(
      uuid(), memberNumber, userId, typeBiasa, name, gender, phone, null, addr, unit,
      now(), now()
    ).lastInsertRowid;
    memberIds.push(mid);
    // Kartu aktif + token QR
    const seqC = bumpCounter("registration_counters", YEAR); // pakai counter utk kode kartu unik
    const cardId = insCard.run(uuid(), `KTA-${YEAR}-${String(seqC).padStart(6, "0")}`, mid, now(), now()).lastInsertRowid;
    const token = makeRandomToken();
    insQR.run(cardId, sha256Hex(token), token.slice(-6), encryptForStorage(token), now());
    insCardHist.run(cardId);
    // Riwayat keanggotaan
    db.prepare(
      "INSERT INTO membership_history (member_id, event_type, to_value, note) VALUES (?, 'created', ?, 'Pembuatan data awal (seed)')"
    ).run(mid, memberNumber);
  }

  // 3 permohonan menunggu verifikasi + 1 permohonan minta koreksi
  const demoApps = [
    ["H. Mahmud Yunus Saputra", "L", "Jakarta Timur", rPalem, "submitted"],
    ["Hj. Fatimah Azzahra", "P", "Depok", cTebet, "submitted"],
    ["H. Slamet Riyadi Wijaya", "L", "Bogor", dBandung, "under_review"],
    ["Hj. Kartini Puspitasari", "P", "Matraman", rKebon, "need_correction"],
  ];
  for (const [name, gender, addr, unit, status] of demoApps) {
    const seq = bumpCounter("registration_counters", YEAR);
    const regNumber = `REG-${YEAR}-${String(seq).padStart(6, "0")}`;
    insApp.run(
      uuid(), regNumber, null, name, normalizePhone("08" + String(1300000000 + Math.floor(Math.random() * 899999999))) || "6281234567891",
      null, addr, gender, unit, typeBiasa, status, now(), null, null, null, "operator", now()
    );
  }

  // Pengumuman
  db.prepare(
    `INSERT INTO announcements (uuid, title, body, level, organization_id, is_published, published_at)
     VALUES (?, 'Selamat Datang di SIPHI', 'Sistem Informasi dan Keanggotaan IPHI mulai dioperasikan bertahap. Modul keanggotaan dan KTA digital tersedia lebih dahulu.', 'nasional', ?, 1, ?)`
  ).run(uuid(), orgRoot, now());

  // Audit
  db.prepare(
    "INSERT INTO audit_logs (actor_label, action, entity_type, entity_id, metadata) VALUES ('system-seed', 'seed.database', 'system', ?, ?)"
  ).run(String(orgRoot), JSON.stringify({ note: "Seed data pengembangan awal" }));
});

run();

// ============================================================
// 9. KREDENSIAL AWAL (sekali saja, file lokal, wajib diganti)
// ============================================================
mkdirSync(join(ROOT, "docs"), { recursive: true });
const credPath = join(ROOT, "docs", "INITIAL-CREDENTIALS-DEV.txt");
{
  // SELALU ditulis ulang agar isi file selalu cocok dengan database saat ini.
  const body = [
    "==============================================================",
    " KREDENSIAL AWAL LINGKUNGAN PENGEMBANGAN — SIPHI (DEV ONLY)",
    ` Ditulis ulang saat seed terakhir: ${now()}`,
    "==============================================================",
    "",
    "PERINGATAN:",
    "- File ini HANYA untuk pengembangan lokal. HAPUS sebelum produksi.",
    "- WAJIB ganti password semua akun setelah login pertama.",
    "- Password dihasilkan acak agar tidak dapat ditebak.",
    "",
    ...creds.map(
      (c) => `${c.label}\n  Login   : ${c.login}\n  Password: ${c.password}\n`
    ),
    "==============================================================",
  ].join("\n");
  writeFileSync(credPath, body, { mode: 0o600 });
  console.log(`[seed] Kredensial awal ditulis (menimpa lama): docs/INITIAL-CREDENTIALS-DEV.txt`);
}

console.log(`[seed] Selesai. Akun: ${creds.length}, anggota demo: 6, permohonan demo: 4.`);
db.close();
