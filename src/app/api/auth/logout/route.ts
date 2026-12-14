import { NextRequest } from "next/server";
import { destroySession } from "@/lib/auth";
import { checkSameOrigin, jsonError, jsonOk, GuardError } from "@/lib/api-guard";
import { writeAudit } from "@/lib/audit";
import { getAuthContext } from "@/lib/rbac";

export async function POST(req: NextRequest) {
  try {
    if (!checkSameOrigin(req)) return jsonError(403, "Permintaan tidak sah (origin).");
    const ctx = await getAuthContext();
    if (ctx) writeAudit({ actorUserId: ctx.user.id, action: "auth.logout", ip: req.headers.get("x-forwarded-for") ?? null });
    await destroySession();
    return jsonOk({ redirect: "/" });
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    console.error("[api/auth/logout]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}
