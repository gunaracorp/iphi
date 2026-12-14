/**
 * MODUL KTA DIGITAL (Bagian D Modul 3) — PRIORITAS TERTINGGI.
 *
 * Keamanan:
 * - Nomor anggota: unik nasional, transaksional, tidak berubah saat pindah cabang.
 * - Token QR: 256-bit acak; DB menyimpan SHA-256 hash + salinan terenkripsi
 *   AES-256-GCM (hanya server berwenang yang bisa render ulang QR).
 * - Status kartu TERPISAH dari status iuran (tidak auto-suspend karena tunggakan).
 */
import { getDb, now } from "@/lib/db";
import { makeRandomToken, sha256Hex, encryptForStorage, decryptFromStorage } from "@/lib/security";
import { getSetting } from "@/lib/settings";
import { getOrgChain } from "@/features/organization";

export type CardStatus = "pending" | "active" | "suspended" | "expired" | "revoked" | "replaced";

export interface CardIssueResult {
  cardId: number;
  cardCode: string;
  rawToken: string; // hanya dikembalikan SEKALI saat penerbitan
}

/**
 * Terbitkan kartu untuk anggota baru (dipanggil dari transaksi approval).
 * Pemanggil bertanggung jawab berada di dalam db.transaction().
 */
export function issueCardForNewMember(memberId: number, actorUserId: number): CardIssueResult {
  return issueCardInternal(memberId, actorUserId, "issued", null);
}

/** Terbitkan ulang kartu (kartu lama → status replaced, token lama dicabut). */
export function reissueCard(memberId: number, actorUserId: number, note: string): CardIssueResult {
  const db = getDb();
  const tx = db.transaction(() => {
    const old = db
      .prepare(
        `SELECT id FROM membership_cards WHERE member_id = ? AND status IN ('active','suspended','pending')`
      )
      .get(memberId) as { id: number } | undefined;
    if (old) {
      db.prepare("UPDATE qr_tokens SET status='revoked', revoked_at=?, revoked_by=? WHERE card_id=? AND status='active'")
        .run(now(), actorUserId, old.id);
      db.prepare("UPDATE membership_cards SET status='replaced', updated_at=? WHERE id=?").run(now(), old.id);
      db.prepare("INSERT INTO card_issuance_history (card_id, action, actor_user_id, note) VALUES (?, 'replaced', ?, ?)")
        .run(old.id, actorUserId, note || "Diganti kartu baru");
    }
    return issueCardInternal(memberId, actorUserId, "reissued", note);
  });
  return tx();
}

function issueCardInternal(
  memberId: number,
  actorUserId: number | null,
  action: "issued" | "reissued",
  note: string | null
): CardIssueResult {
  const db = getDb();
  const year = new Date().getFullYear();

  // Kode kartu unik (berbeda dari nomor anggota)
  db.prepare(
    `INSERT INTO registration_counters (year, last_seq) VALUES (?, 1)
     ON CONFLICT(year) DO UPDATE SET last_seq = last_seq + 1`
  ).run(year);
  const seq = db.prepare("SELECT last_seq FROM registration_counters WHERE year = ?").get(year) as { last_seq: number };
  const cardCode = `KTA-${year}-${String(seq.last_seq).padStart(6, "0")}`;

  // Masa berlaku sesuai kebijakan yang disahkan organisasi (kosong = belum disahkan)
  const validityYears = getSetting("card_validity_years", "").trim();
  let expiresAt: string | null = null;
  if (validityYears !== "") {
    const n = Number(validityYears);
    if (Number.isFinite(n) && n > 0) {
      const d = new Date();
      d.setFullYear(d.getFullYear() + Math.floor(n));
      expiresAt = d.toISOString().slice(0, 19).replace("T", " ");
    }
  }

  const info = db
    .prepare(
      `INSERT INTO membership_cards (uuid, card_code, member_id, status, issued_at, expires_at, issued_by)
       VALUES (?, ?, ?, 'active', ?, ?, ?)`
    )
    .run(crypto.randomUUID(), cardCode, memberId, now(), expiresAt, actorUserId);
  const cardId = Number(info.lastInsertRowid);

  // Token QR kriptografis
  const rawToken = makeRandomToken();
  db.prepare(
    `INSERT INTO qr_tokens (card_id, token_hash, token_hint, token_encrypted, issued_at) VALUES (?, ?, ?, ?, ?)`
  ).run(cardId, sha256Hex(rawToken), rawToken.slice(-6), encryptForStorage(rawToken), now());

  db.prepare("INSERT INTO card_issuance_history (card_id, action, actor_user_id, note) VALUES (?, ?, ?, ?)")
    .run(cardId, action, actorUserId, note ?? "Penerbitan otomatis setelah persetujuan keanggotaan");

  return { cardId, cardCode, rawToken };
}

