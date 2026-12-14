/**
 * EMBED ASSETS — menyematkan aset brand resmi (logo) ke modul TypeScript
 * (src/generated/brand.generated.ts) sebagai baseline fallback.
 *
 * WHY: di serverless (Vercel/Lambda) berkas yang tidak ikut grafik impor
 * tidak tersedia. Logo resmi di assets/brand/ dibaca runtime oleh
 * /api/public/logo sebagai fallback bila pengurus pusat belum mengunggah
 * logo via CMS — dengan menyematkannya sebagai base64, logo TETAP tampil
 * di semua lingkungan (lokal, ZCode Sites, Vercel) tanpa konfigurasi.
 *
 * Logo unggahan admin via CMS tetap menjadi prioritas (setting
 * org_logo_file_id); embed ini hanya baseline.
 *
 * Jalankan: node scripts/embed-assets.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const LOGO_FILE = join(ROOT, "assets", "brand", "logo-iphi-resmi.png");
const OUT_FILE = join(ROOT, "src", "generated", "brand.generated.ts");

const png = readFileSync(LOGO_FILE);
if (png.length === 0) {
  console.error("[embed] Logo kosong — batal.");
  process.exit(1);
}
const base64 = png.toString("base64");

const header = `/* eslint-disable */
/**
 * GENERATED FILE — JANGAN EDIT MANUAL.
 *
 * Hasil \`node scripts/embed-assets.mjs\` dari assets/brand/logo-iphi-resmi.png.
 * Logo resmi IPHI sebagai baseline fallback untuk /api/public/logo pada
 * lingkungan serverless (Vercel) — logo unggahan admin via CMS tetap prioritas.
 */

export const OFFICIAL_LOGO_BASE64: string =
  "${base64}";
`;

writeFileSync(OUT_FILE, header, "utf-8");
console.log(
  `[embed] Logo resmi (${(png.length / 1024).toFixed(1)} KB, base64 ${(base64.length / 1024).toFixed(1)} KB) disematkan ke ${OUT_FILE}`
);
