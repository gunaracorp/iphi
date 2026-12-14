/**
 * API penerbitan tagihan iuran (bulk sesuai scope pengelola) (Tahap 5).
 * Permission: finance.manage.
 */
import { NextRequest } from "next/server";
import { checkSameOrigin, jsonError, jsonOk, GuardError, requireAuth } from "@/lib/api-guard";
import { generateInvoices } from "@/features/finance";
import { writeAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    if (!checkSameOrigin(req)) return jsonError(403, "Permintaan tidak sah (origin).");
    const { ctx } = await requireAuth(req, "finance.manage");

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const duesConfigurationId = Number(body.dues_configuration_id);
    if (!Number.isInteger(duesConfigurationId)) return jsonError(400, "Jenis iuran wajib dipilih.");
    const periodLabel = String(body.period_label ?? "").trim();
    if (!periodLabel) return jsonError(400, "Label periode wajib diisi (mis. 2026).");
    const dueDateRaw = String(body.due_date ?? "").trim();
    const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(dueDateRaw) ? dueDateRaw : null;

    const result = generateInvoices({
      duesConfigurationId,
      periodLabel,
      dueDate,
      scopeOrgIds: ctx.scope,
      actorUserId: ctx.user.id,
    });

    writeAudit({
      actorUserId: ctx.user.id,
      actorLabel: ctx.user.fullName,
      action: "finance.invoice_generate",
      entityType: "dues_configuration",
      entityId: String(duesConfigurationId),
      ip: req.headers.get("x-forwarded-for") ?? null,
      metadata: { period: periodLabel, created: result.created, skipped: result.skipped, dueDate },
    });
    return jsonOk({ ...result }, 201);
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    if (err instanceof Error && /wajib|belum|harus|tidak|ditemukan/i.test(err.message)) {
      return jsonError(400, err.message);
    }
    console.error("[api/admin/invoices]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}