export function revokeCard(cardId: number, actorUserId: number, reason: string): void {
  if (!reason || reason.trim().length < 5) throw new Error("Alasan pencabutan wajib diisi (min. 5 karakter).");
  const db = getDb();
  const tx = db.transaction(() => {
    const card = db.prepare("SELECT status FROM membership_cards WHERE id = ?").get(cardId) as { status: string } | undefined;
    if (!card) throw new Error("Kartu tidak ditemukan.");
    if (["revoked", "replaced"].includes(card.status)) throw new Error("Kartu sudah tidak aktif.");
    db.prepare("UPDATE qr_tokens SET status='revoked', revoked_at=?, revoked_by=? WHERE card_id=? AND status='active'")
      .run(now(), actorUserId, cardId);
    db.prepare("UPDATE membership_cards SET status='revoked', updated_at=? WHERE id=?").run(now(), cardId);
    db.prepare("INSERT INTO card_issuance_history (card_id, action, actor_user_id, note) VALUES (?, 'revoked', ?, ?)")
      .run(cardId, actorUserId, reason.trim());
  });
  tx();
}

export function setCardSuspended(cardId: number, suspended: boolean, actorUserId: number, note: string): void {
  const db = getDb();
  const tx = db.transaction(() => {
    const card = db.prepare("SELECT status FROM membership_cards WHERE id = ?").get(cardId) as { status: string } | undefined;
    if (!card) throw new Error("Kartu tidak ditemukan.");
    if (suspended) {
      if (card.status !== "active") throw new Error("Hanya kartu aktif yang bisa ditangguhkan.");
      db.prepare("UPDATE membership_cards SET status='suspended', updated_at=? WHERE id=?").run(now(), cardId);
      db.prepare("INSERT INTO card_issuance_history (card_id, action, actor_user_id, note) VALUES (?, 'suspended', ?, ?)")
        .run(cardId, actorUserId, note || "Ditangguhkan oleh pengurus berwenang");
    } else {
      if (card.status !== "suspended") throw new Error("Hanya kartu ditangguhkan yang bisa diaktifkan kembali.");
      db.prepare("UPDATE membership_cards SET status='active', updated_at=? WHERE id=?").run(now(), cardId);
      db.prepare("INSERT INTO card_issuance_history (card_id, action, actor_user_id, note) VALUES (?, 'activated', ?, ?)")
        .run(cardId, actorUserId, note || "Diaktifkan kembali");
    }
  });
  tx();
}

export interface CardDetail {
  id: number;
  uuid: string;
  cardCode: string;
  status: CardStatus;
  issuedAt: string | null;
  expiresAt: string | null;
  member: {
    id: number;
    uuid: string;
    memberNumber: string | null;
    fullName: string;
    membershipTypeName: string;
    orgUnitId: number;
    orgUnitName: string;
    orgChain: Array<{ name: string; level: string }>;
    photoFileId: number | null;
    status: string;
  };
  qrToken: string | null; // token aktif (didekripsi) — hanya utk pemilik/admin berwenang
  qrTokenHint: string | null;
  history: Array<{ action: string; note: string | null; createdAt: string }>;
}

/** Data lengkap kartu + member + unit untuk render KTA. */
export function getCardByMemberId(memberId: number): CardDetail | null {
  const db = getDb();
  const card = db
    .prepare(`SELECT * FROM membership_cards WHERE member_id = ? ORDER BY id DESC LIMIT 1`)
    .get(memberId) as Record<string, unknown> | undefined;
  if (!card) return null;
  const member = db
    .prepare(
      `SELECT m.*, t.name AS type_name, o.name AS org_name FROM members m
        JOIN membership_types t ON t.id = m.membership_type_id
        JOIN organizations o ON o.id = m.org_unit_id
        WHERE m.id = ?`
    )
    .get(memberId) as Record<string, unknown> | undefined;
  if (!member) return null;
  const tokenRow = db
    .prepare(`SELECT * FROM qr_tokens WHERE card_id = ? AND status='active' ORDER BY id DESC LIMIT 1`)
    .get(Number(card.id)) as Record<string, unknown> | undefined;
  const history = db
    .prepare(`SELECT action, note, created_at FROM card_issuance_history WHERE card_id = ? ORDER BY created_at DESC`)
    .all(card.id) as Array<{ action: string; note: string | null; created_at: string }>;

  const chain = getOrgChain(Number(member.org_unit_id)).map((n) => ({ name: n.name, level: n.levelLabel }));

  return {
    id: Number(card.id),
    uuid: String(card.uuid),
    cardCode: String(card.card_code),
    status: String(card.status) as CardStatus,
    issuedAt: (card.issued_at as string) ?? null,
    expiresAt: (card.expires_at as string) ?? null,
    member: {
      id: Number(member.id),
      uuid: String(member.uuid),
      memberNumber: (member.member_number as string) ?? null,
      fullName: String(member.full_name),
      membershipTypeName: String(member.type_name),
      orgUnitId: Number(member.org_unit_id),
      orgUnitName: String(member.org_name),
      orgChain: chain,
      photoFileId: member.photo_file_id ? Number(member.photo_file_id) : null,
      status: String(member.status),
    },
    qrToken: tokenRow ? (decryptFromStorage(String(tokenRow.token_encrypted)) ?? null) : null,
    qrTokenHint: tokenRow ? String(tokenRow.token_hint) : null,
    history: history.map((h) => ({ action: h.action, note: h.note, createdAt: h.created_at })),
  };
}

export function getCardById(cardId: number): CardDetail | null {
  const row = getDb().prepare("SELECT member_id FROM membership_cards WHERE id = ?").get(cardId) as
    | { member_id: number }
    | undefined;
  return row ? getCardByMemberId(Number(row.member_id)) : null;
}
