import "dotenv/config";
import { defineConfig as sqliteConfig } from "@prisma/orm-sqlite/config";
import { definePrismaConfig } from "prisma/config";

/**
 * Konfigurasi Prisma 8 (CLI berbasis kontrak) — SIPHI.
 *
 * Prisma 8 tidak lagi memakai blok `datasource` di schema.prisma dan tidak ada
 * `prisma generate`; koneksi database dan lokasi kontrak dideklarasikan di sini.
 *
 * Alur: edit prisma/schema.prisma -> `npm run prisma:emit` (menghasilkan
 * prisma/schema.json + prisma/schema.d.ts yang di-commit) -> klien runtime di
 * src/lib/prisma.ts membaca kontrak tersebut.
 *
 * Koneksi:
 * - Lokal/dev  : SQLite di data/siphi.db (satu sumber data dengan layer aktif
 *                src/lib/db.ts yang memakai better-sqlite3 langsung).
 * - Produksi   : Vercel + Prisma Postgres menyuntik POSTGRES_PRISMA_URL otomatis
 *                dari integrasi marketplace; cutover ke
 *                @prisma/orm-postgres/config + @prisma/orm-postgres/runtime
 *                (ganti import di berkas ini dan src/lib/prisma.ts — lihat
 *                docs/VERCEL-DEPLOY.md).
 */
const connection =
  process.env.POSTGRES_PRISMA_URL ??
  process.env.PRISMA_MIGRATE_URL ??
  process.env.DATABASE_URL ??
  "file:./data/siphi.db";

export default definePrismaConfig({
  orm: sqliteConfig({
    contract: "./prisma/schema.prisma",
    db: { connection },
  }),
});
