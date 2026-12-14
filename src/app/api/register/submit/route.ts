/**
 * API SUBMIT PENDAFTARAN (Bagian J).
 * Menerima payload wizard lengkap + foto (data URL) + opsi pembuatan akun.
 * Server-side validation KETAT (zod), rate limit, transaksi aman.
 * Duplikasi ditandai untuk pemeriksaan manual operator — tidak digabung otomatis.
 */
import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb, now } from "@/lib/db";
import { checkSameOrigin, getClientIp, jsonError, jsonOk, enforceRateLimit, GuardError } from "@/lib/api-guard";
import { normalizePhone, hashPassword } from "@/lib/security";
import { createApplication } from "@/features/membership";
import { saveMemberPhoto } from "@/features/files";
import { writeAudit } from "@/lib/audit";
import { randomUUID } from "node:crypto";

const schema = z.object({
  fullName: z.string().trim().min(3, "Nama minimal 3 karakter").max(100, "Nama maksimal 100 karakter"),
  phone: z.string().trim().min(8, "Nomor HP tidak valid").max(20),
  email: z.string().trim().max(120).optional().or(z.literal("")),
  address: z.string().trim().max(200, "Alamat maksimal 200 karakter").optional().or(z.literal("")),
  gender: z.enum(["L", "P", ""]).optional(),
  orgUnitId: z.number().int().positive(),
  membershipTypeId: z.number().int().positive(),
  photoDataUrl: z.string().optional(),
  statementAgreed: z.literal(true, { error: "Pernyataan keanggotaan wajib disetujui" }),
  privacyConsented: z.literal(true, { error: "Persetujuan privasi wajib diberikan" }),
  createAccount: z.boolean().default(false),
  password: z.string().min(8, "Password minimal 8 karakter").max(128).optional(),
});

export async function POST(req: NextRequest) {
  try {
    if (!checkSameOrigin(req)) return jsonError(403, "Permintaan tidak sah (origin).");
    enforceRateLimit(req, "register", 8, 60 * 60_000);
    const ip = getClientIp(req);

    const raw = await req.json().catch(() => null);
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      return jsonError(400, first?.message ?? "Data tidak valid.");
    }
    const data = parsed.data;

    const db = getDb();
    // Validasi referensi
    const unit = db
      .prepare("SELECT id, is_active FROM organizations WHERE id = ? AND deleted_at IS NULL")
      .get(data.orgUnitId) as { id: number; is_active: number } | undefined;
    if (!unit || !unit.is_active) return jsonError(400, "Unit organisasi tidak dikenal atau tidak aktif.");
    const mtype = db
      .prepare("SELECT id FROM membership_types WHERE id = ? AND is_active = 1")
      .get(data.membershipTypeId) as { id: number } | undefined;
    if (!mtype) return jsonError(400, "Jenis keanggotaan tidak tersedia.");

    const phoneNorm = normalizePhone(data.phone);
    if (!phoneNorm) return jsonError(400, "Nomor HP tidak valid. Gunakan format 08xxxxxxxxxx.");
    if (data.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(data.email)) {
      return jsonError(400, "Email tidak valid.");
    }

    // Akun opsional (pendaftaran mandiri)
    let userId: number | null = null;
    if (data.createAccount) {
      if (!data.password) return jsonError(400, "Password wajib diisi bila membuat akun.");
      const loginEmail = data.email?.trim().toLowerCase();
      if (!loginEmail && !phoneNorm) return jsonError(400, "Email atau nomor HP wajib untuk akun.");
      // pastikan belum dipakai
      const clash = db
        .prepare(`SELECT id FROM users WHERE deleted_at IS NULL AND (lower(email) = ? OR phone_normalized = ?)`)
        .get(loginEmail ?? "", phoneNorm) as { id: number } | undefined;
      if (clash) return jsonError(409, "Email atau nomor HP sudah terdaftar sebagai akun. Silakan login.");

      const info = db
        .prepare(
          `INSERT INTO users (uuid, email, phone_normalized, password_hash, full_name, status)
           VALUES (?, ?, ?, ?, ?, 'active')`
        )
        .run(randomUUID(), loginEmail || null, phoneNorm, hashPassword(data.password), data.fullName);
      userId = Number(info.lastInsertRowid);
      db.prepare(
        "INSERT INTO user_roles (user_id, role_id, organization_id) VALUES (?, (SELECT id FROM roles WHERE code='anggota'), NULL)"
      ).run(userId);
    }

    // Foto (opsional): validasi magic bytes + re-encode + strip metadata
    let photoFileId: number | null = null;
    if (data.photoDataUrl) {
      const m = data.photoDataUrl.match(/^data:image\/(png|jpeg|webp);base64,(.+)$/);
      if (!m) return jsonError(400, "Format foto tidak didukung.");
      const buf = Buffer.from(m[2], "base64");
      try {
        const saved = await saveMemberPhoto(buf, userId, userId);
        photoFileId = saved.fileId;
      } catch (err) {
        return jsonError(400, err instanceof Error ? err.message : "Foto gagal diproses.");
      }
    }

    const result = createApplication({
      fullName: data.fullName,
      phone: phoneNorm,
      email: data.email || null,
      address: data.address || null,
      gender: data.gender === "L" || data.gender === "P" ? data.gender : null,
      orgUnitId: data.orgUnitId,
      membershipTypeId: data.membershipTypeId,
      photoFileId,
      statementAgreed: true,
      privacyConsented: true,
      userId,
      source: userId ? "mandiri" : "operator",
      ip,
    });

    writeAudit({
      actorUserId: userId,
      actorLabel: data.fullName,
      action: "membership.application_submitted",
      entityType: "membership_application",
      entityId: result.registrationNumber,
      organizationId: data.orgUnitId,
      ip,
      metadata: { duplicates: result.duplicateFlags.length, hasPhoto: photoFileId !== null },
    });

    return jsonOk(
      {
        registrationNumber: result.registrationNumber,
        trackingUrl: `/tracking/${result.registrationNumber}`,
        duplicateFlagged: result.duplicateFlags.length > 0,
        accountCreated: userId !== null,
      },
      201
    );
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    console.error("[api/register/submit]", err);
    return jsonError(500, "Terjadi kesalahan pada server. Permohonan belum tersimpan.");
  }
}
