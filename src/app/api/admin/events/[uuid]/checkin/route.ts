/**
 * API check-in peserta kegiatan via QR KTA atau nomor anggota (Tahap 5).
 * - QR KTA: token kriptografis 256-bit dicocokkan ke hash di qr_tokens.
 * - Nomor anggota: fallback manual oleh petugas.
 * Walk-in otomatis didaftarkan bila kuota masih tersedia.
 * Permission: event.manage (+ scope unit organisasi kegiatan).
 */
import { NextRequest } from "next/server";
import { checkSameOrigin, jsonError, jsonOk, GuardError, requireOrgAccess } from "@/lib/api-guard";
import { getEventByUuid, checkInMember } from "@/features/events";
import { writeAudit } from "@/lib/audit";

export async function POST(req: NextRequest, context: { params: Promise<{ uuid: string }> }) {
  try {
    if (!checkSameOrigin(req)) return jsonError(403, "Permintaan tidak sah (origin).");
    const { uuid } = await context.params;
    const ev = getEventByUuid(uuid);
    if (!ev) return jsonError(404, "Kegiatan tidak ditemukan.");
    const { ctx } = await requireOrgAccess(req, ev.organizationId, "event.manage");

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const qrToken = typeof body.qr_token === "string" ? body.qr_token : undefined;
    const memberNumber = typeof body.member_number === "string" ? body.member_number : undefined;
    if (!qrToken && !memberNumber) return jsonError(400, "Sediakan QR KTA atau nomor anggota.");

    const result = checkInMember({
      eventUuid: uuid,
      qrToken,
      memberNumber,
      method: qrToken ? "qr" : "manual",
      actorUserId: ctx.user.id,
    });

    writeAudit({
      actorUserId: ctx.user.id,
      actorLabel: ctx.user.fullName,
      action: "event.checkin",
      entityType: "event_attendance",
      entityId: String(result.attendanceId),
      organizationId: ev.organizationId,
      ip: req.headers.get("x-forwarded-for") ?? null,
      metadata: {
        event: ev.title,
        member: result.memberNumber ?? result.memberName,
        method: result.walkIn ? "walk-in" : "terdaftar",
        via: qrToken ? "qr" : "nomor",
      },
    });
    return jsonOk({ ...result });
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    if (err instanceof Error && /dikenali|ditemukan|check-in|kuota|Sediakan|hanya/i.test(err.message)) {
      return jsonError(409, err.message);
    }
    console.error("[api/admin/events/checkin]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}
