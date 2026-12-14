/**
 * PENYIMPANAN FILE PRIVAT (foto anggota).
 * - Disimpan di folder terlindungi (bukan public/), akses hanya via API
 *   dengan otorisasi per peran (Bagian D Modul 3.B & Bagian H).
 * - Validasi MIME berdasarkan magic bytes (bukan sekadar ekstensi).
 * - Re-encode via sharp: strip metadata, batasi dimensi, format JPEG.
 */
import { getDb, now } from "@/lib/db";
import { getSettingInt } from "@/lib/settings";
import { mkdirSync, readFileSync, writeFileSync, existsSync, unlinkSync } from "node:fs";
import { basename, join } from "node:path";
import { createHash } from "node:crypto";
import sharp from "sharp";

export const ALLOWED_PHOTO_MIME = ["image/jpeg", "image/png", "image/webp"];

function storageDir(): string {
  // Vercel/serverless: filesystem project read-only — pakai /tmp (writable).
  // Data upload bersifat ephemeral di sana; produksi persisten = Prisma
  // Postgres + object storage (lihat docs/VERCEL-DEPLOY.md).
  const configured =
    process.env.STORAGE_DIR || (process.env.VERCEL ? "/tmp/siphi/uploads" : "./data/uploads");
  const abs = configured.startsWith("./")
    ? join(process.cwd(), /* turbopackIgnore: true */ configured.replace("./", ""))
    : configured;
  mkdirSync(abs, { recursive: true });
  return abs;
}

/**
 * Resolusi path file tersimpan agar portabel antar-mesin/deploy.
 * storage_path idealnya hanya nama file (lihat saveMemberPhoto dll);
 * untuk DB lama yang menyimpan path absolut mesin asal, fallback ke
 * STORAGE_DIR/<basename> sehingga database tetap valid pindah host.
 */
function resolveStoredPath(stored: string): string | null {
  if (existsSync(stored)) return stored;
  const fallback = join(storageDir(), basename(stored));
  return existsSync(fallback) ? fallback : null;
}

/** Deteksi MIME nyata dari magic bytes. */
export function detectImageMime(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (png.every((b, i) => buf[i] === b)) return "image/png";
  const riff = buf.slice(0, 4).toString("ascii") === "RIFF";
  const webp = buf.slice(8, 12).toString("ascii") === "WEBP";
  if (riff && webp) return "image/webp";
  return null;
}

export interface PhotoSaveResult {
  fileId: number;
  uuid: string;
  width: number;
  height: number;
  sizeBytes: number;
}

/**
 * Simpan foto wajah anggota: validasi magic bytes + ukuran, re-encode
 * ke JPEG persegi maksimum 720px, strip metadata (EXIF/GPS).
 */
export async function saveMemberPhoto(
  buf: Buffer,
  ownerUserId: number | null,
  uploadedBy: number | null
): Promise<PhotoSaveResult> {
  const mime = detectImageMime(buf);
  if (!mime || !ALLOWED_PHOTO_MIME.includes(mime)) {
    throw new Error("Format foto tidak didukung. Gunakan JPEG, PNG, atau WEBP.");
  }
  const maxBytes = getSettingInt("photo_max_bytes", 2_097_152);
  if (buf.length > maxBytes) {
    throw new Error(`Ukuran foto melebihi batas ${(maxBytes / 1_048_576).toFixed(1)} MB.`);
  }

  // Re-encode aman: persegi, maks 720px, strip metadata
  const processed = await sharp(buf)
    .resize(720, 720, { fit: "cover", position: "centre" })
    .jpeg({ quality: 82, progressive: true })
    .toBuffer({ resolveWithObject: true });
  if (processed.data.length > maxBytes) {
    throw new Error("Ukuran foto setelah pemrosesan tetap melebihi batas. Gunakan foto lebih kecil.");
  }

  const uuid = crypto.randomUUID();
  const relPath = join(storageDir(), `${uuid}.jpg`);
  writeFileSync(relPath, processed.data, { mode: 0o640 });
  const sha = createHash("sha256").update(processed.data).digest("hex");

  const info = getDb()
    .prepare(
      `INSERT INTO files (uuid, kind, owner_user_id, mime, size_bytes, sha256, storage_path, width, height, uploaded_by)
       VALUES (?, 'photo', ?, 'image/jpeg', ?, ?, ?, ?, ?, ?)`
    )
    .run(
      uuid,
      ownerUserId,
      processed.data.length,
      sha,
      `${uuid}.jpg`,
      processed.info.width,
      processed.info.height,
      uploadedBy
    );
  return {
    fileId: Number(info.lastInsertRowid),
    uuid,
    width: processed.info.width,
    height: processed.info.height,
    sizeBytes: processed.data.length,
  };
}

export function readPhotoBuffer(fileId: number): { buffer: Buffer; mime: string } | null {
  const row = getDb().prepare("SELECT * FROM files WHERE id = ? AND kind = 'photo'").get(fileId) as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;
  const path = resolveStoredPath(String(row.storage_path));
  if (!path) return null;
  return { buffer: readFileSync(path), mime: String(row.mime) };
}

