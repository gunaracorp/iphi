/**
 * API pindah unit organisasi anggota — nomor anggota TIDAK berubah.
 * Memerlukan akses ke unit ASAL dan unit TUJUAN.
 */
import { NextRequest } from "next/server";
import { checkSameOrigin, getClientIp, jsonError, jsonOk, GuardError, requireAuth } from "@/lib/api-guard";
import { canAccessOrg } from "@/lib/rbac";
import { transferMember } from "@/features/membership";
import { getDb } from "@/lib/db";
import { writeAudit } from "@/lib/audit";

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    if (!checkSameOrigin(req)) return jsonError(403, "Permintaan tidak sah (origin).");
    const { id } = await context.params;
    const memberId = Number(id);
    if (!Number.isInteger(memberId)) return jsonError(400, "ID tidak valid.");

    const body = (await req.json().catch(() => ({}))) as { targetOrgUnitId?: number; note?: string };
    const target = Number(body.targetOrgUnitId);
    const note = typeof body.note === "string" ? body.note.trim() : "";
    if (!Number.isInteger(target)) return jsonError(400, "Unit tujuan tidak valid.");

    const { ctx } = await requireAuth(req, "member.transfer");
    const member = getDb()
      .prepare("SELECT id, org_unit_id, member_number FROM members WHERE id = ? AND deleted_at IS NULL")
      .get(memberId) as { id: number; org_unit_id: number; member_number: string | null } | undefined;
    if (!member) return jsonError(404, "Anggota tidak ditemukan.");

    if (!canAccessOrg(ctx, member.org_unit_id) || !canAccessOrg(ctx, target)) {
      return jsonError(403, "Unit asal atau tujuan berada di luar wilayah kewenangan Anda.");
    }

    const targetOrg = getDb()
      .prepare("SELECT is_active FROM organizations WHERE id = ? AND deleted_at IS NULL")
      .get(target) as { is_active: number } | undefined;
    if (!targetOrg || !targetOrg.is_active) return jsonError(400, "Unit tujuan tidak aktif.");

    transferMember(memberId, target, { userId: ctx.user.id, label: ctx.user.fullName }, note || undefined);

    writeAudit({
      actorUserId: ctx.user.id,
      actorLabel: ctx.user.fullName,
      action: "member.transfer_unit",
      entityType: "member",
      entityId: member.member_number ?? String(memberId),
      organizationId: target,
      ip: getClientIp(req),
      metadata: { from: member.org_unit_id, to: target },
    });

    return jsonOk({ done: true });
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    if (err instanceof Error && /tidak ditemukan|sudah berada/i.test(err.message)) return jsonError(400, err.message);
    console.error("[api/admin/members/transfer]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}
