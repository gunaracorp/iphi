/**
 * API ganti password anggota (sesi milik sendiri).
 */
import { NextRequest } from "next/server";
import { getDb, now } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/security";
import { getSessionUser } from "@/lib/auth";
import { checkSameOrigin, jsonError, jsonOk, enforceRateLimit, GuardError } from "@/lib/api-guard";
import { writeAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    if (!checkSameOrigin(req)) return jsonError(403, "Permintaan tidak sah (origin).");
    enforceRateLimit(req, "chpass", 5, 15 * 60_000);
    const user = await getSessionUser();
    if (!user) return jsonError(401, "Sesi tidak aktif.");

    const body = (await req.json().catch(() => ({}))) as { currentPassword?: string; newPassword?: string };
    const current = String(body.currentPassword ?? "");
    const next = String(body.newPassword ?? "");
    if (next.length < 8) return jsonError(400, "Password baru minimal 8 karakter.");

    const db = getDb();
    const row = db.prepare("SELECT password_hash FROM users WHERE id = ?").get(user.id) as { password_hash: string };
    if (!verifyPassword(current, row.password_hash)) {
      return jsonError(400, "Password saat ini tidak sesuai.");
    }

    db.prepare("UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = ? WHERE id = ?")
      .run(hashPassword(next), now(), user.id);

    writeAudit({ actorUserId: user.id, action: "auth.change_password", entityType: "user", entityId: user.id, ip: req.headers.get("x-forwarded-for") ?? null });
    return jsonOk({ done: true });
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    console.error("[api/portal/change-password]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}
