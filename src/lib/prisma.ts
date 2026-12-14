/**
 * KLIEN PRISMA 8 (berbasis kontrak) — jalur data untuk cutover PostgreSQL/Vercel.
 *
 * Prisma 8 tidak lagi memiliki langkah `prisma generate`/klien hasil-generate.
 * Kontrak data (prisma/schema.json + prisma/schema.d.ts, keduanya di-commit)
 * dimuat langsung oleh klien runtime @prisma/orm-sqlite — nol build-step.
 *
 * Layer data AKTIF aplikasi saat ini memakai better-sqlite3 (src/lib/db.ts) —
 * cepat, sinkron, cocok untuk monolit self-host (ZCode Sites/Docker). Klien
 * Prisma 8 disiapkan sebagai jalur produksi Vercel + Prisma Postgres:
 *
 *   1. Set DATABASE_URL (dev) atau POSTGRES_PRISMA_URL (Vercel — disuntik
 *      otomatis oleh integrasi marketplace Prisma).
 *   2. `prisma db init` membuat skema 45 tabel di database tujuan (aditif +
 *      menandatangani database dengan kontrak).
 *   3. Ganti pemanggilan getDb() -> `db.orm.<model>.where(...)` per modul
 *      secara bertahap.
 *
 * Lokal/dev membuka FILE SQLite YANG SAMA dengan layer aktif — satu sumber
 * data, dua akses API. Untuk Postgres (Vercel), tukar ke @prisma/orm-postgres
 * (lihat docs/VERCEL-DEPLOY.md — perubahan hanya di berkas ini + prisma.config.ts).
 */
import { join } from "node:path";
import sqlite from "@prisma/orm-sqlite/runtime";
import { contractFromJson } from "@prisma/orm-sqlite/static";
import type { Contract } from "../../prisma/schema.d.js";
import contractJson from "../../prisma/schema.json" with { type: "json" };

const globalForPrisma = globalThis as unknown as { __siphiPrisma?: SiphiDb };

/** Kontrak data tervalidasi (sekali per proses, dipakai bersama semua klien). */
export const contract = contractFromJson<Contract>(contractJson);

/** Resolusi path file SQLite konsisten dengan konvensi src/lib/db.ts. */
function resolveSqlitePath(): string {
  const configured = process.env.DATABASE_URL ?? "file:./data/siphi.db";
  if (configured.startsWith("file:./")) {
    return join(process.cwd(), configured.slice("file:./".length));
  }
  if (configured.startsWith("file:")) {
    return configured.slice("file:".length);
  }
  return configured;
}

/**
 * Klien Prisma 8 — lazy, membuka database pada query pertama.
 * Query: `db.orm.anggota.where({ kta }).first()`
 */
export function getDb(): SiphiDb {
  if (globalForPrisma.__siphiPrisma) return globalForPrisma.__siphiPrisma;
  const client = sqlite({ contract, path: resolveSqlitePath() });
  globalForPrisma.__siphiPrisma = client;
  return client;
}

/** Alias kompatibilitas untuk dokumen cutover yang lebih lama. */
export const getPrisma = getDb;

export type SiphiDb = ReturnType<typeof sqlite<Contract>>;
