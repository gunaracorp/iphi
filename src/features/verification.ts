/**
 * MODUL VERIFIKASI PUBLIK (Bagian D Modul 4).
 * - Hanya menampilkan informasi minimum; TIDAK menampilkan NIK, alamat,
 *   email pribadi, nomor HP, tanggal lahir, atau dokumen.
 * - Rate limit per IP dari pengaturan + log permintaan (tanpa data pribadi).
 * - Nomor anggota disamarkan; token tidak dapat ditebak (256-bit acak).
 */
import { getDb, now } from "@/lib/db";
import { sha256Hex } from "@/lib/security";
import { getSettingInt } from "@/lib/settings";
import { checkRateLimit } from "@/lib/rate-limit";

export type VerifyResultStatus = "valid" | "tidak_aktif" | "dicabut" | "tidak_ditemukan" | "rate_limited";

export interface VerifyResult {
  status: VerifyResultStatus;
  message: string;
  card?: {
    memberName: string;
    memberNumberMasked: string;
    membershipType: string;
    orgUnitName: string;
    orgPusatName: string | null;
    cardStatus: string;
    cardStatusLabel: string;
    issuedAt: string | null;
    expiresAt: string | null;
    photoAvailable: boolean;
  };
}

const CARD_STATUS_TEXT: Record<string, string> = {
  pending: "Menunggu Penerbitan",
  active: "Aktif",
  suspended: "Ditangguhkan",
  expired: "Kedaluwarsa",
  revoked: "Dicabut",
  replaced: "Diganti",
};

function logVerification(ip: string, tokenHash: string, result: VerifyResultStatus) {
  getDb()
    .prepare("INSERT INTO verification_requests (ip, token_preview, result) VALUES (?, ?, ?)")
    .run(ip, tokenHash.slice(0, 4), result);
}

/**
 * Verifikasi token QR dari URL publik /verify/{token}.
 * Token dicocokkan sebagai SHA-256 hash — token mentah tidak disimpan.
 */
export function verifyCardToken(rawToken: string, ip: string): VerifyResult {
  const db = getDb();

  // Rate limit ganda: memori cepat + log tabel (audit)
  const perHour = getSettingInt("verification_rate_per_hour", 30);
  const mem = checkRateLimit(`verify:${ip}`, perHour, 3_600_000);
  if (!mem.allowed) {
    logVerification(ip, "n/a", "rate_limited");
    return {
      status: "rate_limited",
      message: "Terlalu banyak permintaan verifikasi dari jaringan Anda. Silakan coba lagi nanti.",
    };
  }

  const tokenHash = sha256Hex(rawToken);
  const row = db
    .prepare(
      `SELECT t.id AS token_id, t.status AS token_status, c.id AS card_id, c.status AS card_status,
              c.issued_at, c.expires_at, m.full_name, m.member_number, m.photo_file_id,
              t2.name AS type_name, o.name AS org_name
        FROM qr_tokens t
        JOIN membership_cards c ON c.id = t.card_id
        JOIN members m ON m.id = c.member_id
        JOIN membership_types t2 ON t2.id = m.membership_type_id
        JOIN organizations o ON o.id = m.org_unit_id
        WHERE t.token_hash = ?
        LIMIT 1`
    )
    .get(tokenHash) as Record<string, unknown> | undefined;

  if (!row) {
    logVerification(ip, tokenHash, "tidak_ditemukan");
    return { status: "tidak_ditemukan", message: "KARTU TIDAK DITEMUKAN — kode verifikasi tidak dikenali. Pastikan memindai QR pada KTA resmi IPHI." };
  }

  if (row.token_status !== "active") {
    logVerification(ip, tokenHash, "dicabut");
    return { status: "dicabut", message: "KARTU TIDAK AKTIF — kode verifikasi telah dicabut atau diganti." };
  }

  const cardStatus = String(row.card_status);
  const masked = maskNumber(String(row.member_number ?? ""));

  if (cardStatus !== "active") {
    logVerification(ip, tokenHash, "tidak_aktif");
    logVerificationCleanup(cardStatus);
    return {
      status: "tidak_aktif",
      message: `KARTU TIDAK AKTIF — status kartu: ${CARD_STATUS_TEXT[cardStatus] ?? cardStatus}.`,
      card: buildCardInfo(row, cardStatus),
    };
  }

  logVerification(ip, tokenHash, "valid");
  return {
    status: "valid",
    message: "KARTU VALID — identitas terverifikasi sebagai anggota IPHI.",
    card: buildCardInfo(row, cardStatus),
  };
}

function logVerificationCleanup(_s: string) {
  /* placeholder: hasil tidak aktif tetap tercatat di atas */
}

function buildCardInfo(row: Record<string, unknown>, cardStatus: string) {
  return {
    memberName: String(row.full_name),
    memberNumberMasked: maskNumber(String(row.member_number ?? "")),
    membershipType: String(row.type_name),
    orgUnitName: String(row.org_name),
    orgPusatName: null,
    cardStatus,
    cardStatusLabel: CARD_STATUS_TEXT[cardStatus] ?? cardStatus,
    issuedAt: (row.issued_at as string) ?? null,
    expiresAt: (row.expires_at as string) ?? null,
    photoAvailable: row.photo_file_id !== null && row.photo_file_id !== undefined,
  };
}

function maskNumber(memberNumber: string): string {
  if (!memberNumber) return "—";
  const parts = memberNumber.split("-");
  const digits = parts[2] ?? "";
  return `${parts[0]}-${parts[1]}-•••${digits.slice(-3)}`;
}
