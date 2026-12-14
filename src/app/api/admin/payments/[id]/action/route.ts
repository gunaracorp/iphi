/**
 * API verifikasi pembayaran — setujui (kuitansi + kas otomatis) atau tolak.
 * Permission: finance.manage.
 */
import { NextRequest } from "next/server";
import { checkSameOrigin, jsonError, jsonOk, GuardError, requireAuth } from "@/lib/api-guard";
import { verifyPayment } from "@/features/finance";
import { writeAudit } from "@/lib/audit";

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    if (!checkSameOrigin(req)) return jsonError(403, "Permintaan tidak sah (origin).");
    const { id } = await context.params;
    const paymentId = Number(id);
    if (!Number.isInteger(paymentId)) return jsonError(400, "ID tidak valid.");
    const { ctx } = await requireAuth(req, "finance.manage");

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const approve = body.action === "verifikasi";
    const reason = typeof body.reason === "string" ? body.reason : undefined;
    if (!approve && body.action !== "tolak") return jsonError(400, "Aksi tidak dikenal.");

    const result = verifyPayment({ paymentId, approve, reason, actorUserId: ctx.user.id });

    writeAudit({
      actorUserId: ctx.user.id,
      actorLabel: ctx.user.fullName,
      action: approve ? "finance.payment_verify" : "finance.payment_reject",
      entityType: "payment",
      entityId: String(paymentId),
      ip: req.headers.get("x-forwarded-for") ?? null,
      metadata: approve ? { receiptNumber: result.receiptNumber } : { reason: reason ?? "" },
    });
    return jsonOk({ action: approve ? "verifikasi" : "tolak", ...result });
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    if (err instanceof Error && /wajib|harus|sudah|tidak|ditemukan/i.test(err.message)) {
      return jsonError(400, err.message);
    }
    console.error("[api/admin/payments/action]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}
