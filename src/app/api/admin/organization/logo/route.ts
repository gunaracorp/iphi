/**
 * API logo resmi organisasi (CMS — Data Resmi Organisasi).
 * POST   : unggah logo (JPEG/PNG/WEBP, disimpan PNG maks 512px) — settings.manage.
 * DELETE : hapus logo resmi (kembali ke placeholder) — settings.manage.
 * Logo adalah satu-satunya file yang dianggap PUBLIK (tampil di situs & KTA).
 */
import { NextRequest } from "next/server";
import { checkSameOrigin, getClientIp, jsonError, jsonOk, GuardError, requireAuth } from "@/lib/api-guard";
import { saveLogo } from "@/features/files";
import { getSetting, setSetting } from "@/lib/settings";
import { writeAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    if (!checkSameOrigin(req)) return jsonError(403, "Permintaan tidak sah (origin).");
    const { ctx } = await requireAuth(req, "settings.manage");

    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return jsonError(400, "File logo tidak ditemukan pada formulir.");

    const buf = Buffer.from(await file.arrayBuffer());
    const saved = await saveLogo(buf, ctx.user.id);
    setSetting("org_logo_file_id", String(saved.fileId), ctx.user.id);

    writeAudit({
      actorUserId: ctx.user.id,
      actorLabel: ctx.user.fullName,
      action: "settings.logo_update",
      entityType: "system_settings",
      entityId: "org_logo_file_id",
      ip: getClientIp(req),
      metadata: { fileId: saved.fileId, sizeBytes: saved.sizeBytes },
    });
    return jsonOk({ fileId: saved.fileId });
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    if (err instanceof Error && /Format|batas|didukung/i.test(err.message)) {
      return jsonError(400, err.message);
    }
    console.error("[api/admin/organization/logo]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}

export async function DELETE(req: NextRequest) {
  try {
    if (!checkSameOrigin(req)) return jsonError(403, "Permintaan tidak sah (origin).");
    const { ctx } = await requireAuth(req, "settings.manage");
    const current = getSetting("org_logo_file_id", "");
    if (!current) return jsonError(404, "Belum ada logo resmi yang diunggah.");

    setSetting("org_logo_file_id", "", ctx.user.id);
    writeAudit({
      actorUserId: ctx.user.id,
      actorLabel: ctx.user.fullName,
      action: "settings.logo_remove",
      entityType: "system_settings",
      entityId: "org_logo_file_id",
      ip: getClientIp(req),
      metadata: { previousFileId: Number(current) },
    });
    return jsonOk({ removed: true });
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    console.error("[api/admin/organization/logo DELETE]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}
