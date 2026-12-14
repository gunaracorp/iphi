/**
 * API aksi permohonan (operator/verifikator/pengurus berwenang).
 * RBAC + scope organisasi + audit — diperiksa DI SERVER.
 */
import { NextRequest } from "next/server";
import { checkSameOrigin, getClientIp, jsonError, jsonOk, GuardError, requireAuth } from "@/lib/api-guard";
import { canAccessOrg } from "@/lib/rbac";
import { actOnApplication, getApplicationById, type AppAction } from "@/features/membership";
import { writeAudit } from "@/lib/audit";

const ACTION_PERM: Record<AppAction, string> = {
  mulai_periksa: "application.review",
  minta_koreksi: "application.correction",
  tolak: "application.reject",
  setujui: "application.approve",
};

const ACTIONS: AppAction[] = ["mulai_periksa", "minta_koreksi", "tolak", "setujui"];

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    if (!checkSameOrigin(req)) return jsonError(403, "Permintaan tidak sah (origin).");
    const { id } = await context.params;
    const appId = Number(id);
    if (!Number.isInteger(appId)) return jsonError(400, "ID tidak valid.");

    const body = (await req.json().catch(() => ({}))) as { action?: string; notes?: string };
    const action = body.action as AppAction;
    if (!ACTIONS.includes(action)) return jsonError(400, "Aksi tidak dikenal.");
    const notes = typeof body.notes === "string" ? body.notes.trim() : "";

    const { ctx } = await requireAuth(req, ACTION_PERM[action]);
    const app = getApplicationById(appId);
    if (!app) return jsonError(404, "Permohonan tidak ditemukan.");
    if (!canAccessOrg(ctx, app.orgUnitId)) {
      return jsonError(403, "Permohonan berada di luar wilayah kewenangan Anda.");
    }

    const result = actOnApplication(appId, action, { userId: ctx.user.id, label: ctx.user.fullName }, notes);

    writeAudit({
      actorUserId: ctx.user.id,
      actorLabel: ctx.user.fullName,
      action: `membership.${action}`,
      entityType: "membership_application",
      entityId: app.registrationNumber,
      organizationId: app.orgUnitId,
      ip: getClientIp(req),
      metadata: { memberNumber: result.memberNumber ?? null },
    });

    return jsonOk({
      status:
        action === "setujui" ? "card_issued" : action === "tolak" ? "rejected" : action === "minta_koreksi" ? "need_correction" : "under_review",
      memberNumber: result.memberNumber ?? null,
    });
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    if (err instanceof Error && /wajib|tidak bisa|tidak ditemukan|sudah/i.test(err.message)) {
      return jsonError(400, err.message);
    }
    console.error("[api/admin/applications/action]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}
