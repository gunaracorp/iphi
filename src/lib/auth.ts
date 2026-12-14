/**
 * AUTH — sesi login berbasis cookie httpOnly + tabel sessions.
 * Token sesi acak 256-bit; DB menyimpan HASH-nya saja.
 * Otorisasi detail (permission + scope organisasi) ada di src/lib/rbac.ts.
 */
import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { getDb, now } from "@/lib/db";
import { sha256Hex, verifyPassword, normalizePhone } from "@/lib/security";

export const SESSION_COOKIE = "siphi_session";
const SESSION_TTL_DAYS = 7;
const MAX_FAILED = 5;
const LOCK_MINUTES = 15;

export interface SessionUser {
  id: number;
  uuid: string;
  email: string | null;
  phoneNormalized: string | null;
  fullName: string;
  status: string;
  mustChangePassword: boolean;
}

export interface LoginResult {
  ok: boolean;
  error?: string;
  user?: SessionUser;
  sessionToken?: string;
  sessionExpiresAt?: string;
}

/** Mencoba login dengan email ATAU nomor HP. Melindungi brute force. */
export function loginWithIdentifier(
  identifier: string,
  password: string,
  ip: string,
  userAgent: string
): LoginResult {
  const db = getDb();
  const idNorm = identifier.trim().toLowerCase();
  const phoneNorm = normalizePhone(identifier);

  const user = db
    .prepare(
      `SELECT * FROM users WHERE deleted_at IS NULL AND status = 'active'
        AND (lower(email) = ? ${phoneNorm ? "OR phone_normalized = ?" : ""})`
    )
    .get(...(phoneNorm ? [idNorm, phoneNorm] : [idNorm])) as Record<string, unknown> | undefined;

  if (!user) {
    return { ok: false, error: "Email/nomor HP atau password tidak sesuai." };
  }

  // Proteksi brute force: kunci sementara setelah 5 kali gagal
  if (user.locked_until && String(user.locked_until) > now()) {
    return {
      ok: false,
      error: "Akun sementara terkunci karena percobaan login gagal berulang. Coba lagi nanti.",
    };
  }

  if (!verifyPassword(password, String(user.password_hash))) {
    const failed = Number(user.failed_login_count) + 1;
    const lock =
      failed >= MAX_FAILED
        ? new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString().slice(0, 19).replace("T", " ")
        : null;
    db.prepare("UPDATE users SET failed_login_count = ?, locked_until = ? WHERE id = ?").run(
      failed,
      lock,
      user.id
    );
    return { ok: false, error: "Email/nomor HP atau password tidak sesuai." };
  }

  // Sukses — reset penghitung gagal
  db.prepare(
    "UPDATE users SET failed_login_count = 0, locked_until = NULL, last_login_at = ? WHERE id = ?"
  ).run(now(), user.id);

  // Buat sesi (simpan hash token saja)
  const rawToken = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 86_400_000)
    .toISOString()
    .slice(0, 19)
    .replace("T", " ");
  db.prepare(
    "INSERT INTO sessions (token_hash, user_id, ip, user_agent, expires_at) VALUES (?, ?, ?, ?, ?)"
  ).run(sha256Hex(rawToken), user.id, ip, userAgent.slice(0, 250), expiresAt);

  return {
    ok: true,
    user: {
      id: Number(user.id),
      uuid: String(user.uuid),
      email: (user.email as string) ?? null,
      phoneNormalized: (user.phone_normalized as string) ?? null,
      fullName: String(user.full_name),
      status: String(user.status),
      mustChangePassword: Number(user.must_change_password) === 1,
    },
    sessionToken: rawToken,
    sessionExpiresAt: expiresAt,
  };
}

/**
 * Menulis cookie sesi ke response. WAJIB dipanggil dari route handler
 * dengan await (konteks request aktif) setelah login sukses.
 */
export async function writeSessionCookie(rawToken: string, expiresAt: string): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    expires: new Date(expiresAt.replace(" ", "T") + "Z"),
    path: "/",
  });
}

/** Menghapus sesi saat ini (logout). */
export async function destroySession() {
  const store = await cookies();
  const raw = store.get(SESSION_COOKIE)?.value;
  if (raw) {
    getDb().prepare("DELETE FROM sessions WHERE token_hash = ?").run(sha256Hex(raw));
  }
  store.delete(SESSION_COOKIE);
}

/** Mengambil pengguna dari sesi aktif (untuk server component / API). */
export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const raw = store.get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = ? AND s.expires_at > ? AND u.deleted_at IS NULL AND u.status = 'active'`
    )
    .get(sha256Hex(raw), now()) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    id: Number(row.id),
    uuid: String(row.uuid),
    email: (row.email as string) ?? null,
    phoneNormalized: (row.phone_normalized as string) ?? null,
    fullName: String(row.full_name),
    status: String(row.status),
    mustChangePassword: Number(row.must_change_password) === 1,
  };
}
