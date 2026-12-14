/**
 * API aksi kartu (terbit ulang / cabut / tangguhkan / aktifkan).
 * Semua aksi memerlukan permission + scope + alasan + audit.
 */
import { NextRequest } from "next/server";
import { checkSameOrigin, getClientIp, jsonError, jsonOk, GuardError, requireAuth } from "@/lib/api-guard";
import { canAccessOrg } from "@/lib/rbac";
import { reissueCard, revokeCard, setCardSuspended } from "@/features/cards";
import { getDb } from "@/lib/db";
import { writeAudit } from "@/lib/audit";

const ACTIONS = ["reissue", "revoke", "suspend", "activate"] as const;
type Action = (typeof ACTIONS)[number];

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    if (!checkSameOrigin(req)) return jsonError(403, "Permintaan tidak sah (origin).");
    const { id } = await context.params;
    const memberId = Number(id);
    if (!Number.isInteger(memberId)) return jsonError(400, "ID tidak valid.");

    const body = (await req.json().catch(() => ({}))) as { action?: string; reason?: string };
    const action = body.action as Action;
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";
    if (!ACTIONS.includes(action)) return jsonError(400, "Aksi tidak dikenal.");
    if ((action === "revoke" || action === "suspend") && reason.length < 5) {
      return jsonError(400, "Alasan wajib diisi minimal 5 karakter untuk pencabutan/penangguhan.");
    }

    const member = getDb()
      .prepare("SELECT id, org_unit_id, full_name, member_number FROM members WHERE id = ? AND deleted_at IS NULL")
      .get(memberId) as { id: number; org_unit_id: number; full_name: string; member_number: string | null } | undefined;
    if (!member) return jsonError(404, "Anggota tidak ditemukan.");

    const perm = action === "reissue" ? "card.reissue" : action === "revoke" ? "card.revoke" : "card.suspend";
    const { ctx } = await requireAuth(req, perm);
    if (!canAccessOrg(ctx, member.org_unit_id)) {
      return jsonError(403, "Anggota berada di luar wilayah kewenangan Anda.");
    }

    switch (action) {
      case "reissue": {
        reissueCard(memberId, ctx.user.id, reason || "Penerbitan ulang oleh pengurus berwenang");
        break;
      }
      case "revoke":
      case "suspend":
      case "activate": {
        const card = getDb()
          .prepare("SELECT id FROM membership_cards WHERE member_id = ? ORDER BY id DESC LIMIT 1")
          .get(memberId) as { id: number } | undefined;
        if (!card) return jsonError(404, "Kartu tidak ditemukan.");
        if (action === "revoke") revokeCard(card.id, ctx.user.id, reason);
        else setCardSuspended(card.id, action === "suspend", ctx.user.id, reason);
        break;
      }
    }

    writeAudit({
      actorUserId: ctx.user.id,
      actorLabel: ctx.user.fullName,
      action: `card.${action}`,
      entityType: "membership_card",
      entityId: member.member_number ?? String(memberId),
      organizationId: member.org_unit_id,
      ip: getClientIp(req),
      metadata: { reason: reason || null },
    });

    return jsonOk({ done: true });
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    if (err instanceof Error && /wajib|tidak bisa|tidak ditemukan|sudah|Hanya/i.test(err.message)) {
      return jsonError(400, err.message);
    }
    console.error("[api/admin/members/card]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}
