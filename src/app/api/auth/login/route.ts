/**
 * API LOGIN — rate limit per IP + audit.
 */
import { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { loginWithIdentifier, writeSessionCookie } from "@/lib/auth";
import { checkSameOrigin, getClientIp, jsonError, jsonOk, enforceRateLimit, GuardError } from "@/lib/api-guard";
import { getDb } from "@/lib/db";
import { writeAudit } from "@/lib/audit";

const ADMIN_ROLES = new Set([
  "super_admin", "admin_pusat", "operator_pusat", "admin_wilayah", "operator_wilayah",
  "admin_daerah", "operator_daerah", "admin_cabang", "operator_cabang",
  "admin_ranting", "operator_ranting", "verifikator", "petugas_keuangan",
  "auditor", "event_manager", "helpdesk",
]);

export async function POST(req: NextRequest) {
  try {
    if (!checkSameOrigin(req)) return jsonError(403, "Permintaan tidak sah (origin).");
    enforceRateLimit(req, "login", 10, 10 * 60_000); // 10 percobaan / 10 menit / IP

    const body = (await req.json().catch(() => ({}))) as { identifier?: string; password?: string };
    const identifier = String(body.identifier ?? "").trim();
    const password = String(body.password ?? "");
    if (!identifier || !password) return jsonError(400, "Email/nomor HP dan password wajib diisi.");

    const ip = getClientIp(req);
    const result = loginWithIdentifier(identifier, password, ip, req.headers.get("user-agent") ?? "");

    if (!result.ok) {
      writeAudit({ action: "auth.login_failed", entityType: "user", entityId: identifier, ip, actorLabel: identifier });
      return jsonError(401, result.error ?? "Login gagal.");
    }

    // Tulis cookie sesi dalam konteks route handler (wajib await)
    await writeSessionCookie(result.sessionToken!, result.sessionExpiresAt!);

    // Tentukan tujuan: pengurus → /admin, anggota → /portal
    const roles = getDb()
      .prepare(
        `SELECT r.code FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = ?`
      )
      .all(result.user!.id) as Array<{ code: string }>;
    const isAdmin = roles.some((r) => ADMIN_ROLES.has(r.code));

    writeAudit({ actorUserId: result.user!.id, actorLabel: result.user!.fullName, action: "auth.login", ip });
    return jsonOk({ user: { fullName: result.user!.fullName }, redirect: isAdmin ? "/admin" : "/portal" });
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    console.error("[api/auth/login]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}
