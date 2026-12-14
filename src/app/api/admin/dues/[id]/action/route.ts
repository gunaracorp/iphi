/**
 * API aksi konfigurasi iuran — ubah / aktifkan (pengesahan) / nonaktifkan.
 * Permission: finance.manage.
 */
import { NextRequest } from "next/server";
import { checkSameOrigin, jsonError, jsonOk, GuardError, requireAuth } from "@/lib/api-guard";
import { updateDuesConfig, setDuesConfigActive } from "@/features/finance";
import { writeAudit } from "@/lib/audit";

const ACTIONS = ["ubah", "aktifkan", "nonaktifkan"] as const;
type Action = (typeof ACTIONS)[number];

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    if (!checkSameOrigin(req)) return jsonError(403, "Permintaan tidak sah (origin).");
    const { id } = await context.params;
    const duesId = Number(id);
    if (!Number.isInteger(duesId)) return jsonError(400, "ID tidak valid.");
    const { ctx } = await requireAuth(req, "finance.manage");

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const action = body.action as Action;
    if (!ACTIONS.includes(action)) return jsonError(400, "Aksi tidak dikenal.");

    switch (action) {
      case "ubah":
        updateDuesConfig(duesId, {
          id: duesId,
          name: typeof body.name === "string" ? body.name : undefined,
          amount: body.amount !== undefined ? Number(body.amount) : undefined,
          period: ["tahunan", "periodik", "sekali"].includes(String(body.period))
            ? (String(body.period) as "tahunan" | "periodik" | "sekali")
            : undefined,
        });
        break;
      case "aktifkan":
        setDuesConfigActive(duesId, true);
        break;
      case "nonaktifkan":
        setDuesConfigActive(duesId, false);
        break;
    }

    writeAudit({
      actorUserId: ctx.user.id,
      actorLabel: ctx.user.fullName,
      action: `finance.dues_${action}`,
      entityType: "dues_configuration",
      entityId: String(duesId),
      ip: req.headers.get("x-forwarded-for") ?? null,
    });
    return jsonOk({ action });
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    if (err instanceof Error && /wajib|minimal|harus|sudah|tidak|ditemukan/i.test(err.message)) {
      return jsonError(400, err.message);
    }
    console.error("[api/admin/dues/action]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}
