/**
 * MODUL KEANGGOTAAN (Bagian D Modul 2) — alur wajib:
 * CALON ANGGOTA → DAFTAR → VALIDASI → VERIFIKASI OPERATOR →
 * PERSETUJUAN PENGURUS BERWENANG → NOMOR ANGGOTA → KTA DIGITAL.
 *
 * Prinsip penting:
 * - Nomor anggota nasional dihasilkan transaksional (tidak mungkin duplikat).
 * - Identitas anggota TIDAK berubah saat pindah wilayah (lihat transferMember).
 * - Duplikasi TIDAK digabung otomatis; hanya ditandai untuk pemeriksaan manual.
 */
import { getDb, now } from "@/lib/db";
import { normalizeName } from "@/lib/security";
import { getSetting } from "@/lib/settings";
import { issueCardForNewMember } from "@/features/cards";

export interface RegisterInput {
  fullName: string;
  phone: string;
  email?: string | null;
  address?: string | null;
  gender?: "L" | "P" | null;
  orgUnitId: number;
  membershipTypeId: number;
  photoFileId?: number | null;
  statementAgreed: boolean;
  privacyConsented: boolean;
  userId?: number | null;
  source: "mandiri" | "operator" | "kolektif";
  ip?: string | null;
}

/** Nomor registrasi transaksional: REG-{tahun}-{urutan} */
export function nextRegistrationNumber(year: number): string {
  const db = getDb();
  db.prepare(
    `INSERT INTO registration_counters (year, last_seq) VALUES (?, 1)
     ON CONFLICT(year) DO UPDATE SET last_seq = last_seq + 1`
  ).run(year);
  const seq = db.prepare("SELECT last_seq FROM registration_counters WHERE year = ?").get(year) as {
    last_seq: number;
  };
  return `REG-${year}-${String(seq.last_seq).padStart(6, "0")}`;
}

/** Format nomor anggota dari pengaturan (dapat diubah pengurus pusat). */
export function formatMemberNumber(year: number, seq: number): string {
  const fmt = getSetting("member_number_format", "IPHI-{year}-{seq:6}");
  const seqMatch = fmt.match(/\{seq:(\d+)\}/);
  const pad = seqMatch ? Number(seqMatch[1]) : 6;
  const seqStr = String(seq).padStart(pad, "0");
  return fmt.replace("{year}", String(year)).replace(/\{seq:\d+\}/, seqStr);
}

/** Nomor anggota nasional — ATOMIK di dalam transaksi pemanggil. */
export function nextMemberNumber(year: number): string {
  const db = getDb();
  db.prepare(
    `INSERT INTO member_number_counters (year, last_seq) VALUES (?, 1)
     ON CONFLICT(year) DO UPDATE SET last_seq = last_seq + 1`
  ).run(year);
  const seq = db.prepare("SELECT last_seq FROM member_number_counters WHERE year = ?").get(year) as {
    last_seq: number;
  };
  return formatMemberNumber(year, seq.last_seq);
}

/**
 * Pemeriksaan duplikasi (manual review — TIDAK menggabung otomatis):
 * 1. Nomor HP ternormalisasi identik dengan anggota/permohonan aktif.
 * 2. Nama sangat mirip (Levenshtein) di unit organisasi yang sama.
 */
export interface DuplicateMatch {
  kind: "telepon" | "nama_mirip";
  ref: string;
  refId: number;
  similarity?: number;
}

export function findPotentialDuplicates(
  fullName: string,
  phoneNormalized: string,
  orgUnitId: number
): DuplicateMatch[] {
  const db = getDb();
  const out: DuplicateMatch[] = [];
  const nameNorm = normalizeName(fullName);

  // 1. Telepon identik pada anggota
  const mByPhone = db
    .prepare(
      `SELECT id, full_name, member_number FROM members
        WHERE phone_normalized = ? AND deleted_at IS NULL LIMIT 5`
    )
    .all(phoneNormalized) as Array<{ id: number; full_name: string; member_number: string | null }>;
  for (const m of mByPhone) {
    out.push({ kind: "telepon", ref: `${m.full_name} (${m.member_number ?? "tanpa nomor"})`, refId: m.id });
  }

  // 2. Telepon identik pada permohonan aktif
  const aByPhone = db
    .prepare(
      `SELECT id, full_name, registration_number FROM membership_applications
        WHERE phone_normalized = ? AND status NOT IN ('rejected','card_issued') LIMIT 5`
    )
    .all(phoneNormalized) as Array<{ id: number; full_name: string; registration_number: string }>;
  for (const a of aByPhone) {
    out.push({ kind: "telepon", ref: `${a.full_name} (${a.registration_number})`, refId: a.id });
  }

  // 3. Nama mirip pada anggota di unit yang sama
  const candidates = db
    .prepare(
      `SELECT id, full_name, member_number FROM members
        WHERE org_unit_id = ? AND deleted_at IS NULL LIMIT 200`
    )
    .all(orgUnitId) as Array<{ id: number; full_name: string; member_number: string | null }>;
  const threshold = Number(getSetting("duplication_check_threshold", "0.85"));
  for (const c of candidates) {
    const sim = similarity(normalizeName(c.full_name), nameNorm);
    if (sim >= threshold && sim < 1) {
      out.push({
        kind: "nama_mirip",
        ref: `${c.full_name} (${c.member_number ?? "-"})`,
        refId: c.id,
        similarity: sim,
      });
    }
  }
  return out;
}

function similarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const dist = levenshtein(a, b);
  return 1 - dist / Math.max(a.length, b.length);
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) dp[j] = j;
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(
        dp[j] + 1,
        dp[j - 1] + 1,
        prev + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
      prev = tmp;
    }
  }
  return dp[n];
}

/** Buat permohonan baru (status submitted). Melempar Error dengan pesan ID. */
export function createApplication(input: RegisterInput): {
  id: number;
  registrationNumber: string;
  duplicateFlags: DuplicateMatch[];
} {
  if (!input.statementAgreed) throw new Error("Pernyataan keanggotaan wajib disetujui.");
  if (!input.privacyConsented) throw new Error("Persetujuan pemberitahuan privasi wajib diberikan.");

  const db = getDb();
  const year = new Date().getFullYear();
  const regNumber = nextRegistrationNumber(year);
  const duplicateFlags = findPotentialDuplicates(
    input.fullName,
    normalizePhoneFallback(input.phone),
    input.orgUnitId
  );

  const tx = db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO membership_applications
          (uuid, registration_number, user_id, full_name, phone_normalized, email, address_text, gender,
           org_unit_id, membership_type_id, photo_file_id, statement_agreed, privacy_consented,
           status, submitted_at, source, ip_created, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, 'submitted', ?, ?, ?, ?)`
      )
      .run(
        crypto.randomUUID(),
        regNumber,
        input.userId ?? null,
        input.fullName.trim(),
        normalizePhoneFallback(input.phone),
        input.email ?? null,
        input.address ?? null,
        input.gender ?? null,
        input.orgUnitId,
        input.membershipTypeId,
        input.photoFileId ?? null,
        now(),
        input.source,
        input.ip ?? null,
        now()
      );

    // Jejak persetujuan privasi
    const appId = Number(info.lastInsertRowid);
    const policyVersion = getSetting("privacy_policy_version", "v1.0");
    const insConsent = db.prepare(
      `INSERT INTO privacy_consents (user_id, application_id, consent_type, granted, policy_version, ip)
       VALUES (?, ?, ?, 1, ?, ?)`
    );
    insConsent.run(input.userId ?? null, appId, "ketentuan", policyVersion, input.ip ?? null);
    insConsent.run(input.userId ?? null, appId, "pemberitahuan_privasi", policyVersion, input.ip ?? null);
    return appId;
  });

  const appId = tx();
  return { id: appId, registrationNumber: regNumber, duplicateFlags };
}

function normalizePhoneFallback(raw: string): string {
  // Impor ringan untuk menghindari dependensi silang saat build —
  // sebenarnya memakai normalizePhone dari lib/security via re-export.
  return normalizePhoneShared(raw) ?? raw.replace(/\D/g, "");
}

import { normalizePhone as normalizePhoneShared } from "@/lib/security";

export interface ApplicationRow {
  id: number;
  uuid: string;
  registrationNumber: string;
  userId: number | null;
  fullName: string;
  phoneNormalized: string;
  email: string | null;
  addressText: string | null;
  gender: string | null;
  orgUnitId: number;
  orgUnitName: string;
  membershipTypeId: number;
  membershipTypeName: string;
  photoFileId: number | null;
  status: string;
  reviewNotes: string | null;
  submittedAt: string | null;
  approvedAt: string | null;
  source: string;
  createdAt: string;
}

const APP_SELECT = `
  SELECT a.*, o.name AS org_unit_name, t.name AS membership_type_name
  FROM membership_applications a
  JOIN organizations o ON o.id = a.org_unit_id
  JOIN membership_types t ON t.id = a.membership_type_id
`;

export function getApplicationById(id: number): ApplicationRow | null {
  const row = getDb().prepare(`${APP_SELECT} WHERE a.id = ?`).get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapApplication(row) : null;
}

export function getApplicationByRegNumber(regNumber: string): ApplicationRow | null {
  const row = getDb().prepare(`${APP_SELECT} WHERE a.registration_number = ?`).get(regNumber) as
    | Record<string, unknown>
    | undefined;
  return row ? mapApplication(row) : null;
}

export function mapApplication(r: Record<string, unknown>): ApplicationRow {
  return {
    id: Number(r.id),
    uuid: String(r.uuid),
    registrationNumber: String(r.registration_number),
    userId: r.user_id === null ? null : Number(r.user_id),
    fullName: String(r.full_name),
    phoneNormalized: String(r.phone_normalized),
    email: (r.email as string) ?? null,
    addressText: (r.address_text as string) ?? null,
    gender: (r.gender as string) ?? null,
    orgUnitId: Number(r.org_unit_id),
    orgUnitName: String(r.org_unit_name),
    membershipTypeId: Number(r.membership_type_id),
    membershipTypeName: String(r.membership_type_name),
    photoFileId: r.photo_file_id === null ? null : Number(r.photo_file_id),
    status: String(r.status),
    reviewNotes: (r.review_notes as string) ?? null,
    submittedAt: (r.submitted_at as string) ?? null,
    approvedAt: (r.approved_at as string) ?? null,
    source: String(r.source),
    createdAt: String(r.created_at),
  };
}

export type AppAction =
  | "mulai_periksa" // submitted → under_review
  | "minta_koreksi" // → need_correction (dengan catatan)
  | "tolak" // → rejected (dengan catatan)
  | "setujui"; // → member + nomor nasional + KTA (card_issued)

/**
 * Transisi status permohonan dengan otorisasi & audit di sisi pemanggil.
 * Approval menangani seluruh rantai: member → nomor nasional → KTA + QR.
 */
export function actOnApplication(
  appId: number,
  action: AppAction,
  actor: { userId: number; label: string },
  notes?: string
): { memberId?: number; memberNumber?: string; cardId?: number; qrToken?: string } {
  const db = getDb();
  const app = getApplicationById(appId);
  if (!app) throw new Error("Permohonan tidak ditemukan.");

  const year = new Date().getFullYear();

  const tx = db.transaction((): { memberId?: number; memberNumber?: string; cardId?: number; qrToken?: string } => {
    switch (action) {
      case "mulai_periksa": {
        if (app.status !== "submitted") throw new Error("Hanya permohonan 'Terkirim' yang bisa mulai diperiksa.");
        db.prepare("UPDATE membership_applications SET status='under_review', reviewed_by=?, reviewed_at=?, updated_at=? WHERE id=?")
          .run(actor.userId, now(), now(), appId);
        notifyApplicant(app.userId, "Permohonan Anda sedang diperiksa", `Permohonan ${app.registrationNumber} sedang dalam proses verifikasi operator.`, `/tracking/${app.registrationNumber}`);
        return {};
      }
      case "minta_koreksi": {
        if (!["submitted", "under_review"].includes(app.status))
          throw new Error("Permohonan tidak dalam status yang bisa diminta koreksi.");
        if (!notes || notes.trim().length < 5) throw new Error("Catatan koreksi wajib diisi (min. 5 karakter).");
        db.prepare("UPDATE membership_applications SET status='need_correction', review_notes=?, reviewed_by=?, reviewed_at=?, updated_at=? WHERE id=?")
          .run(notes.trim(), actor.userId, now(), now(), appId);
        notifyApplicant(app.userId, "Permohonan memerlukan koreksi", `Permohonan ${app.registrationNumber}: ${notes.trim()}`, `/tracking/${app.registrationNumber}`);
        return {};
      }
      case "tolak": {
        if (!["submitted", "under_review", "need_correction"].includes(app.status))
          throw new Error("Permohonan tidak dalam status yang bisa ditolak.");
        if (!notes || notes.trim().length < 5) throw new Error("Alasan penolakan wajib diisi (min. 5 karakter).");
        db.prepare("UPDATE membership_applications SET status='rejected', review_notes=?, reviewed_by=?, reviewed_at=?, updated_at=? WHERE id=?")
          .run(notes.trim(), actor.userId, now(), now(), appId);
        notifyApplicant(app.userId, "Permohonan tidak disetujui", `Permohonan ${app.registrationNumber} ditolak. ${notes.trim()}`, `/tracking/${app.registrationNumber}`);
        return {};
      }
      case "setujui": {
        if (!["submitted", "under_review", "need_correction"].includes(app.status))
          throw new Error("Permohonan tidak dalam status yang bisa disetujui.");
        if (!notes || notes.trim().length === 0) {
          // persetujuan boleh tanpa catatan; verifikator identitas diasumsikan
        }
        // 1. Nomor anggota nasional (transaksional)
        const memberNumber = nextMemberNumber(year);
        // 2. Buat anggota (foto identitas ikut dari permohonan)
        const photoIdRow = db.prepare("SELECT photo_file_id FROM membership_applications WHERE id = ?").get(appId) as { photo_file_id: number | null } | undefined;
        const memberInfo = db
          .prepare(
            `INSERT INTO members (uuid, member_number, user_id, membership_type_id, full_name, gender,
              phone_normalized, email, address_text, org_unit_id, photo_file_id, status, joined_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'aktif', ?)`
          )
          .run(
            crypto.randomUUID(),
            memberNumber,
            app.userId,
            app.membershipTypeId,
            app.fullName,
            app.gender,
            app.phoneNormalized,
            app.email,
            app.addressText,
            app.orgUnitId,
            photoIdRow?.photo_file_id ?? null,
            now()
          );
        const memberId = Number(memberInfo.lastInsertRowid);
        db.prepare(
          "INSERT INTO membership_history (member_id, event_type, to_value, note, actor_user_id) VALUES (?, 'created', ?, 'Dibuat dari persetujuan permohonan ' || ?, ?)"
        ).run(memberId, memberNumber, app.registrationNumber, actor.userId);
        // 3. KTA otomatis + token QR
        const card = issueCardForNewMember(memberId, actor.userId);
        // 4. Update permohonan
        db.prepare(
          "UPDATE membership_applications SET status='card_issued', approved_by=?, approved_at=?, member_id=?, updated_at=? WHERE id=?"
        ).run(actor.userId, now(), memberId, now(), appId);
        notifyApplicant(
          app.userId,
          "Selamat — permohonan Anda disetujui",
          `KTA digital dengan nomor anggota ${memberNumber} telah diterbitkan.`,
          "/portal/kta"
        );
        return { memberId, memberNumber, cardId: card.cardId, qrToken: card.rawToken };
      }
    }
  });

  return tx();
}

/** Notifikasi in-app bila pemohon punya akun. */
function notifyApplicant(userId: number | null, title: string, body: string, link: string) {
  if (!userId) return;
  getDb()
    .prepare("INSERT INTO notifications (user_id, title, body, category, link) VALUES (?, ?, ?, 'keanggotaan', ?)")
    .run(userId, title, body, link);
}

/**
 * Pemindahan unit organisasi anggota — nomor anggota TIDAK berubah.
 * Hanya relasi/afiliasi yang diperbarui + riwayat tercatat.
 */
export function transferMember(
  memberId: number,
  newOrgUnitId: number,
  actor: { userId: number; label: string },
  note?: string
): void {
  const db = getDb();
  const member = db.prepare("SELECT * FROM members WHERE id = ? AND deleted_at IS NULL").get(memberId) as
    | Record<string, unknown>
    | undefined;
  if (!member) throw new Error("Anggota tidak ditemukan.");
  const oldUnit = Number(member.org_unit_id);
  if (oldUnit === newOrgUnitId) throw new Error("Anggota sudah berada di unit tersebut.");

  const tx = db.transaction(() => {
    db.prepare("UPDATE members SET org_unit_id = ?, updated_at = ? WHERE id = ?").run(newOrgUnitId, now(), memberId);
    db.prepare(
      "INSERT INTO membership_history (member_id, event_type, from_value, to_value, note, actor_user_id) VALUES (?, 'pindah_unit', ?, ?, ?, ?)"
    ).run(memberId, String(oldUnit), String(newOrgUnitId), note ?? null, actor.userId);
  });
  tx();
}

export function listApplicationsFiltered(
  whereClause: string,
  params: unknown[],
  limit: number,
  offset: number
): { rows: ApplicationRow[]; total: number } {
  const db = getDb();
  const rows = db
    .prepare(`${APP_SELECT} WHERE ${whereClause} ORDER BY a.created_at DESC LIMIT ? OFFSET ?`)
    .all(...params, limit, offset) as Array<Record<string, unknown>>;
  const totalRow = db.prepare(`SELECT count(*) AS c FROM membership_applications a WHERE ${whereClause}`).get(...params) as { c: number };
  return { rows: rows.map(mapApplication), total: Number(totalRow.c) };
}
