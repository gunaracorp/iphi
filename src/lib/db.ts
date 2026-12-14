/**
 * Koneksi database SIPHI untuk runtime aplikasi (server-side).
 *
 * SQLite + WAL di development; skema SQL standar siap dimigrasi ke PostgreSQL.
 * Lihat docs/ARCHITECTURE.md bagian "Keputusan database".
 *
 * ── BOOTSTRAP RUNTIME (anti-"Ups") ──────────────────────────────────────────
 * Di lingkungan serverless (Vercel/Lambda) filesystem project bersifat
 * read-only dan folder data/ tidak ikut bundle. Tanpa persiapan, permintaan
 * pertama akan gagal membuka database dan seluruh halaman jatuh ke halaman
 * error ("Ups — Terjadi Kendala Sementara"). Karena itu modul ini:
 *
 *   1. Pada Vercel: memakai direktori writable /tmp/siphi/ (bukan ./data).
 *   2. Cold start pertama: membuat skema dari migrasi TERSEMAT
 *      (src/generated/migrations.generated.ts — tanpa readFileSync) lalu
 *      menjalankan seed data awal (scripts/lib/seed-core.mjs — satu sumber
 *      dengan `npm run db:seed`).
 *   3. Idempoten: tabel schema_migrations + setting seed_version menjaga agar
 *      bootstrap tidak dijalankan dua kali pada database yang sudah siap.
 *   4. Bila semua upaya gagal (mis. /tmp terlarang): fallback ke SQLite
 *      in-memory supaya situs TETAP HIDUP menampilkan data demo — bukan
 *      halaman error. Log console mencatat degradasi ini.
 *
 * Catatan penting Vercel: SQLite di /tmp bersifat EPHEMERAL (hilang saat
 * instance di-recycle; setiap instance punya salinannya sendiri). Mode ini
 * cocok untuk demo/preview. Untuk data produksi yang persisten gunakan
 * Prisma Postgres — lihat docs/VERCEL-DEPLOY.md.
 */
import Database from "better-sqlite3";
import { join, dirname } from "node:path";
import { mkdirSync } from "node:fs";
import { seedDatabase } from "../../scripts/lib/seed-core.mjs";
import { MIGRATIONS } from "../generated/migrations.generated";

declare global {
  // eslint-disable-next-line no-var
  var __siphiDb: Database.Database | undefined;
  // eslint-disable-next-line no-var
  var __siphiDbMode: string | undefined;
}

/** Lingkungan serverless (Vercel mengeset VERCEL=1 di runtime build & fungsi). */
function isServerless(): boolean {
  return !!process.env.VERCEL;
}

function resolveDbPath(): string {
  // Vercel: /tmp adalah satu-satunya lokasi writable; ./data tidak ada & read-only.
  if (isServerless() && !process.env.DATABASE_PATH) {
    return join("/tmp", "siphi", "siphi.db");
  }
  const configured = process.env.DATABASE_PATH || "./data/siphi.db";
  if (configured.startsWith("./")) {
    // Relatif terhadap root proyek (turbopackIgnore: nilai env runtime, bukan aset build)
    const root = process.cwd();
    return join(root, /* turbopackIgnore: true */ configured.replace("./", ""));
  }
  return configured;
}

/**
 * Menjalankan migrasi dari modul TERSEMAT (idempoten, ber-ledger).
 * Kontrak identik dengan scripts/db-migrate.mjs agar database lokal
 * (dikelola CLI) dan database runtime (dikelola auto-bootstrap) berperilaku sama.
 */
function runMigrations(db: Database.Database, label: string): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
  const applied = new Set(
    (db.prepare("SELECT filename FROM schema_migrations").all() as Array<{ filename: string }>).map(
      (r) => r.filename
    )
  );
  let ran = 0;
  for (const migration of MIGRATIONS) {
    if (applied.has(migration.filename)) continue;
    const apply = db.transaction(() => {
      db.exec(migration.sql);
      db.prepare("INSERT INTO schema_migrations (filename) VALUES (?)").run(migration.filename);
    });
    apply();
    ran++;
  }
  if (ran > 0) console.log(`[db:${label}] ${ran} migrasi diterapkan (runtime bootstrap).`);
}

/** Seed data awal via SATU SUMBER yang sama dengan `npm run db:seed`. */
function runSeed(db: Database.Database, label: string): void {
  const adminEnv = process.env.SEED_ADMIN_PASSWORD;
  const demoEnv = process.env.SEED_DEMO_PASSWORD;
  const creds = seedDatabase(db, {
    adminPassword: adminEnv || undefined,
    demoPassword: demoEnv || undefined,
  });
  if (creds.length === 0) return;

  console.log(`[db:${label}] seed runtime selesai — akun utama siap (superadmin & demo anggota).`);

  // Bila password tidak disuntik via env, password acak yang dibuat otomatis
  // dicetak SEKALI ke log runtime (private, hanya pemilik project yang bisa
  // melihat log Vercel) agar pemilik situs tetap dapat login & langsung
  // mengganti password (must_change_password aktif pada akun tersebut).
  const find = (login: string) => creds.find((c) => c.login === login);
  const admin = find("superadmin@siphi-dev.local");
  const demo = find("anggota.demo@siphi-dev.local");
  if (!adminEnv && admin) {
    console.log(`[db:${label}] KREDENSIAL superadmin@siphi-dev.local : ${admin.password}`);
    console.log(
      `[db:${label}] (Rekomendasi: set env SEED_ADMIN_PASSWORD di Vercel agar password tak acak.)`
    );
  }
  if (!demoEnv && demo) {
    console.log(`[db:${label}] KREDENSIAL anggota.demo@siphi-dev.local : ${demo.password}`);
  }
}

/** Buka koneksi + bootstrap (migrasi & seed) dengan konfigurasi pragmas standar. */
function openPrepared(path: string, label: string): Database.Database {
  const isMemory = path === ":memory:";
  if (!isMemory) mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");
  try {
    runMigrations(db, label);
    runSeed(db, label);
  } catch (err) {
    db.close();
    throw err;
  }
  return db;
}

/**
 * Koneksi database runtime — selalu berhasil mengembalikan koneksi yang SIAP.
 * Urutan strategi: file konfigurasi (/tmp di Vercel) → fallback in-memory.
 */
export function getDb(): Database.Database {
  if (globalThis.__siphiDb) return globalThis.__siphiDb;

  const path = resolveDbPath();
  try {
    const db = openPrepared(path, "primary");
    globalThis.__siphiDb = db;
    globalThis.__siphiDbMode = path === ":memory:" ? "memory-fallback" : path;
    return db;
  } catch (err) {
    // Degradasi terkendali: situs tetap hidup dengan data demo in-memory,
    // alih-alih halaman error untuk setiap pengunjung.
    console.error(
      `[db] GAGAL membuka database utama (${path}) — fallback SQLite in-memory.`,
      err instanceof Error ? err.message : err
    );
    const db = openPrepared(":memory:", "fallback");
    globalThis.__siphiDb = db;
    globalThis.__siphiDbMode = "memory-fallback";
    return db;
  }
}

/** Mode koneksi aktif — berguna untuk halaman status/diagnostik internal. */
export function getDbMode(): string {
  return globalThis.__siphiDbMode ?? "belum-dibuka";
}

/** Util tanggal UTC "YYYY-MM-DD HH:MM:SS" konsisten dengan default SQLite */
export function now(): string {
  return new Date().toISOString().slice(0, 19).replace("T", " ");
}
