/**
 * SMOKE TEST klien Prisma 8 (berbasis kontrak) — jalur cutover Vercel/Postgres.
 *
 * Memastikan klien @prisma/orm-sqlite memuat kontrak prisma/schema.json dan
 * membaca data nyata dari SQLite yang sama dengan layer aktif (src/lib/db.ts).
 * Ditulis sebagai ESM .mjs murni: runner TS (tsx/esbuild) mengubah semantik
 * import attribute JSON dan mematahkan koneksi lazy driver.
 *
 * Pemakaian: node scripts/smoke-prisma8.mjs
 */
import sqlite from "@prisma/orm-sqlite/runtime";
import { contractFromJson } from "@prisma/orm-sqlite/static";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const contract = contractFromJson(
  JSON.parse(readFileSync(join(ROOT, "prisma/schema.json"), "utf8"))
);
const db = sqlite({ contract, path: join(ROOT, "data", "siphi.db") });

const org = await db.orm.organizations.where({}).first();
console.log(
  "[prisma8] organizations:",
  org ? `#${org.id} ${org.name}` : "EMPTY"
);

const users = await db.orm.users.where({}).all();
console.log(`[prisma8] users: ${users.length} akun terbaca lewat kontrak`);

const anggota = await db.orm.members.where({}).all();
console.log(
  `[prisma8] members: ${anggota.length} baris — contoh:`,
  anggota[0]
    ? `${anggota[0].fullName ?? "(nama)"} / ${anggota[0].memberNumber ?? "(kta)"}`
    : "-"
);

await db.close();
console.log("[prisma8] SMOKE OK — klien kontrak Prisma 8 berfungsi penuh");
