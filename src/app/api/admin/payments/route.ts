/**
 * API pencatatan pembayaran tagihan (transfer/tunai — verifikasi manual) (Tahap 5).
 * Permission: finance.manage.
 */
import { NextRequest } from "next/server";
import { checkSameOrigin, jsonError, jsonOk, GuardError, requireAuth } from "@/lib/api-guard";
import { recordPayment } from "@/features/finance";
import { writeAudit } from "@/lib/audit";

const METHODS = ["transfer_manual", "gateway", "tunai", "lainnya"] as const;

export async function POST(req: NextRequest) {
  try {
    if (!checkSameOrigin(req)) return jsonError(403, "Permintaan tidak sah (origin).");
    const { ctx } = await requireAuth(req, "finance.manage");

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const invoiceId = Number(body.invoice_id);
    if (!Number.isInteger(invoiceId)) return jsonError(400, "Tagihan tidak valid.");
    const method = METHODS.includes(body.method as (typeof METHODS)[number])
      ? (body.method as (typeof METHODS)[number])
      : "transfer_manual";

    const result = recordPayment({
      invoiceId,
      amount: body.amount !== undefined && body.amount !== "" ? Number(body.amount) : undefined,
      method,
      actorUserId: ctx.user.id,
    });

    writeAudit({
      actorUserId: ctx.user.id,
      actorLabel: ctx.user.fullName,
      action: "finance.payment_record",
      entityType: "payment",
      entityId: result.uuid,
      ip: req.headers.get("x-forwarded-for") ?? null,
      metadata: { invoiceId, method },
    });
    return jsonOk(result, 201);
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    if (err instanceof Error && /wajib|harus|sudah|tidak|ditemukan|Masih/i.test(err.message)) {
      return jsonError(400, err.message);
    }
    console.error("[api/admin/payments]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}
