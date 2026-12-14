/**
 * GENERATOR prisma/schema.prisma dari skema SQLite SIPHI yang hidup.
 * Menjamin kontrak Prisma selalu mirror dengan database nyata (6 migrasi + seed).
 *
 * Pemakaian: DATABASE_PATH=./data/siphi.db node scripts/generate-prisma-schema.mjs
 * Hasil: prisma/schema.prisma (commit), lalu `npm run prisma:emit` untuk
 * memperbarui prisma/schema.json + prisma/schema.d.ts (keduanya juga di-commit).
 *
 * Prisma 8: tanpa blok generator/datasource; direktif "// use prisma-8" wajib
 * sebagai penanda PSL v8 (kontrak), koneksi dideklarasikan di prisma.config.ts.
 *
 * Konvensi:
 *  - PK INTEGER AUTOINCREMENT -> Int @id @default(autoincrement())
 *  - PK lain                  -> @id saja
 *  - UNIQUE kolom tunggal     -> @unique
 *  - FK dicatat sebagai komentar /// (relasi eksplisit menyusul saat cutover)
 */
import Database from "better-sqlite3";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const dbPath = process.env.DATABASE_PATH
  ? join(ROOT, process.env.DATABASE_PATH.replace("./", ""))
  : join(ROOT, "data", "siphi.db");
const db = new Database(dbPath, { readonly: true });

const tables = db
  .prepare("SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
  .all();

const camel = (s) => s.replace(/_+([a-zA-Z0-9])/g, (_, c) => c.toUpperCase());
const prismaType = (decl) => {
  const d = decl.toUpperCase();
  if (d.includes("INT")) return "Int";
  if (d.includes("REAL") || d.includes("FLOA") || d.includes("DOUB") || d.includes("NUME")) return "Float";
  if (d.includes("BLOB")) return "Bytes";
  return "String";
};
const sanitizeIdent = (s) => s.replace(/[^A-Za-z0-9_]/g, "_");

let out = `// use prisma-8
//
// prisma/schema.prisma — KONTRAK DATA SIPHI (Prisma 8, berbasis kontrak).
// GENERATE OTOMATIS oleh scripts/generate-prisma-schema.mjs dari skema SQLite hidup.
// Setelah menjalankan ulang skrip ini, jalankan \`npm run prisma:emit\` agar
// prisma/schema.json + prisma/schema.d.ts (klien runtime) ikut diperbarui.
//
// Lokal/dev : SQLite via @prisma/orm-sqlite (klien: sqlite({ contract, path }))
// Produksi  : PostgreSQL via @prisma/orm-postgres (Vercel + Prisma Postgres,
//             lihat docs/VERCEL-DEPLOY.md)
//
// Catatan desain: FK saat ini dipetakan sebagai kolom skalar berkom komentar
// /// FK -> tabel.kolom. Deklarasi relasi eksplisit menyusul pada tahap cutover
// Postgres agar tidak mengubah perilaku layer SQLite yang sedang berjalan.
`;

for (const t of tables) {
  const name = t.name;
  const cols = db.prepare(`PRAGMA table_info(${JSON.stringify(name)})`).all();
  // PK komposit? kumpulkan
  const pkCols = cols.filter((c) => c.pk > 0).sort((a, b) => a.pk - b.pk);
  const autoinc = /AUTOINCREMENT/i.test(t.sql ?? "") && pkCols.length === 1;
  // UNIQUE kolom tunggal (origin 'u')
  const uniques = new Set();
  const idx = db.prepare(`PRAGMA index_list(${JSON.stringify(name)})`).all();
  for (const i of idx) {
    if (i.origin !== "u" && i.origin !== "pk") continue;
    const colsIdx = db.prepare(`PRAGMA index_info(${JSON.stringify(i.name)})`).all();
    if (colsIdx.length === 1 && i.origin === "u") uniques.add(colsIdx[0].name);
  }

  out += `\nmodel ${sanitizeIdent(camel(name))} {\n`;
  for (const c of cols) {
    const isPk = c.pk > 0;
    let field = sanitizeIdent(camel(c.name));
    const mapAttr = field !== c.name ? ` @map("${c.name}")` : "";
    let attrs = "";
    if (isPk && autoinc && prismaType(c.type) === "Int") attrs += " @id @default(autoincrement())";
    else if (isPk && pkCols.length === 1) attrs += " @id";
    if (uniques.has(c.name) && !isPk) attrs += " @unique";
    // Parse default SQLite sederhana (angka & string literal; Prisma butuh kutip-ganda)
    const dflt = c.dflt_value;
    if (dflt !== null && !isPk) {
      if (/^-?\d+(\.\d+)?$/.test(dflt)) attrs += ` @default(${dflt})`;
      else if (/^'[^']*'$/.test(dflt)) attrs += ` @default("${dflt.slice(1, -1)}")`;
    }
    if (c.name.endsWith("_id") && !isPk) {
      out += `  /// FK -> ${c.name.replace(/_id$/, "")} table\n`;
    }
    out += `  ${field} ${prismaType(c.type)}${mapAttr}${attrs}\n`;
  }
  if (pkCols.length > 1) {
    out += `  @@id([${pkCols.map((c) => camel(c.name)).join(", ")}])\n`;
  }
  if (camel(name) !== name) out += `  @@map("${name}")\n`;
  out += `}\n`;
}

const OUT_DIR = join(ROOT, "prisma");
mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(join(OUT_DIR, "schema.prisma"), out);
console.log(`[prisma] ${tables.length} tabel dipetakan -> prisma/schema.prisma`);
db.close();
