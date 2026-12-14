/**
 * Pustaka keamanan inti SIPHI (berjalan di server saja).
 * Modul ini sengaja hanya bergantung pada node:crypto agar dapat dipakai
 * bersama oleh aplikasi Next.js dan skrip seed/migrasi tanpa duplikasi.
 *
 * - Password: scrypt (N=16384) dengan salt acak per pengguna.
 * - Token QR: 32 byte acak (256-bit entropi) base64url; DB menyimpan hash
 *   SHA-256 + salinan terenkripsi AES-256-GCM untuk render ulang.
 * - Enkripsi at-rest: kunci diturunkan dari SESSION_SECRET via scrypt.
 */
import {
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";

const SCRYPT_KEYLEN = 64;
const SCRYPT_COST = 16384;

/** Hash password format: scrypt$<saltHex>$<hashHex> */
export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password.normalize("NFKC"), salt, SCRYPT_KEYLEN, { N: SCRYPT_COST });
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

/** Verifikasi password dengan waktu-konstan. */
export function verifyPassword(password: string, stored: string): boolean {
  try {
    const [scheme, saltHex, hashHex] = stored.split("$");
    if (scheme !== "scrypt" || !saltHex || !hashHex) return false;
    const expected = Buffer.from(hashHex, "hex");
    const actual = scryptSync(password.normalize("NFKC"), Buffer.from(saltHex, "hex"), expected.length, {
      N: SCRYPT_COST,
    });
    return timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

/** Token QR: 256-bit acak, aman-untuk-URL. */
export function makeRandomToken(): string {
  return randomBytes(32).toString("base64url");
}

export function sha256Hex(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

function derivedKey(): Buffer {
  const secret = process.env.SESSION_SECRET || "siphi-dev-secret-ganti-di-produksi";
  return scryptSync(secret, "siphi-at-rest-v1", 32);
}

/** Enkripsi token mentah untuk disimpan (AES-256-GCM). Output: v1.<iv>.<tag>.<ct> */
export function encryptForStorage(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", derivedKey(), iv);
  const ct = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return `v1.${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${ct.toString("base64url")}`;
}

export function decryptFromStorage(payload: string): string | null {
  try {
    const [ver, ivB, tagB, ctB] = payload.split(".");
    if (ver !== "v1") return null;
    const decipher = createDecipheriv(
      "aes-256-gcm",
      derivedKey(),
      Buffer.from(ivB, "base64url")
    );
    decipher.setAuthTag(Buffer.from(tagB, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(ctB, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/** Normalisasi nomor HP Indonesia: 08xx → 628xx (kanonik untuk deduplikasi). */
export function normalizePhone(raw: string): string | null {
  let s = raw.replace(/[^0-9+]/g, "");
  if (s.startsWith("+")) s = s.slice(1);
  if (s.startsWith("62")) return "62" + s.slice(2).replace(/^0+/, "");
  if (s.startsWith("0")) return "62" + s.slice(1);
  if (/^8\d{7,12}$/.test(s)) return "62" + s;
  return s.length >= 8 && s.length <= 15 ? s : null;
}

/** Nama dinormalisasi untuk pemeriksaan duplikasi (bukan penggabungan otomatis). */
export function normalizeName(raw: string): string {
  return raw
    .normalize("NFKC")
    .toUpperCase()
    .replace(/[^A-Z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
