/**
 * API portal anggota — daftar kegiatan (Tahap 5).
 * Anggota hanya dapat mendaftarkan dirinya sendiri (member milik user sesi).
 */
import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { checkSameOrigin, jsonError, jsonOk, GuardError, requireAuth } from "@/lib/api-guard";
import { registerMemberToEvent } from "@/features/events";
import { writeAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    if (!checkSameOrigin(req)) return jsonError(403, "Permintaan tidak sah (origin).");
    const { ctx } = await requireAuth(req);

    const body = (await req.json().catch(() => ({}))) as { event_uuid?: string };
    const eventUuid = String(body.event_uuid ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(eventUuid)) return jsonError(400, "Kegiatan tidak valid.");

    const db = getDb();
    const ev = db
      .prepare(`SELECT id, title, is_published, status FROM events WHERE uuid = ?`)
      .get(eventUuid) as { id: number; title: string; is_published: number; status: string } | undefined;
    if (!ev) return jsonError(404, "Kegiatan tidak ditemukan.");

    // Anggota = data member milik user sesi (paling baru)
    const member = db
      .prepare(`SELECT id, full_name, phone_normalized FROM members WHERE user_id = ? AND deleted_at IS NULL ORDER BY id DESC LIMIT 1`)
      .get(ctx.user.id) as { id: number; full_name: string; phone_normalized: string | null } | undefined;
    if (!member) return jsonError(400, "Anda belum tercatat sebagai anggota. Hubungi sekretariat.");

    const result = registerMemberToEvent({
      eventId: ev.id,
      memberId: member.id,
      userId: ctx.user.id,
      name: member.full_name,
      phone: member.phone_normalized,
    });

    writeAudit({
      actorUserId: ctx.user.id,
      actorLabel: ctx.user.fullName,
      action: "event.portal_register",
      entityType: "event_registration",
      entityId: String(result.registrationId),
      ip: req.headers.get("x-forwarded-for") ?? null,
      metadata: { eventTitle: ev.title },
    });
    return jsonOk({ registrationId: result.registrationId }, 201);
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    if (err instanceof Error && /tidak|sudah|penuh|belum/i.test(err.message)) {
      return jsonError(409, err.message);
    }
    console.error("[api/portal/events/register]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}
