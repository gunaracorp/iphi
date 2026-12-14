/**
 * API akses file privat (foto anggota).
 * Otorisasi:
 *  - pemilik file
 *  - pengguna dengan permission photo.view DAN unit organisasi anggota/
 *    pemohon terkait berada dalam scope-nya
 * File fisik tidak pernah berada di folder publik.
 */
import { NextRequest } from "next/server";
import { getAuthContext, canAccessOrg, hasPermission } from "@/lib/rbac";
import { readPhotoBuffer } from "@/features/files";
import { getDb } from "@/lib/db";
import { jsonError } from "@/lib/api-guard";

export async function GET(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const fileId = Number(id);
  if (!Number.isInteger(fileId)) return jsonError(400, "ID file tidak valid.");

  const ctx = await getAuthContext();
  if (!ctx) return jsonError(401, "Sesi tidak aktif.");

  const file = getDb()
    .prepare("SELECT id, owner_user_id FROM files WHERE id = ? AND kind = 'photo'")
    .get(fileId) as { id: number; owner_user_id: number | null } | undefined;
  if (!file) return jsonError(404, "File tidak ditemukan.");

  let authorized = ctx.user.id === file.owner_user_id;
  if (!authorized && hasPermission(ctx, "photo.view")) {
    // Cek apakah file dipakai anggota atau permohonan dalam scope
    const member = getDb()
      .prepare("SELECT org_unit_id FROM members WHERE photo_file_id = ? LIMIT 1")
      .get(fileId) as { org_unit_id: number } | undefined;
    if (member && canAccessOrg(ctx, member.org_unit_id)) authorized = true;
    else {
      const app = getDb()
        .prepare("SELECT org_unit_id FROM membership_applications WHERE photo_file_id = ? LIMIT 1")
        .get(fileId) as { org_unit_id: number } | undefined;
      if (app && canAccessOrg(ctx, app.org_unit_id)) authorized = true;
    }
  }
  if (!authorized) return jsonError(403, "Anda tidak berwenang melihat foto ini.");

  const photo = readPhotoBuffer(fileId);
  if (!photo) return jsonError(404, "File tidak tersedia.");

  return new Response(new Uint8Array(photo.buffer), {
    headers: {
      "Content-Type": photo.mime,
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
