/**
 * API aksi kegiatan — ubah data / status / publikasi (Tahap 5).
 * Permission: event.manage (+ scope unit organisasi kegiatan).
 */
import { NextRequest } from "next/server";
import { checkSameOrigin, jsonError, jsonOk, GuardError, requireOrgAccess } from "@/lib/api-guard";
import { getEventByUuid, updateEvent, setEventStatus, EVENT_ACTIONS, type EventAction } from "@/features/events";
import { writeAudit } from "@/lib/audit";

export async function POST(req: NextRequest, context: { params: Promise<{ uuid: string }> }) {
  try {
    if (!checkSameOrigin(req)) return jsonError(403, "Permintaan tidak sah (origin).");
    const { uuid } = await context.params;
    const ev = getEventByUuid(uuid);
    if (!ev) return jsonError(404, "Kegiatan tidak ditemukan.");
    const { ctx } = await requireOrgAccess(req, ev.organizationId, "event.manage");

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const action = String(body.action ?? "") as EventAction;
    if (!EVENT_ACTIONS.includes(action)) return jsonError(400, "Aksi tidak dikenal.");

    if (action === "ubah") {
      updateEvent(uuid, {
        title: typeof body.title === "string" && body.title.trim() ? body.title : ev.title,
        description: typeof body.description === "string" && body.description.trim() ? body.description.trim() : ev.description,
        location: typeof body.location === "string" && body.location.trim() ? body.location.trim() : ev.location,
        startAt: typeof body.start_at === "string" && body.start_at.trim() ? body.start_at : ev.startAt,
        endAt: typeof body.end_at === "string" && body.end_at.trim() ? body.end_at : ev.endAt,
        quota: body.quota !== undefined && body.quota !== "" && body.quota !== null ? Number(body.quota) : ev.quota,
        organizationId: Number(body.organization_id) || ev.organizationId,
      });
    } else {
      setEventStatus(uuid, action);
    }

    writeAudit({
      actorUserId: ctx.user.id,
      actorLabel: ctx.user.fullName,
      action: action === "ubah" ? "event.update" : action === "publikasikan" || action === "unpublish" ? "event.publish" : "event.status",
      entityType: "event",
      entityId: uuid,
      organizationId: ev.organizationId,
      ip: req.headers.get("x-forwarded-for") ?? null,
      metadata: { action, title: ev.title },
    });
    return jsonOk({ action });
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    if (err instanceof Error && /wajib|harus|tidak|ditemukan|Hanya|Kegiatan/i.test(err.message)) {
      return jsonError(400, err.message);
    }
    console.error("[api/admin/events/action]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}
