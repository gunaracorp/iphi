/**
 * API portal anggota — batalkan pendaftaran kegiatan milik sendiri.
 */
import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { checkSameOrigin, jsonError, jsonOk, GuardError, requireAuth } from "@/lib/api-guard";
import { cancelMemberRegistration } from "@/features/events";
import { writeAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    if (!checkSameOrigin(req)) return jsonError(403, "Permintaan tidak sah (origin).");
    const { ctx } = await requireAuth(req);

    const body = (await req.json().catch(() => ({}))) as { event_uuid?: string };
    const eventUuid = String(body.event_uuid ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(eventUuid)) return jsonError(400, "Kegiatan tidak valid.");

    const db = getDb();
    const ev = db.prepare(`SELECT id, title FROM events WHERE uuid = ?`).get(eventUuid) as
      | { id: number; title: string }
      | undefined;
    if (!ev) return jsonError(404, "Kegiatan tidak ditemukan.");

    const member = db
      .prepare(`SELECT id FROM members WHERE user_id = ? AND deleted_at IS NULL ORDER BY id DESC LIMIT 1`)
      .get(ctx.user.id) as { id: number } | undefined;
    if (!member) return jsonError(400, "Data anggota tidak ditemukan.");

    cancelMemberRegistration(ev.id, member.id);

    writeAudit({
      actorUserId: ctx.user.id,
      actorLabel: ctx.user.fullName,
      action: "event.portal_cancel",
      entityType: "event_registration",
      entityId: String(ev.id),
      ip: req.headers.get("x-forwarded-for") ?? null,
      metadata: { eventTitle: ev.title },
    });
    return jsonOk({ cancelled: true });
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    if (err instanceof Error && /belum|tidak dapat|ditemukan/i.test(err.message)) {
      return jsonError(409, err.message);
    }
    console.error("[api/portal/events/cancel]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}
