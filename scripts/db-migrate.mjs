/**
 * Runner migrasi database SIPHI.
 * Menjalankan file SQL di database/migrations/ secara berurutan.
 * Idempoten: aman dijalankan ulang (CREATE TABLE IF NOT EXISTS, dsb).
 *
 * Penggunaan: npm run db:migrate
 */
import Database from "better-sqlite3";
import { readFileSync, readdirSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import "./lib/env-loader.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const DATA_DIR = join(ROOT, "data");
const DB_PATH = process.env.DATABASE_PATH
  ? join(ROOT, process.env.DATABASE_PATH.replace("./", ""))
  : join(DATA_DIR, "siphi.db");

mkdirSync(dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

// Tabel pelacak migrasi
db.exec(`
  CREATE TABLE IF NOT EXISTS schema_migrations (
    filename TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

const MIGRATIONS_DIR = join(ROOT, "database", "migrations");
const files = readdirSync(MIGRATIONS_DIR)
  .filter((f) => f.endsWith(".sql"))
  .sort();

const applied = new Set(
  db.prepare("SELECT filename FROM schema_migrations").all().map((r) => r.filename)
);

let ran = 0;
for (const file of files) {
  if (applied.has(file)) continue;
  const sql = readFileSync(join(MIGRATIONS_DIR, file), "utf-8");
  const apply = db.transaction(() => {
    db.exec(sql);
    db.prepare("INSERT INTO schema_migrations (filename) VALUES (?)").run(file);
  });
  apply();
  ran++;
  console.log(`[migrate] diterapkan: ${file}`);
}

if (ran === 0) console.log("[migrate] semua migrasi sudah diterapkan — tidak ada perubahan.");
else console.log(`[migrate] selesai: ${ran} migrasi baru diterapkan ke ${DB_PATH}`);

db.close();
