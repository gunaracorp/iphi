/**
 * API dokumen SK pengurus (Tahap 4).
 * POST  : unggah dokumen SK (PDF/JPG/PNG, maks 5 MB) — org.manage + scope.
 * GET   : unduh dokumen SK — org.manage + scope (dokumen internal, bukan publik).
 */
import { NextRequest } from "next/server";
import { checkSameOrigin, getClientIp, jsonError, jsonOk, GuardError, requireOrgAccess } from "@/lib/api-guard";
import { getOfficerById, attachOfficerSkDocument } from "@/features/organization";
import { saveDocument, readDocumentBuffer } from "@/features/files";
import { writeAudit } from "@/lib/audit";

const MIME_EXT: Record<string, string> = {
  "application/pdf": ".pdf",
  "image/jpeg": ".jpg",
  "image/png": ".png",
};

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    if (!checkSameOrigin(req)) return jsonError(403, "Permintaan tidak sah (origin).");
    const { id } = await context.params;
    const officerId = Number(id);
    if (!Number.isInteger(officerId)) return jsonError(400, "ID tidak valid.");

    const officer = getOfficerById(officerId);
    if (!officer) return jsonError(404, "Data pengurus tidak ditemukan.");
    const { ctx } = await requireOrgAccess(req, officer.organizationId, "org.manage");

    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return jsonError(400, "File SK tidak ditemukan pada formulir.");

    const buf = Buffer.from(await file.arrayBuffer());
    const saved = await saveDocument(buf, file.name, ctx.user.id);
    attachOfficerSkDocument(officerId, saved.fileId);

    writeAudit({
      actorUserId: ctx.user.id,
      actorLabel: ctx.user.fullName,
      action: "org.officer_sk_upload",
      entityType: "organization_officer",
      entityId: String(officerId),
      organizationId: officer.organizationId,
      ip: getClientIp(req),
      metadata: { fileId: saved.fileId, sizeBytes: saved.sizeBytes },
    });
    return jsonOk({ fileId: saved.fileId });
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    if (err instanceof Error && /Format|batas|valid|ditemukan/i.test(err.message)) {
      return jsonError(400, err.message);
    }
    console.error("[api/admin/officers/sk]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}

export async function GET(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const officerId = Number(id);
    if (!Number.isInteger(officerId)) return jsonError(400, "ID tidak valid.");

    const officer = getOfficerById(officerId);
    if (!officer || !officer.skFileId) return jsonError(404, "Dokumen SK tidak tersedia.");
    await requireOrgAccess(req, officer.organizationId, "org.manage");

    const doc = readDocumentBuffer(officer.skFileId);
    if (!doc) return jsonError(404, "File tidak tersedia.");
    return new Response(new Uint8Array(doc.buffer), {
      headers: {
        "Content-Type": doc.mime,
        "Content-Disposition": `inline; filename="SK-${officer.id}${MIME_EXT[doc.mime] ?? ""}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    console.error("[api/admin/officers/sk GET]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}