/* ---------- Dokumen privat (SK pengangkatan dll) ---------- */

export const ALLOWED_DOCUMENT_EXT = [".pdf", ".jpg", ".jpeg", ".png"];
const DOCUMENT_MIME_BY_EXT: Record<string, string> = {
  ".pdf": "application/pdf",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
};

export interface DocumentSaveResult {
  fileId: number;
  uuid: string;
  sizeBytes: number;
  mime: string;
}

/**
 * Simpan dokumen privat (SK pengangkatan pengurus). PDF/gambar, maks 5 MB.
 * PDF disimpan apa adanya (tanpa re-encode); gambar melalui sharp agar
 * metadata (EXIF/GPS) dibuang.
 */
export async function saveDocument(
  buf: Buffer,
  filename: string,
  uploadedBy: number | null
): Promise<DocumentSaveResult> {
  const ext = filename.toLowerCase().slice(filename.lastIndexOf("."));
  const mime = DOCUMENT_MIME_BY_EXT[ext];
  if (!mime) {
    throw new Error("Format dokumen tidak didukung. Gunakan PDF, JPG, atau PNG.");
  }
  if (buf.length > 5 * 1_048_576) {
    throw new Error("Ukuran dokumen melebihi batas 5 MB.");
  }
  if (mime === "application/pdf" && buf.slice(0, 5).toString("ascii") !== "%PDF-") {
    throw new Error("File PDF tidak valid.");
  }

  let finalBuf = buf;
  let finalMime = mime;
  if (mime !== "application/pdf") {
    const processed = await sharp(buf).jpeg({ quality: 85, progressive: true }).toBuffer();
    finalBuf = processed;
    finalMime = "image/jpeg";
  }

  const uuid = crypto.randomUUID();
  const extOut = finalMime === "application/pdf" ? ".pdf" : ".jpg";
  const relPath = join(storageDir(), `${uuid}${extOut}`);
  writeFileSync(relPath, finalBuf, { mode: 0o640 });
  const sha = createHash("sha256").update(finalBuf).digest("hex");

  const info = getDb()
    .prepare(
      `INSERT INTO files (uuid, kind, mime, size_bytes, sha256, storage_path, uploaded_by)
       VALUES (?, 'document', ?, ?, ?, ?, ?)`
    )
    .run(uuid, finalMime, finalBuf.length, sha, `${uuid}${extOut}`, uploadedBy);
  return { fileId: Number(info.lastInsertRowid), uuid, sizeBytes: finalBuf.length, mime: finalMime };
}

export function readDocumentBuffer(fileId: number): { buffer: Buffer; mime: string } | null {
  const row = getDb().prepare("SELECT * FROM files WHERE id = ? AND kind = 'document'").get(fileId) as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;
  const path = resolveStoredPath(String(row.storage_path));
  if (!path) return null;
  return { buffer: readFileSync(path), mime: String(row.mime) };
}

/* ---------- Logo resmi organisasi (aset publik) ---------- */

export interface LogoSaveResult {
  fileId: number;
  uuid: string;
  sizeBytes: number;
}

/**
 * Simpan logo resmi organisasi (aset PUBLIK — tampil di situs & KTA).
 * Re-encode ke PNG transparan maksimum 512px, strip metadata.
 */
export async function saveLogo(buf: Buffer, uploadedBy: number | null): Promise<LogoSaveResult> {
  const mime = detectImageMime(buf);
  if (!mime || !ALLOWED_PHOTO_MIME.includes(mime)) {
    throw new Error("Format logo tidak didukung. Gunakan JPEG, PNG, atau WEBP.");
  }
  if (buf.length > 5 * 1_048_576) {
    throw new Error("Ukuran logo melebihi batas 5 MB.");
  }
  const processed = await sharp(buf)
    .resize(512, 512, { fit: "inside", withoutEnlargement: true })
    .png({ compressionLevel: 9 })
    .toBuffer();

  const uuid = crypto.randomUUID();
  const relPath = join(storageDir(), `${uuid}.png`);
  writeFileSync(relPath, processed, { mode: 0o644 });

  const info = getDb()
    .prepare(
      `INSERT INTO files (uuid, kind, mime, size_bytes, storage_path, uploaded_by)
       VALUES (?, 'logo', 'image/png', ?, ?, ?)`
    )
    .run(uuid, processed.length, `${uuid}.png`, uploadedBy);
  return { fileId: Number(info.lastInsertRowid), uuid, sizeBytes: processed.length };
}

export function readLogoBuffer(fileId: number): { buffer: Buffer; mime: string } | null {
  const row = getDb().prepare("SELECT * FROM files WHERE id = ? AND kind = 'logo'").get(fileId) as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;
  const path = resolveStoredPath(String(row.storage_path));
  if (!path) return null;
  return { buffer: readFileSync(path), mime: String(row.mime) };
}
