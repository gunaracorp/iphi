/**
 * Koneksi database SIPHI untuk runtime aplikasi (server-side).
 * SQLite + WAL di development; skema SQL standar siap dimigrasi ke PostgreSQL.
 * Lihat docs/ARCHITECTURE.md bagian "Keputusan database".
 */
import Database from "better-sqlite3";
import { join, dirname } from "node:path";
import { mkdirSync } from "node:fs";

declare global {
  // eslint-disable-next-line no-var
  var __siphiDb: Database.Database | undefined;
}

function resolveDbPath(): string {
  const configured = process.env.DATABASE_PATH || "./data/siphi.db";
  if (configured.startsWith("./")) {
    // Relatif terhadap root proyek (turbopackIgnore: nilai env runtime, bukan aset build)
    const root = process.cwd();
    return join(root, /* turbopackIgnore: true */ configured.replace("./", ""));
  }
  return configured;
}

export function getDb(): Database.Database {
  if (globalThis.__siphiDb) return globalThis.__siphiDb;
  const path = resolveDbPath();
  mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");
  globalThis.__siphiDb = db;
  return db;
}

/** Util tanggal UTC "YYYY-MM-DD HH:MM:SS" konsisten dengan default SQLite */
export function now(): string {
  return new Date().toISOString().slice(0, 19).replace("T", " ");
}
