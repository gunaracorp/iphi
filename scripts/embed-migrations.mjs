/**
 * EMBED MIGRATIONS — menyematkan seluruh file SQL di database/migrations/
 * menjadi modul TypeScript (src/generated/migrations.generated.ts).
 *
 * WHY: di lingkungan serverless (Vercel/Lambda) hanya berkas yang ikut bundle
 * Next.js yang tersedia. Dengan menyematkan SQL sebagai string, bootstrap
 * database runtime (src/lib/db.ts) tidak bergantung pada readFileSync + file
 * tracing — 100% deterministik saat cold start.
 *
 * Alur ketika menambah migrasi baru:
 *   1. Buat database/migrations/00X_*.sql
 *   2. Jalankan `npm run migrations:embed` (perbarui modul hasil generate)
 *   3. Commit keduanya. Lokal: `npm run db:migrate` tetap membaca file SQL.
 *
 * Jalankan: node scripts/embed-migrations.mjs
 */
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const MIGRATIONS_DIR = join(ROOT, "database", "migrations");
const OUT_FILE = join(ROOT, "src", "generated", "migrations.generated.ts");

const files = readdirSync(MIGRATIONS_DIR)
  .filter((f) => f.endsWith(".sql"))
  .sort();

if (files.length === 0) {
  console.error("[embed] Tidak ada file .sql di database/migrations — batal.");
  process.exit(1);
}

const entries = files
  .map((f) => {
    const sql = readFileSync(join(MIGRATIONS_DIR, f), "utf-8");
    return `  { filename: ${JSON.stringify(f)}, sql: ${JSON.stringify(sql)} },`;
  })
  .join("\n");

const header = `/* eslint-disable */
/**
 * GENERATED FILE — JANGAN EDIT MANUAL.
 *
 * Hasil \`npm run migrations:embed\` dari database/migrations/*.sql.
 * Dipakai oleh bootstrap database runtime (src/lib/db.ts) pada lingkungan
 * serverless (Vercel) agar skema tersedia tanpa akses filesystem tambahan.
 * Sumber kebenaran tetap file SQL di database/migrations/.
 */

export interface EmbeddedMigration {
  filename: string;
  sql: string;
}

export const MIGRATIONS: readonly EmbeddedMigration[] = [
${entries}
];
`;

mkdirSync(dirname(OUT_FILE), { recursive: true });
writeFileSync(OUT_FILE, header, "utf-8");
console.log(`[embed] ${files.length} migrasi disematkan ke ${OUT_FILE}`);
console.log(`[embed] Berkas: ${files.join(", ")}`);
