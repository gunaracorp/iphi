/**
 * Aset logo resmi organisasi — SATU-SATUNYA file publik dinamis.
 *
 * Urutan penyajian:
 *  1. Logo yang diunggah pengurus pusat via CMS (files kind='logo',
 *     setting org_logo_file_id) — prioritas tertinggi.
 *  2. Fallback: logo resmi IPHI yang TERSEMAT di bundle
 *     (src/generated/brand.generated.ts — hasil scripts/embed-assets.mjs).
 *     Dengan fallback ini situs selalu tampil lengkap di semua lingkungan
 *     (lokal, ZCode Sites, Vercel/serverless) bahkan pada database baru.
 *  3. Bila keduanya tak tersedia (praktis tidak mungkin), 404.
 */
import { NextRequest } from "next/server";
import { getSetting } from "@/lib/settings";
import { readLogoBuffer } from "@/features/files";
import { OFFICIAL_LOGO_BASE64 } from "@/generated/brand.generated";
import { jsonError } from "@/lib/api-guard";

export async function GET(_req: NextRequest) {
  const idRaw = getSetting("org_logo_file_id", "");
  const fileId = Number(idRaw);

  if (idRaw && Number.isInteger(fileId)) {
    const logo = readLogoBuffer(fileId);
    if (logo) {
      return new Response(new Uint8Array(logo.buffer), {
        headers: {
          "Content-Type": logo.mime,
          "Cache-Control": "public, max-age=300",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
  }

  // Fallback: logo resmi tersemat (baseline brand resmi IPHI).
  if (OFFICIAL_LOGO_BASE64) {
    const buffer = Buffer.from(OFFICIAL_LOGO_BASE64, "base64");
    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=300",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  return jsonError(404, "Logo tidak tersedia.");
}
