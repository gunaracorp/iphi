/**
 * SEED SIPHI — data awal sistem + data pengembangan fiktif.
 *
 * WRAPPER tipis di sekitar scripts/lib/seed-core.mjs (sumber tunggal seed):
 * membuka database lokal, menjalankan seed, lalu menulis kredensial ke
 * docs/INITIAL-CREDENTIALS-DEV.txt (khusus lingkungan pengembangan lokal).
 *
 * Bootstrap runtime yang sama juga dipakai otomatis oleh aplikasi saat
 * berjalan di serverless/Vercel (lihat src/lib/db.ts).
 *
 * Jalankan: npm run db:seed   (idempoten: lewati bila sudah ter-seed)
 */
import Database from "better-sqlite3";
import { writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { seedDatabase } from "./lib/seed-core.mjs";
import "./lib/env-loader.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const DB_PATH = process.env.DATABASE_PATH
  ? join(ROOT, process.env.DATABASE_PATH.replace("./", ""))
  : join(ROOT, "data", "siphi.db");

mkdirSync(dirname(DB_PATH), { recursive: true });
const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

const creds = seedDatabase(db);

if (creds.length === 0) {
  console.log("[seed] Database sudah pernah di-seed. Lewati (gunakan db:reset untuk mulai dari nol).");
  db.close();
  process.exit(0);
}

// ============================================================
// KREDENSIAL AWAL (sekali saja, file lokal, wajib diganti)
// ============================================================
const now = () => new Date().toISOString().slice(0, 19).replace("T", " ");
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
