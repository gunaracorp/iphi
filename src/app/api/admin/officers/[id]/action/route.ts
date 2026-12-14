/**
 * API aksi pengurus — ubah data / nonaktifkan / aktifkan / hapus (Tahap 4).
 * Nonaktif = akhir masa bakti; riwayat kepengurusan tetap tersimpan.
 */
import { NextRequest } from "next/server";
import { checkSameOrigin, getClientIp, jsonError, jsonOk, GuardError, requireOrgAccess } from "@/lib/api-guard";
import { updateOfficer, setOfficerActive, deleteOfficer, getOfficerById, type OfficerInput } from "@/features/organization";
import { writeAudit } from "@/lib/audit";

const ACTIONS = ["ubah", "nonaktifkan", "aktifkan", "hapus"] as const;
type Action = (typeof ACTIONS)[number];

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    if (!checkSameOrigin(req)) return jsonError(403, "Permintaan tidak sah (origin).");
    const { id } = await context.params;
    const officerId = Number(id);
    if (!Number.isInteger(officerId)) return jsonError(400, "ID tidak valid.");

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const action = body.action as Action;
    if (!ACTIONS.includes(action)) return jsonError(400, "Aksi tidak dikenal.");

    const officer = getOfficerById(officerId);
    if (!officer) return jsonError(404, "Data pengurus tidak ditemukan.");
    const { ctx } = await requireOrgAccess(req, officer.organizationId, "org.manage");

    const num = (v: unknown): number | null =>
      v === null || v === undefined || v === "" ? null : Number.isFinite(Number(v)) ? Number(v) : null;
    const str = (v: unknown): string | null =>
      typeof v === "string" && v.trim() !== "" ? v : null;

    switch (action) {
      case "ubah": {
        const input: OfficerInput = {
          organizationId: Number(body.organization_id) || officer.organizationId,
          memberId: num(body.member_id),
          name: typeof body.name === "string" ? body.name : officer.name,
          position: typeof body.position === "string" ? body.position : officer.position,
          positionOrder: num(body.position_order) ?? officer.positionOrder,
          phone: str(body.phone),
          skNumber: str(body.sk_number),
          skDate: str(body.sk_date),
          startDate: str(body.start_date),
          endDate: str(body.end_date),
          note: str(body.note),
        };
        updateOfficer(officerId, input);
        break;
      }
      case "nonaktifkan": {
        const endDate = str(body.end_date);
        setOfficerActive(officerId, false, endDate);
        break;
      }
      case "aktifkan": {
        setOfficerActive(officerId, true);
        break;
      }
      case "hapus": {
        deleteOfficer(officerId);
        break;
      }
    }

    writeAudit({
      actorUserId: ctx.user.id,
      actorLabel: ctx.user.fullName,
      action: `org.officer_${action}`,
      entityType: "organization_officer",
      entityId: String(officerId),
      organizationId: officer.organizationId,
      ip: getClientIp(req),
      metadata: { name: officer.name, position: officer.position },
    });
    return jsonOk({ action });
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    if (err instanceof Error && /wajib|tidak ditemukan|harus|sudah|tidak dapat/i.test(err.message)) {
      return jsonError(400, err.message);
    }
    console.error("[api/admin/officers/action]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}
