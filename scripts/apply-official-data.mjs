/**
 * TERAPKAN DATA RESMI IPHI (riset sumber publik) ke database SIPHI.
 *
 * Yang dilakukan:
 *  1. Logo resmi IPHI (PNG transparan hasil olahan) -> files(kind='logo') + setting org_logo_file_id
 *  2. Pengaturan Data Resmi Organisasi:
 *     - org_name_official    : Ikatan Persaudaraan Haji Indonesia (IPHI)
 *     - secretariat_address  : Gedung Persaudaraan Haji, Jl. Tegalan No. 1, Matraman, Jakarta Timur 13140
 *     - secretariat_phone    : (021) 8576645
 *     - secretariat_email    : ppiphi@yahoo.co.id
 *  3. Unit akar (Pengurus Pusat IPHI): alamat, telepon, email, masa bakti 2026-09-20 (Muktamar VIII)
 *  4. Pengurus Pusat (data publik, SK resmi menyusul):
 *     - Ketua Umum           : Mayjen TNI (Pur) Dr. H. Ahmad Yani Basuki, M.Si.
 *     - Sekretaris Jenderal  : Abidinsyah Siregar
 *     - Bendahara Umum       : ditandai menunggu SK resmi (tidak ada data publik)
 *  5. Halaman CMS profil & sejarah diperkaya data terverifikasi
 *  6. Jejak audit dengan daftar sumber
 *
 * Idempoten: aman dijalankan berulang.
 * Jalankan: node scripts/apply-official-data.mjs
 */
import Database from "better-sqlite3";
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID, createHash } from "node:crypto";
import "./lib/env-loader.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const DB_PATH = process.env.DATABASE_PATH
  ? join(ROOT, process.env.DATABASE_PATH.replace("./", ""))
  : join(ROOT, "data", "siphi.db");
const STORAGE_DIR = process.env.STORAGE_DIR
  ? join(ROOT, process.env.STORAGE_DIR.replace("./", ""))
  : join(ROOT, "data", "uploads");

// Logo resmi (PNG transparan hasil olahan) — utama: aset di dalam repo;
// fallback: path kerja lokal lama (mesin development asal).
const LOGO_CANDIDATES = [
  join(ROOT, "assets", "brand", "logo-iphi.png"),
  "/home/z/my-project/tool-results/iphi-logo-clean.png",
];
const LOGO_SRC = LOGO_CANDIDATES.find((p) => existsSync(p));
if (!LOGO_SRC) {
  console.error("[apply] Logo olahan tidak ditemukan di:", LOGO_CANDIDATES.join(" | "));
  process.exit(1);
}

mkdirSync(STORAGE_DIR, { recursive: true });
const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

const getSetting = db.prepare("SELECT value FROM system_settings WHERE key = ?");
const setSetting = db.prepare(
  `INSERT INTO system_settings (key, value, updated_by, updated_at) VALUES (?, ?, NULL, datetime('now'))
   ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = NULL, updated_at = datetime('now')`
);

