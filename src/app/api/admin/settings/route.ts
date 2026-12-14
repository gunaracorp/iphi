/**
 * API pengaturan sistem — hanya super admin / admin pusat.
 * Setiap perubahan tercatat di audit log.
 */
import { NextRequest } from "next/server";
import { checkSameOrigin, getClientIp, jsonError, jsonOk, GuardError, requireAuth } from "@/lib/api-guard";
import { setSetting } from "@/lib/settings";
import { writeAudit } from "@/lib/audit";

const EDITABLE = new Set([
  "org_name_official",
  "member_number_format",
  "registration_number_format",
  "card_validity_years",
  "photo_max_bytes",
  "verification_rate_per_hour",
  "privacy_policy_version",
  "duplication_check_threshold",
  "site_statistics_public",
  "secretariat_address",
  "secretariat_phone",
  "secretariat_email",
  "otp_provider",
  "wa_provider",
  "payment_provider",
]);

export async function POST(req: NextRequest) {
  try {
    if (!checkSameOrigin(req)) return jsonError(403, "Permintaan tidak sah (origin).");
    const { ctx } = await requireAuth(req, "settings.manage");

    const body = (await req.json().catch(() => ({}))) as { settings?: Record<string, string> };
    const entries = Object.entries(body.settings ?? {}).filter(([k]) => EDITABLE.has(k));
    if (entries.length === 0) return jsonError(400, "Tidak ada pengaturan valid untuk disimpan.");

    // Validasi format nomor anggota: wajib memuat {year} dan {seq:N}
    const fmt = entries.find(([k]) => k === "member_number_format")?.[1];
    if (fmt !== undefined && (!fmt.includes("{year}") || !/\{seq:\d+\}/.test(fmt))) {
      return jsonError(400, "Format nomor anggota harus memuat {year} dan {seq:6} (contoh: IPHI-{year}-{seq:6}).");
    }

    for (const [key, value] of entries) {
      setSetting(key, String(value).slice(0, 500), ctx.user.id);
    }

    writeAudit({
      actorUserId: ctx.user.id,
      actorLabel: ctx.user.fullName,
      action: "settings.update",
      entityType: "system_settings",
      ip: getClientIp(req),
      metadata: { keys: entries.map(([k]) => k) },
    });

    return jsonOk({ updated: entries.length });
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    console.error("[api/admin/settings]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}
