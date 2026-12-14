/**
 * Normalisasi files.storage_path → hanya nama file (portabel antar mesin/deploy).
 * Pemakaian: node scripts/normalize-storage-paths.mjs [path-db]
 */
import Database from "better-sqlite3";

const dbPath = process.argv[2] || "./data/siphi.db";
const db = new Database(dbPath);
db.pragma("journal_mode = WAL");

const rows = db.prepare("SELECT id, storage_path FROM files").all();
let changed = 0;
for (const r of rows) {
  const base = String(r.storage_path).split(/[\\/]/).pop();
  if (base && base !== r.storage_path) {
    db.prepare("UPDATE files SET storage_path = ? WHERE id = ?").run(base, r.id);
    changed++;
  }
}
console.log(`Dinormalisasi ${changed} dari ${rows.length} baris files`);
db.close();
