/**
 * API konfigurasi iuran — buat jenis iuran baru (Tahap 5).
 * Iuran baru selalu nonaktif; aktivasi = pengesahan pengurus.
 * Permission: finance.manage.
 */
import { NextRequest } from "next/server";
import { checkSameOrigin, jsonError, jsonOk, GuardError, requireOrgAccess } from "@/lib/api-guard";
import { createDuesConfig } from "@/features/finance";
import { writeAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    if (!checkSameOrigin(req)) return jsonError(403, "Permintaan tidak sah (origin).");
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const organizationId =
      body.organization_id === null || body.organization_id === undefined || body.organization_id === ""
        ? null
        : Number(body.organization_id);
    const { ctx } = await requireOrgAccess(req, organizationId, "finance.manage");

    const amount = Math.floor(Number(body.amount));
    const period = ["tahunan", "periodik", "sekali"].includes(String(body.period))
      ? (String(body.period) as "tahunan" | "periodik" | "sekali")
      : "tahunan";
    const id = createDuesConfig(
      {
        code: String(body.code ?? ""),
        name: String(body.name ?? ""),
        amount,
        period,
        organizationId,
      },
      ctx.user.id
    );

    writeAudit({
      actorUserId: ctx.user.id,
      actorLabel: ctx.user.fullName,
      action: "finance.dues_create",
      entityType: "dues_configuration",
      entityId: String(id),
      organizationId,
      ip: req.headers.get("x-forwarded-for") ?? null,
      metadata: { code: String(body.code ?? ""), amount, period },
    });
    return jsonOk({ duesId: id }, 201);
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    if (err instanceof Error && /wajib|minimal|harus|sudah|tidak/i.test(err.message)) {
      return jsonError(400, err.message);
    }
    console.error("[api/admin/dues]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}
