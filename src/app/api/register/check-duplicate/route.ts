/**
 * API pratinjau duplikasi (feedback langsung di wizard).
 * PRIVASI: hanya mengembalikan penanda boolean, TANPA identitas anggota.
 * Pemeriksaan menyeluruh & manual tetap dilakukan operator saat verifikasi.
 */
import { NextRequest } from "next/server";
import { jsonError, jsonOk, checkSameOrigin, enforceRateLimit, GuardError } from "@/lib/api-guard";
import { normalizePhone, normalizeName } from "@/lib/security";
import { findPotentialDuplicates } from "@/features/membership";
import { getDb } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    if (!checkSameOrigin(req)) return jsonError(403, "Permintaan tidak sah (origin).");
    enforceRateLimit(req, "dup-check", 20, 60 * 60_000);

    const body = (await req.json().catch(() => ({}))) as { fullName?: string; phone?: string; orgUnitId?: number };
    const phone = normalizePhone(String(body.phone ?? ""));
    const fullName = normalizeName(String(body.fullName ?? ""));
    const orgUnitId = Number(body.orgUnitId);
    if (!fullName || !phone || !Number.isInteger(orgUnitId)) {
      return jsonError(400, "Data belum lengkap untuk pemeriksaan.");
    }
    if (getDb().prepare("SELECT 1 FROM organizations WHERE id = ? AND deleted_at IS NULL").get(orgUnitId) === undefined) {
      return jsonError(400, "Unit organisasi tidak dikenali.");
    }

    const flags = findPotentialDuplicates(String(body.fullName), phone, orgUnitId);
    return jsonOk({ possibleDuplicate: flags.length > 0, count: flags.length });
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    console.error("[api/register/check-duplicate]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}
