/**
 * Aset logo resmi organisasi — SATU-SATUNYA file publik dinamis.
 * Hanya menyajikan file kind='logo' yang diunggah pengurus pusat via CMS.
 * Bila belum ada logo, mengembalikan 404 (komponen memakai placeholder).
 */
import { NextRequest } from "next/server";
import { getSetting } from "@/lib/settings";
import { readLogoBuffer } from "@/features/files";
import { jsonError } from "@/lib/api-guard";

export async function GET(_req: NextRequest) {
  const idRaw = getSetting("org_logo_file_id", "");
  const fileId = Number(idRaw);
  if (!idRaw || !Number.isInteger(fileId)) return jsonError(404, "Logo belum diunggah.");

  const logo = readLogoBuffer(fileId);
  if (!logo) return jsonError(404, "Logo tidak tersedia.");

  return new Response(new Uint8Array(logo.buffer), {
    headers: {
      "Content-Type": logo.mime,
      "Cache-Control": "public, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
