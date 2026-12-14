/**
 * Penjaga API — otorisasi backend WAJIB untuk setiap route sensitif.
 * Termasuk pemeriksaan origin (anti-CSRF) untuk mutasi.
 */
import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, hasPermission, canAccessOrg, type AuthContext } from "@/lib/rbac";
import { checkRateLimit } from "@/lib/rate-limit";

export function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "unknown";
}

/** Mutasi wajib berasal dari origin yang sama (SameSite + origin check). */
export function checkSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // non-browser client / same-origin form fallback
  try {
    const o = new URL(origin);
    const host = req.headers.get("host");
    return o.host === host;
  } catch {
    return false;
  }
}

export function jsonError(status: number, message: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ ok: false, error: message, ...extra }, { status });
}

export function jsonOk(data: Record<string, unknown>, status = 200) {
  return NextResponse.json({ ok: true, ...data }, { status });
}

interface Guarded {
  ctx: AuthContext;
}

/** Tidak mengembalikan respons = lolos (dipakai dengan try/catch pattern). */
export class GuardError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Wajib sudah login + permission tertentu. Melempar GuardError bila gagal. */
export async function requireAuth(req: NextRequest, permission?: string): Promise<Guarded> {
  const ctx = await getAuthContext();
  if (!ctx) throw new GuardError(401, "Sesi tidak aktif. Silakan login kembali.");
  if (permission && !hasPermission(ctx, permission)) {
    throw new GuardError(403, "Anda tidak memiliki kewenangan untuk aksi ini.");
  }
  return { ctx };
}

/** Wajib permission DAN akses ke unit organisasi tertentu. */
export async function requireOrgAccess(
  req: NextRequest,
  orgId: number | null | undefined,
  permission?: string
): Promise<Guarded> {
  const g = await requireAuth(req, permission);
  if (!canAccessOrg(g.ctx, orgId)) {
    throw new GuardError(403, "Data berada di luar wilayah kewenangan Anda.");
  }
  return g;
}

/** Rate limit untuk endpoint sensitif (login, verifikasi, upload). */
export function enforceRateLimit(
  req: NextRequest,
  bucket: string,
  limit: number,
  windowMs: number
): void {
  const ip = getClientIp(req);
  const r = checkRateLimit(`${bucket}:${ip}`, limit, windowMs);
  if (!r.allowed) {
    throw new GuardError(429, `Terlalu banyak permintaan. Coba lagi dalam ${r.retryAfterSeconds} detik.`);
  }
}
