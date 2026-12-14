/**
 * Unduhan PDF KTA print-ready (2 halaman: depan & belakang, ukuran ID-1).
 * Otorisasi: pemilik anggota atau admin berwenang.
 */
import { NextRequest } from "next/server";
import { getAuthContext, canAccessOrg, hasPermission } from "@/lib/rbac";
import { getCardByMemberId } from "@/features/cards";
import { renderCardPdf } from "@/features/card-render";
import { getDb } from "@/lib/db";
import { jsonError, GuardError, checkSameOrigin } from "@/lib/api-guard";

export async function GET(req: NextRequest, context: { params: Promise<{ memberUuid: string }> }) {
  try {
    if (!checkSameOrigin(req)) return jsonError(403, "Permintaan tidak sah (origin).");
    const { memberUuid } = await context.params;
    const member = getDb()
      .prepare("SELECT id, user_id, org_unit_id FROM members WHERE uuid = ? AND deleted_at IS NULL")
      .get(memberUuid) as { id: number; user_id: number | null; org_unit_id: number } | undefined;
    if (!member) return jsonError(404, "Anggota tidak ditemukan.");

    const ctx = await getAuthContext();
    if (!ctx) return jsonError(401, "Sesi tidak aktif.");
    const owner = ctx.user.id === member.user_id;
    const adminOk = hasPermission(ctx, "card.view") && canAccessOrg(ctx, member.org_unit_id);
    if (!owner && !adminOk) return jsonError(403, "Tidak berwenang.");

    const card = getCardByMemberId(member.id);
    if (!card) return jsonError(404, "Kartu belum diterbitkan.");

    const pdf = await renderCardPdf(card);
    const filename = `KTA-${(card.member.memberNumber ?? card.cardCode).replace(/[^A-Za-z0-9-]/g, "")}.pdf`;
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    console.error("[api/kta/pdf]", err);
    return jsonError(500, "Gagal menghasilkan PDF kartu.");
  }
}
