/**
 * API aksi unit organisasi — ubah data / aktivasi / penonaktifan (Tahap 4).
 * Penonaktifan unit diblok bila masih ada unit anak aktif / anggota aktif.
 */
import { NextRequest } from "next/server";
import { checkSameOrigin, getClientIp, jsonError, jsonOk, GuardError, requireOrgAccess } from "@/lib/api-guard";
import { updateOrgUnit, setOrgUnitActive, getOrgById, type OrgUnitInput } from "@/features/organization";
import { writeAudit } from "@/lib/audit";

const ACTIONS = ["ubah", "aktifkan", "nonaktifkan"] as const;
type Action = (typeof ACTIONS)[number];

const str = (v: unknown): string | null =>
  typeof v === "string" && v.trim() !== "" ? v : null;

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    if (!checkSameOrigin(req)) return jsonError(403, "Permintaan tidak sah (origin).");
    const { id } = await context.params;
    const orgId = Number(id);
    if (!Number.isInteger(orgId)) return jsonError(400, "ID tidak valid.");

    const org = getOrgById(orgId);
    if (!org) return jsonError(404, "Unit organisasi tidak ditemukan.");
    const { ctx } = await requireOrgAccess(req, orgId, "org.manage");

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const action = body.action as Action;
    if (!ACTIONS.includes(action)) return jsonError(400, "Aksi tidak dikenal.");

    switch (action) {
      case "ubah": {
        const input: OrgUnitInput = {
          parentId: org.parentId,
          code: org.code,
          name: typeof body.name === "string" ? body.name : org.name,
          address: str(body.address),
          workArea: str(body.work_area),
          phone: str(body.phone),
          email: str(body.email),
          skNumber: str(body.sk_number),
          skDate: str(body.sk_date),
          tenureStart: str(body.tenure_start),
          tenureEnd: str(body.tenure_end),
        };
        updateOrgUnit(orgId, input);
        break;
      }
      case "aktifkan":
        setOrgUnitActive(orgId, true);
        break;
      case "nonaktifkan":
        setOrgUnitActive(orgId, false);
        break;
    }

    writeAudit({
      actorUserId: ctx.user.id,
      actorLabel: ctx.user.fullName,
      action: `org.unit_${action}`,
      entityType: "organization",
      entityId: String(orgId),
      organizationId: orgId,
      ip: getClientIp(req),
      metadata: { name: org.name },
    });
    return jsonOk({ action });
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    if (err instanceof Error && /wajib|tidak ditemukan|harus|sudah|tidak dapat|masih/i.test(err.message)) {
      return jsonError(400, err.message);
    }
    console.error("[api/admin/organizations/action]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}
