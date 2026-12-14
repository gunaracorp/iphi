/**
 * API kegiatan — buat kegiatan baru (Tahap 5). Permission: event.manage.
 */
import { NextRequest } from "next/server";
import { checkSameOrigin, jsonError, jsonOk, GuardError, requireOrgAccess } from "@/lib/api-guard";
import { createEvent } from "@/features/events";
import { writeAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    if (!checkSameOrigin(req)) return jsonError(403, "Permintaan tidak sah (origin).");
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const organizationId = Number(body.organization_id);
    if (!Number.isInteger(organizationId)) return jsonError(400, "Unit organisasi wajib dipilih.");
    const { ctx } = await requireOrgAccess(req, organizationId, "event.manage");

    const uuid = createEvent(
      {
        title: String(body.title ?? ""),
        description: typeof body.description === "string" && body.description.trim() ? body.description.trim() : null,
        location: typeof body.location === "string" && body.location.trim() ? body.location.trim() : null,
        startAt: String(body.start_at ?? ""),
        endAt: typeof body.end_at === "string" && body.end_at.trim() ? body.end_at : null,
        quota: body.quota === null || body.quota === undefined || body.quota === "" ? null : Number(body.quota),
        organizationId,
      },
      { status: "open", isPublished: body.is_published !== false, createdBy: ctx.user.id }
    );

    writeAudit({
      actorUserId: ctx.user.id,
      actorLabel: ctx.user.fullName,
      action: "event.create",
      entityType: "event",
      entityId: uuid,
      organizationId,
      ip: req.headers.get("x-forwarded-for") ?? null,
      metadata: { title: String(body.title ?? "") },
    });
    return jsonOk({ uuid }, 201);
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    if (err instanceof Error && /wajib|harus|tidak valid|ditemukan/i.test(err.message)) {
      return jsonError(400, err.message);
    }
    console.error("[api/admin/events]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}
