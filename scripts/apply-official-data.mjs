/**
 * TERAPKAN KONTEN RESMI IPHI (hasil riset sumber publik terverifikasi)
 * ke database SIPHI yang SUDAH BERJALAN.
 *
 * Untuk database BARU, konten yang sama sudah ditanam oleh
 * scripts/lib/seed-core.mjs (bootstrap otomatis) — berkas ini untuk
 * menyegarkan database lama tanpa menjalankan ulang seed.
 *
 * Yang dilakukan:
 *  1. Logo resmi IPHI (PNG transparan hasil olahan) -> files(kind='logo') + setting org_logo_file_id
 *  2. Pengaturan Data Resmi Organisasi (nama, sekretariat, telepon, email)
 *  3. Unit akar (PP IPHI): alamat, kontak, SK hasil Muktamar VIII, masa bakti 2026-09-20 s.d. 2031-09-19
 *  4. Pengurus pusat terverifikasi:
 *     - Ketua Umum          : Mayjen TNI (Purn.) Dr. H. Ahmad Yani Basuki, M.Si.
 *     - Sekretaris Jenderal : Dr. H. Abidinsyah Siregar, DHSM., MBA., M.Kes.
 *     - Bendahara Umum      : hanya diganti bila masih placeholder (nama asli admin tidak disentuh)
 *  5. Halaman CMS: profil, sejarah, visi-misi (segarkan) + ad-art (baru, INSERT OR IGNORE)
 *  6. Berita hasil Muktamar VIII (INSERT bila slug belum ada)
 *  7. Jejak audit dengan daftar sumber
 *
 * Idempoten: aman dijalankan berulang.
 * Jalankan: node scripts/apply-official-data.mjs
 */
import Database from "better-sqlite3";
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID, createHash } from "node:crypto";
import {
  PUSAT_ORG,
  PUSAT_OFFICERS,
  CMS_PROFIL,
  CMS_SEJARAH,
  CMS_VISI_MISI,
  CMS_AD_ART,
  NEWS_MUKTAMAR_VIII,
  SOURCES,
} from "./lib/official-content.mjs";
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
    secretariat_address: PUSAT_ORG.address,
    secretariat_phone: PUSAT_ORG.phone,
    secretariat_email: PUSAT_ORG.email,
  };
  for (const [k, v] of Object.entries(official)) setSetting.run(k, v);
  console.log("[apply] Pengaturan data resmi diperbarui:", Object.keys(official).join(", "));

  // ---------- 3. Unit akar Pengurus Pusat (Muktamar VIII) ----------
  const root = db
    .prepare("SELECT id FROM organizations WHERE level = 'pusat' AND deleted_at IS NULL ORDER BY id LIMIT 1")
    .get();
  if (root) {
    db.prepare(
      `UPDATE organizations
         SET name = ?, address = ?, phone = ?, email = ?,
             tenure_start = ?, tenure_end = ?, sk_number = ?, sk_date = ?,
             updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      PUSAT_ORG.name,
      PUSAT_ORG.address,
      PUSAT_ORG.phone,
      PUSAT_ORG.email,
      PUSAT_ORG.tenureStart,
      PUSAT_ORG.tenureEnd,
      PUSAT_ORG.skNumber,
      PUSAT_ORG.skDate,
      root.id
    );
    console.log(`[apply] Unit akar #${root.id}: nama/kontak/SK/masa bakti 2026–2031 diperbarui`);

    // ---------- 4. Pengurus pusat terverifikasi ----------
    const upd = db.prepare(
      `UPDATE organization_officers
         SET name = ?, sk_number = NULL, start_date = ?, updated_at = datetime('now')
       WHERE organization_id = ? AND position = ? AND is_active = 1`
    );
    const realOfficers = PUSAT_OFFICERS.filter((o) => !o.name.startsWith("(Menunggu"));
    for (const o of realOfficers) {
      const r = upd.run(o.name, o.startDate, root.id, o.position);
      console.log(`[apply] ${o.position}: ${r.changes} baris diperbarui`);
    }
    // Bendahara Umum: ganti HANYA bila masih placeholder — nama asli dari admin tidak disentuh
    const r3 = db
      .prepare(
        `UPDATE organization_officers
           SET name = ?, sk_number = NULL, start_date = ?, updated_at = datetime('now')
         WHERE organization_id = ? AND position = 'Bendahara Umum' AND is_active = 1
           AND (name LIKE '%ISI DATA RESMI%' OR name LIKE '(Menunggu%')`
      )
      .run(
        PUSAT_OFFICERS.find((o) => o.position === "Bendahara Umum")?.name ?? "(Menunggu pengesahan SK resmi dari PP IPHI)",
        PUSAT_ORG.tenureStart,
        root.id
      );
    console.log(`[apply] Bendahara Umum (placeholder): ${r3.changes} baris diperbarui`);
  }

  // ---------- 5. Halaman CMS resmi ----------
  const hasUpdatedAt = "updated_at" in (db.prepare("SELECT * FROM content_pages LIMIT 1").get() ?? { updated_at: 1 });
  const updPage = hasUpdatedAt
    ? db.prepare("UPDATE content_pages SET body = ?, updated_at = datetime('now') WHERE slug = ?")
    : db.prepare("UPDATE content_pages SET body = ? WHERE slug = ?");
  updPage.run(CMS_PROFIL, "profil");
  updPage.run(CMS_SEJARAH, "sejarah");
  updPage.run(CMS_VISI_MISI, "visi-misi");
  db.prepare("INSERT OR IGNORE INTO content_pages (slug, title, body) VALUES (?, ?, ?)").run(
    "ad-art",
    "AD/ART dan Hasil Muktamar",
    CMS_AD_ART
  );
  console.log("[apply] CMS profil/sejarah/visi-misi disegarkan; ad-art dipastikan tersedia");

  // ---------- 6. Berita hasil Muktamar VIII ----------
  const existsNews = db.prepare("SELECT id FROM news_articles WHERE slug = ?").get(NEWS_MUKTAMAR_VIII.slug);
  if (!existsNews) {
    db.prepare(
      `INSERT INTO news_articles (uuid, slug, title, excerpt, body, category, is_published, published_at, organization_id)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?, (SELECT id FROM organizations WHERE level = 'pusat' AND deleted_at IS NULL ORDER BY id LIMIT 1))`
    ).run(
      randomUUID(),
      NEWS_MUKTAMAR_VIII.slug,
      NEWS_MUKTAMAR_VIII.title,
      NEWS_MUKTAMAR_VIII.excerpt,
      NEWS_MUKTAMAR_VIII.body,
      NEWS_MUKTAMAR_VIII.category,
      NEWS_MUKTAMAR_VIII.publishedAt
    );
    console.log("[apply] Berita Muktamar VIII ditambahkan");
  } else {
    console.log("[apply] Berita Muktamar VIII sudah ada — dilewati");
  }

  // ---------- 7. Audit ----------
  db.prepare(
    `INSERT INTO audit_logs (actor_label, action, entity_type, entity_id, metadata)
     VALUES ('Inisialisasi Data Resmi (riset publik)', 'settings.official_data_apply', 'system_settings', 'org_logo_file_id', ?)`
  ).run(
    JSON.stringify({
      note: "Konten resmi IPHI (Muktamar VIII 2026) dari sumber publik terverifikasi; SK resmi menyusul",
      sources: SOURCES,
      logoFileId,
    })
  );
});

run();
console.log("[apply] Selesai tanpa galat.");
db.close();
