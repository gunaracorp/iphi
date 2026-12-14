/**
 * SEED CORE SIPHI — SATU SUMBER TUNGGAL data awal sistem.
 *
 * Dipakai oleh dua jalur:
 *  1. scripts/db-seed.mjs        → pengembangan lokal (password acak,
 *     kredensial ditulis ke docs/INITIAL-CREDENTIALS-DEV.txt).
 *  2. src/lib/db.ts (bootstrap)  → runtime serverless (Vercel): password akun
 *     utama dari env SEED_ADMIN_PASSWORD / SEED_DEMO_PASSWORD agar pemilik
 *     situs dapat login tanpa akses ke file kredensial lokal.
 *
 * PENTING:
 * - Data pengurus pusat, unit wilayah terverifikasi, halaman CMS, dan berita
 *   Muktamar berasal dari riset sumber publik terverifikasi — SATU SUMBER di
 *   scripts/lib/official-content.mjs (dipakai juga apply-official-data.mjs).
 * - Data keanggotaan demo tetap IDENTITAS FIKTIF untuk pengembangan.
 * - Struktur & kebijakan (masa berlaku kartu, format nomor) bisa diubah
 *   admin pusat lewat modul pengaturan; seed hanya memberi nilai awal.
 * - Idempoten: aman dijalankan ulang (terjaga via setting `seed_version`).
 */

import { randomInt, randomUUID } from "node:crypto";
import {
  hashPassword,
  makeRandomToken,
  sha256Hex,
  encryptForStorage,
  normalizePhone,
} from "../../src/lib/security.ts";
import {
  PUSAT_ORG,
  PUSAT_OFFICERS,
  PW_UNITS,
  CMS_PROFIL,
  CMS_SEJARAH,
  CMS_VISI_MISI,
  CMS_AD_ART,
  NEWS_MUKTAMAR_VIII,
} from "./official-content.mjs";

/**
 * Menjalankan seed lengkap ke sebuah koneksi better-sqlite3.
 * @param {import("better-sqlite3").Database} db
 * @param {{ adminPassword?: string; demoPassword?: string }} [opts]
 * @returns {Array<{ label: string; login: string; password: string; role: string }>}
 *          Daftar kredensial yang dibuat (kosong bila database sudah ter-seed).
 */
export function seedDatabase(db, opts = {}) {
  const now = () => new Date().toISOString().slice(0, 19).replace("T", " ");
  const uuid = () => randomUUID();
  const YEAR = new Date().getFullYear();

  // ---------- Penjaga idempoten ----------
  const seeded = db
    .prepare("SELECT value FROM system_settings WHERE key = 'seed_version'")
    .get();
  if (seeded) return [];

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
    // 3. AKUN PENGUNU
    //    - Password acak untuk akun pendukung (tidak dapat ditebak).
    //    - superadmin & akun demo anggota dapat diparameterisasi via
    //      opts (bootstrap runtime serverless) agar pemilik situs bisa login.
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
    const pwOverride = {
      "superadmin@siphi-dev.local": opts.adminPassword,
      "anggota.demo@siphi-dev.local": opts.demoPassword,
    };

    const mkUser = (email, name) => {
      const pw = pwOverride[email] || genPass();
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
    const orgRoot = insOrg.run(uuid(), "PUSAT-00", PUSAT_ORG.name, "pusat", null,
      PUSAT_ORG.address, "Seluruh Indonesia", PUSAT_ORG.tenureStart, now()).lastInsertRowid;
    // Identitas resmi unit akar: SK hasil Muktamar VIII + masa bakti 2026–2031
    db.prepare(
      "UPDATE organizations SET sk_number = ?, sk_date = ?, tenure_end = ?, phone = ?, email = ? WHERE id = ?"
    ).run(PUSAT_ORG.skNumber, PUSAT_ORG.skDate, PUSAT_ORG.tenureEnd, PUSAT_ORG.phone, PUSAT_ORG.email, orgRoot);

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
    const wJabar = insOrg.run(uuid(), "W-JABAR", "IPHI Wilayah Jawa Barat", "wilayah", orgRoot,
      "Bandung", "Provinsi Jawa Barat", "2024-04-01", now()).lastInsertRowid;
    const dBandung = insOrg.run(uuid(), "D-JABAR-BDG", "IPHI Daerah Kota Bandung", "daerah", wJabar,
      "Bandung", "Kota Bandung", "2024-04-01", now()).lastInsertRowid;

    // Pengurus Wilayah terverifikasi dari sumber publik (PW lain ditambahkan
    // admin pusat melalui modul organisasi)
    const pwRows = PW_UNITS.map((pw) => ({
      id: insOrg.run(uuid(), pw.code, pw.name, "wilayah", orgRoot,
        pw.address, pw.workArea, "2024-04-01", now()).lastInsertRowid,
      pw,
    }));
    for (const { id, pw } of pwRows) {
      if (pw.tenureStart) {
        db.prepare("UPDATE organizations SET tenure_start = ?, tenure_end = ? WHERE id = ?")
          .run(pw.tenureStart, pw.tenureEnd, id);
      }
    }

    // Pengurus contoh (fiktif)
    const insOfficer = db.prepare(
      `INSERT INTO organization_officers (organization_id, name, position, position_order, is_active, start_date, sk_number)
       VALUES (?, ?, ?, ?, 1, ?, ?)`
    );
    // Pengurus pusat resmi hasil Muktamar VIII (bendahara menunggu SK resmi)
    PUSAT_OFFICERS.forEach((o, i) => {
      insOfficer.run(orgRoot, o.name, o.position, i + 1, o.startDate, null);
    });
    // Pengurus wilayah terverifikasi
    for (const { id, pw } of pwRows) {
      pw.officers.forEach((o, i) => {
        insOfficer.run(id, o.name, o.position, i + 1, o.startDate, null);
      });
    }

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
    insPage.run("profil", "Profil IPHI", CMS_PROFIL);
    insPage.run("sejarah", "Sejarah Organisasi", CMS_SEJARAH);
    insPage.run("visi-misi", "Visi dan Misi", CMS_VISI_MISI);
    insPage.run("ad-art", "AD/ART dan Hasil Muktamar", CMS_AD_ART);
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
    // Berita resmi: hasil Muktamar VIII (riset sumber publik terverifikasi)
    insNews.run(
      uuid(),
      NEWS_MUKTAMAR_VIII.slug,
      NEWS_MUKTAMAR_VIII.title,
      NEWS_MUKTAMAR_VIII.excerpt,
      NEWS_MUKTAMAR_VIII.body,
      NEWS_MUKTAMAR_VIII.category,
      NEWS_MUKTAMAR_VIII.publishedAt,
      orgRoot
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
    const memberIds = [];
    for (const [name, gender, addr, unit, userId] of demoMembers) {
      const seq = bumpCounter("member_number_counters", YEAR);
      const memberNumber = `IPHI-${YEAR}-${String(seq).padStart(6, "0")}`;
      const phone = normalizePhone("08" + String(1200000000 + Math.floor(Math.random() * 899999999))) || "6281234567890";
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
  return creds;
}
