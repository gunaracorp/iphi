import "dotenv/config";
import { defineConfig } from "prisma/config";

/**
 * Konfigurasi Prisma 7 (CLI) — SIPHI.
 * - Skema: prisma/schema.prisma (di-generate dari skema SQLite hidup oleh
 *   scripts/generate-prisma-schema.mjs).
 * - URL migrasi di sini (Prisma 7 tidak lagi memakai `url` di schema).
 *   Lokal/dev: file SQLite. Produksi (Vercel + Prisma Postgres):
 *   POSTGRES_PRISMA_URL yang disuntik integrasi marketplace.
 */
export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url:
      process.env.POSTGRES_PRISMA_URL ??
      process.env.PRISMA_MIGRATE_URL ??
      process.env.DATABASE_URL ??
      "file:./data/siphi.db",
  },
});
