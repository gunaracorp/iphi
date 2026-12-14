/**
 * KLIEN PRISMA (singleton) — jalur data untuk cutover PostgreSQL/Vercel.
 *
 * Layer data AKTIF aplikasi saat ini memakai better-sqlite3 (src/lib/db.ts) —
 * cepat, sinkron, dan cocok untuk monolit self-host (ZCode Sites/Docker).
 * Prisma disiapkan sebagai jalur produksi Vercel + Prisma Postgres:
 *
 *   1. Set DATABASE_URL (dev) atau POSTGRES_PRISMA_URL (Vercel — disuntik
 *      otomatis oleh integrasi marketplace Prisma).
 *   2. `prisma db push` membuat skema 45 tabel di database tujuan.
 *   3. Ganti pemanggilan getDb() -> getPrisma() per modul secara bertahap.
 *
 * Lokal/dev memakai driver adapter @prisma/adapter-better-sqlite3 yang membuka
 * FILE SQLite YANG SAMA dengan layer aktif — satu sumber data, dua akses API.
 * Untuk Postgres, ganti adapter ke @prisma/adapter-pg (lihat docs/VERCEL-DEPLOY.md).
 */
import { join } from "node:path";
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

const globalForPrisma = globalThis as unknown as { __siphiPrisma?: PrismaClient };

/** Resolusi URL SQLite konsisten dengan konvensi src/lib/db.ts */
function resolveSqliteUrl(): string {
  const configured = process.env.DATABASE_URL ?? "file:./data/siphi.db";
  if (configured.startsWith("file:./")) {
    return "file:" + join(process.cwd(), configured.slice("file:./".length));
  }
  return configured;
}

/** Klien Prisma dengan driver adapter (Prisma 7 rust-free). */
export function getPrisma(): PrismaClient {
  if (globalForPrisma.__siphiPrisma) return globalForPrisma.__siphiPrisma;
  const adapter = new PrismaBetterSqlite3({ url: resolveSqliteUrl() });
  const client = new PrismaClient({ adapter });
  globalForPrisma.__siphiPrisma = client;
  return client;
}

export type PrismaDb = PrismaClient;