const run = db.transaction(() => {
  // ---------- 1. Logo resmi ----------
  let logoFileId = null;
  const cur = getSetting.get("org_logo_file_id");
  if (cur?.value) {
    const row = db.prepare("SELECT id, storage_path FROM files WHERE id = ? AND kind = 'logo'").get(Number(cur.value));
    // Portabel: path absolut dari mesin lain tidak valid → fallback basename di STORAGE_DIR
    const baseName = row ? String(row.storage_path).split(/[\\/]/).pop() : null;
    const logoPath = row && existsSync(row.storage_path)
      ? row.storage_path
      : baseName && existsSync(join(STORAGE_DIR, baseName))
        ? join(STORAGE_DIR, baseName)
        : null;
    if (logoPath) {
      logoFileId = row.id;
      // segarkan isi file dengan versi terbaru
      copyFileSync(LOGO_SRC, logoPath);
      const png = readFileSync(logoPath);
      db.prepare("UPDATE files SET size_bytes = ?, sha256 = ? WHERE id = ?").run(
        png.length, createHash("sha256").update(png).digest("hex"), row.id
      );
    }
  }
  if (!logoFileId) {
    const png = readFileSync(LOGO_SRC);
    const fileUuid = randomUUID();
    const path = join(STORAGE_DIR, `${fileUuid}.png`);
    writeFileSync(path, png, { mode: 0o644 });
    const info = db
      .prepare(
        `INSERT INTO files (uuid, kind, mime, size_bytes, sha256, storage_path, uploaded_by)
         VALUES (?, 'logo', 'image/png', ?, ?, ?, NULL)`
      )
      .run(fileUuid, png.length, createHash("sha256").update(png).digest("hex"), `${fileUuid}.png`);
    logoFileId = Number(info.lastInsertRowid);
    setSetting.run("org_logo_file_id", String(logoFileId));
  }
  console.log(`[apply] Logo resmi: files.id=${logoFileId}`);

  // ---------- 2. Pengaturan data resmi ----------
  const official = {
    org_name_official: "Ikatan Persaudaraan Haji Indonesia (IPHI)",
    secretariat_address:
      "Gedung Persaudaraan Haji, Jl. Tegalan No. 1, Matraman, Jakarta Timur 13140",
    secretariat_phone: "(021) 8576645",
    secretariat_email: "ppiphi@yahoo.co.id",
  };
  for (const [k, v] of Object.entries(official)) setSetting.run(k, v);
  console.log("[apply] Pengaturan data resmi diperbarui:", Object.keys(official).join(", "));

  // ---------- 3. Unit akar Pengurus Pusat ----------
  const root = db
    .prepare("SELECT id FROM organizations WHERE level = 'pusat' AND deleted_at IS NULL ORDER BY id LIMIT 1")
    .get();
  if (root) {
    db.prepare(
      `UPDATE organizations
         SET address = 'Gedung Persaudaraan Haji, Jl. Tegalan No. 1, Matraman, Jakarta Timur 13140',
             phone = '(021) 8576645',
             email = 'ppiphi@yahoo.co.id',
             tenure_start = '2026-09-20',
             updated_at = datetime('now')
       WHERE id = ?`
    ).run(root.id);
    console.log(`[apply] Unit akar #${root.id}: alamat/kontak/masa bakti diperbarui`);

    // ---------- 4. Pengurus pusat (data publik) ----------
    const upd = db.prepare(
      `UPDATE organization_officers
         SET name = ?, sk_number = ?, start_date = '2026-09-20', updated_at = datetime('now')
       WHERE organization_id = ? AND position = ? AND is_active = 1`
    );
    const r1 = upd.run("Mayjen TNI (Pur) Dr. H. Ahmad Yani Basuki, M.Si.", null, root.id, "Ketua Umum");
    const r2 = upd.run("Abidinsyah Siregar", null, root.id, "Sekretaris Jenderal");
    // Bendahara Umum: tandai menunggu SK resmi, tanpa nama palsu
    const r3 = db
      .prepare(
        `UPDATE organization_officers
           SET name = '(Menunggu SK resmi Bendahara Umum)', sk_number = NULL,
               start_date = '2026-09-20', updated_at = datetime('now')
         WHERE organization_id = ? AND position = 'Bendahara Umum' AND is_active = 1
           AND name LIKE '%ISI DATA RESMI%'`
      )
      .run(root.id);
    console.log(`[apply] Pengurus: ketum=${r1.changes}, sekjen=${r2.changes}, bendahara=${r3.changes}`);
  }

  // ---------- 5. CMS profil & sejarah ----------
  const profil = `## Tentang IPHI

Ikatan Persaudaraan Haji Indonesia (IPHI) adalah organisasi kebajikan independen, berakidah Islam, dan berasaskan Pancasila — wadah persaudaraan para alumni haji Indonesia yang bertujuan memelihara dan mengupayakan pelestarian haji mabrur guna meningkatkan partisipasi umat dalam pembangunan bangsa.

**Berdiri:** melalui Muktamar 22–24 Sya'ban 1410 H, bertepatan 20–22 Maret 1990 M, di Jakarta.
**Kedudukan:** meliputi seluruh wilayah Republik Indonesia.
**Sekretariat Pusat:** Gedung Persaudaraan Haji, Jl. Tegalan No. 1, Matraman, Jakarta Timur 13140.
**Telp/Faks:** (021) 8576645  ·  **Email:** ppiphi@yahoo.co.id
**Merek & logo:** terdaftar pada Direktorat Jenderal Kekayaan Intelektual Kemenkumham RI (IDM000993315, 1 September 2022).

Logo IPHI menggambarkan Ka'bah dengan kubah masjid dan lingkaran rantai berwarna hijau, kuning, hitam, dan putih, bertuliskan nama "Ikatan Persaudaraan Haji Indonesia (IPHI)" dalam satu kesatuan.

## Tugas & Fungsi

- Penyuluhan, pembimbingan, dan pembinaan kepada calon jemaah haji dan para haji Indonesia.
- Wahana penghimpun potensi para haji, penyerap dan penyalur aspirasi umat.
- Mempererat ukhuwah Islamiyah serta ikut menyukseskan program pembangunan bangsa.

*Catatan: halaman ini dikelola administrator melalui CMS; narasi resmi final disahkan pengurus pusat.*`;

  const sejarah = `## Sejarah IPHI

IPHI didirikan melalui Muktamar pada 22–24 Sya'ban 1410 H, bertepatan 20–22 Maret 1990 M, di Jakarta, diprakarsai oleh organisasi persaudaraan haji yang ada saat itu. Ketua Umum pertama adalah almarhum Dr. H. Sulastomo, yang memimpin dua periode sejak organisasi berdiri.

Di antara kiprah IPHI: ikut memprakarsai berdirinya Rumah Sakit Haji di empat embarkasi (Jakarta, Surabaya, Medan, dan Ujung Pandang), mendirikan bank prakreditan rakyat, menerbitkan Majalah Amanah, serta menyelenggarakan Turnamen Golf Amal IPHI.

Pada 1 September 2022, merek dan logo IPHI resmi tercatat di Direktorat Jenderal Kekayaan Intelektual Kemenkumham RI dengan nomor IDM000993315 — hanya organisasi yang berhak menggunakan merek IPHI.

Muktamar VIII (20 September 2026, Jakarta) memilih kembali Mayjen TNI (Pur) Dr. H. Ahmad Yani Basuki, M.Si. sebagai Ketua Umum Pengurus Pusat IPHI periode 2026–2031.

*Catatan: narasi sejarah lengkap dan dokumen resmi ditambahkan pengurus pusat melalui CMS.*`;

  const upPage = db.prepare("UPDATE content_pages SET body = ?, updated_at = datetime('now') WHERE slug = ?");
  let hasUpdated = "updated_at" in (db.prepare("SELECT * FROM content_pages LIMIT 1").get() ?? { updated_at: 1 });
  if (!hasUpdated) {
    // skema tanpa updated_at -> hanya body
    upPage = db.prepare("UPDATE content_pages SET body = ? WHERE slug = ?");
    upPage.run(profil, "profil"); upPage.run(sejarah, "sejarah");
  } else {
    upPage.run(profil, "profil");
    upPage.run(sejarah, "sejarah");
  }
  console.log("[apply] CMS profil & sejarah diperbarui");

  // ---------- 6. Audit ----------
  db.prepare(
    `INSERT INTO audit_logs (actor_label, action, entity_type, entity_id, metadata)
     VALUES ('Inisialisasi Data Resmi (riset publik)', 'settings.official_data_apply', 'system_settings', 'org_logo_file_id', ?)`
  ).run(
    JSON.stringify({
      note: "Data resmi IPHI diisi dari sumber publik; SK resmi & keputusan pengurus menyusul",
      sources: [
        "ihram.republika.co.id — merek & logo IPHI terdaftar Kemenkumham IDM000993315 (1 Sep 2022)",
        "repository.umj.ac.id SK PW IPHI Jateng — letterhead Gedung Persaudaraan Haji, Jl. Tegalan No. 1 Matraman Jakarta Timur 13140, Telp/Fax (021) 8576645",
        "repository.radenintan.ac.id SK PW IPHI Lampung — email ppiphi@yahoo.co.id / ppiphi2@gmail.com",
        "hajinews.co.id — AD/ART: Muktamar 22-24 Sya'ban 1410 H / 20-22 Maret 1990; Ketua Umum Mayjen TNI (Pur) Dr. H. Ahmad Yani Basuki, M.Si.",
        "khazanah.republika.co.id — Muktamar VIII 20 Sep 2026 Jakarta, Ahmad Yani Basuki 2026-2031, formatur Abidinsyah Siregar dkk",
        "kemenag.go.id — Dr. H. Sulastomo Ketua Umum pertama (dua periode)",
      ],
      logoFileId,
    })
  );
});

run();
console.log("[apply] Selesai tanpa galat.");
db.close();
