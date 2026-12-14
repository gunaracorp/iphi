/**
 * API buku kas — catat penerimaan/pengeluaran manual (Tahap 5).
 * Permission: finance.manage.
 */
import { NextRequest } from "next/server";
import { checkSameOrigin, jsonError, jsonOk, GuardError, requireOrgAccess } from "@/lib/api-guard";
import { addTransaction } from "@/features/finance";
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

    const type = String(body.type) === "pengeluaran" ? "pengeluaran" : "penerimaan";
    const result = addTransaction({
      type,
      category: String(body.category ?? ""),
      amount: Number(body.amount),
      note: typeof body.note === "string" && body.note.trim() ? body.note.trim() : null,
      transactionDate: String(body.transaction_date ?? ""),
      organizationId,
      actorUserId: ctx.user.id,
    });

    writeAudit({
      actorUserId: ctx.user.id,
      actorLabel: ctx.user.fullName,
      action: "finance.transaction_create",
      entityType: "financial_transaction",
      entityId: result.transactionNumber,
      organizationId,
      ip: req.headers.get("x-forwarded-for") ?? null,
      metadata: { type, amount: Number(body.amount), category: String(body.category ?? "") },
    });
    return jsonOk(result, 201);
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    if (err instanceof Error && /wajib|harus|lebih|valid|dikenal/i.test(err.message)) {
      return jsonError(400, err.message);
    }
    console.error("[api/admin/transactions]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}
