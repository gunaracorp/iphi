/**
 * API unit organisasi — pembentukan unit baru (Tahap 4, Modul 7).
 * Kewenangan: org.manage + unit induk harus dalam scope pengguna.
 */
import { NextRequest } from "next/server";
import { checkSameOrigin, getClientIp, jsonError, jsonOk, GuardError, requireOrgAccess } from "@/lib/api-guard";
import { createOrgUnit, type OrgUnitInput } from "@/features/organization";
import { writeAudit } from "@/lib/audit";

const str = (v: unknown): string | null =>
  typeof v === "string" && v.trim() !== "" ? v : null;

export async function POST(req: NextRequest) {
  try {
    if (!checkSameOrigin(req)) return jsonError(403, "Permintaan tidak sah (origin).");
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const parentId = body.parent_id === null || body.parent_id === undefined || body.parent_id === ""
      ? null
      : Number(body.parent_id);
    const { ctx } = await requireOrgAccess(req, parentId, "org.manage");

    const input: OrgUnitInput = {
      parentId,
      code: typeof body.code === "string" ? body.code : "",
      name: typeof body.name === "string" ? body.name : "",
      level: str(body.level) ?? undefined,
      address: str(body.address),
      workArea: str(body.work_area),
      phone: str(body.phone),
      email: str(body.email),
      skNumber: str(body.sk_number),
      skDate: str(body.sk_date),
      tenureStart: str(body.tenure_start),
      tenureEnd: str(body.tenure_end),
    };

    const orgId = createOrgUnit(input);
    writeAudit({
      actorUserId: ctx.user.id,
      actorLabel: ctx.user.fullName,
      action: "org.unit_create",
      entityType: "organization",
      entityId: String(orgId),
      organizationId: orgId,
      ip: getClientIp(req),
      metadata: { code: input.code, name: input.name, parentId },
    });
    return jsonOk({ orgId });
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    if (err instanceof Error && /wajib|tidak ditemukan|harus|sudah|tidak valid/i.test(err.message)) {
      return jsonError(400, err.message);
    }
    console.error("[api/admin/organizations]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}
