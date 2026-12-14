/**
 * API pengurus organisasi — tambah (Tahap 4).
 * Kewenangan: org.manage + unit harus berada dalam scope pengguna.
 * Setiap mutasi tercatat di audit log.
 */
import { NextRequest } from "next/server";
import { checkSameOrigin, getClientIp, jsonError, jsonOk, GuardError, requireOrgAccess } from "@/lib/api-guard";
import { createOfficer, type OfficerInput } from "@/features/organization";
import { writeAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    if (!checkSameOrigin(req)) return jsonError(403, "Permintaan tidak sah (origin).");
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const organizationId = Number(body.organization_id);
    if (!Number.isInteger(organizationId)) return jsonError(400, "Unit organisasi wajib dipilih.");
    const { ctx } = await requireOrgAccess(req, organizationId, "org.manage");

    const num = (v: unknown): number | null =>
      v === null || v === undefined || v === "" ? null : Number.isFinite(Number(v)) ? Number(v) : null;
    const str = (v: unknown): string | null =>
      typeof v === "string" && v.trim() !== "" ? v : null;

    const input: OfficerInput = {
      organizationId,
      memberId: num(body.member_id),
      name: typeof body.name === "string" ? body.name : "",
      position: typeof body.position === "string" ? body.position : "",
      positionOrder: num(body.position_order) ?? undefined,
      phone: str(body.phone),
      skNumber: str(body.sk_number),
      skDate: str(body.sk_date),
      startDate: str(body.start_date),
      endDate: str(body.end_date),
      note: str(body.note),
    };

    const officerId = createOfficer(input);
    writeAudit({
      actorUserId: ctx.user.id,
      actorLabel: ctx.user.fullName,
      action: "org.officer_create",
      entityType: "organization_officer",
      entityId: String(officerId),
      organizationId,
      ip: getClientIp(req),
      metadata: { name: input.name, position: input.position },
    });
    return jsonOk({ officerId });
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    if (err instanceof Error && /wajib|tidak ditemukan|harus|sudah|tidak valid/i.test(err.message)) {
      return jsonError(400, err.message);
    }
    console.error("[api/admin/officers]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}
