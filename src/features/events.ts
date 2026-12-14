/**
 * MODUL KEGIATAN & QR CHECK-IN (Tahap 5 — Modul 9).
 *
 * - Kegiatan dikelola pengurus berwenang (event.manage), publik di agenda.
 * - Anggota mendaftar sendiri lewat portal (kuota dijaga, tanpa duplikasi).
 * - Check-in di lokasi: pindai QR KTA anggota (token kriptografis 256-bit,
 *   dicocokkan ke hash SHA-256 di qr_tokens) atau masukkan nomor anggota.
 *   Pendatang tanpa registrasi (walk-in) otomatis didaftarkan bila kuota masih
 *   tersedia. Satu anggota satu catatan kehadiran per kegiatan.
 */
import { getDb, now } from "@/lib/db";
import { sha256Hex } from "@/lib/security";

/* ---------- Tipe & util ---------- */

export interface EventRow {
  id: number;
  uuid: string;
  title: string;
  description: string | null;
  location: string | null;
  startAt: string;
  endAt: string | null;
  quota: number | null;
  organizationId: number;
  organizationName: string;
  status: "planned" | "open" | "closed" | "done" | "cancelled";
  isPublished: boolean;
  registrationCount: number;
  attendanceCount: number;
  createdAt: string;
}

export function normalizeDateTime(value: string): string | null {
  // Terima "YYYY-MM-DDTHH:MM" (datetime-local) atau "YYYY-MM-DD HH:MM[:SS]"
  const v = value.trim().replace("T", " ");
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(v)) return null;
  return v.length === 16 ? `${v}:00` : v;
}

function mapEvent(r: Record<string, unknown>): EventRow {
  return {
    id: Number(r.id),
    uuid: String(r.uuid),
    title: String(r.title),
    description: (r.description as string) ?? null,
    location: (r.location as string) ?? null,
    startAt: String(r.start_at),
    endAt: (r.end_at as string) ?? null,
    quota: r.quota === null || r.quota === undefined ? null : Number(r.quota),
    organizationId: Number(r.organization_id),
    organizationName: String(r.org_name ?? ""),
    status: String(r.status) as EventRow["status"],
    isPublished: Number(r.is_published) === 1,
    registrationCount: Number(r.reg_count ?? 0),
    attendanceCount: Number(r.att_count ?? 0),
    createdAt: String(r.created_at),
  };
}

/* ---------- CRUD kegiatan ---------- */

export interface EventInput {
  title: string;
  description: string | null;
  location: string | null;
  startAt: string;
  endAt: string | null;
  quota: number | null;
  organizationId: number;
}

export function createEvent(input: EventInput, opts?: { status?: string; isPublished?: boolean; createdBy?: number }): string {
  const db = getDb();
  if (input.title.trim().length < 5 || input.title.trim().length > 150) {
    throw new Error("Judul kegiatan harus 5-150 karakter.");
  }
  const start = normalizeDateTime(input.startAt);
  if (!start) throw new Error("Tanggal/jam mulai tidak valid.");
  const end = input.endAt ? normalizeDateTime(input.endAt) : null;
  if (input.endAt && !end) throw new Error("Tanggal/jam selesai tidak valid.");
  if (end && end < start) throw new Error("Waktu selesai tidak boleh sebelum waktu mulai.");
  const quota = input.quota === null ? null : Math.floor(Number(input.quota));
  if (quota !== null && (!Number.isFinite(quota) || quota <= 0)) throw new Error("Kuota harus bilangan positif.");
  const status = opts?.status && ["planned", "open", "closed"].includes(opts.status) ? opts.status : "planned";
  const uuid = crypto.randomUUID();
  db.prepare(
    `INSERT INTO events (uuid, title, description, location, start_at, end_at, quota, organization_id, status, is_published, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    uuid,
    input.title.trim(),
    input.description,
    input.location,
    start,
    end,
    quota,
    input.organizationId,
    status,
    opts?.isPublished ? 1 : 0,
    opts?.createdBy ?? null
  );
  return uuid;
}

export function getEventByUuid(uuid: string): EventRow | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT e.*, o.name AS org_name,
        (SELECT count(*) FROM event_registrations r WHERE r.event_id = e.id AND r.status != 'cancelled') AS reg_count,
        (SELECT count(*) FROM event_attendance a WHERE a.event_id = e.id) AS att_count
       FROM events e JOIN organizations o ON o.id = e.organization_id WHERE e.uuid = ?`
    )
    .get(uuid) as Record<string, unknown> | undefined;
  return row ? mapEvent(row) : null;
}

export function listEventsAdmin(limit = 50): EventRow[] {
  const rows = getDb()
    .prepare(
      `SELECT e.*, o.name AS org_name,
        (SELECT count(*) FROM event_registrations r WHERE r.event_id = e.id AND r.status != 'cancelled') AS reg_count,
        (select count(*) FROM event_attendance a WHERE a.event_id = e.id) AS att_count
       FROM events e JOIN organizations o ON o.id = e.organization_id
       ORDER BY e.start_at DESC LIMIT ?`
    )
    .all(Math.min(Math.max(limit, 1), 100)) as Array<Record<string, unknown>>;
  return rows.map(mapEvent);
}

export const EVENT_ACTIONS = ["ubah", "buka", "tutup", "selesai", "batal", "publikasikan", "unpublish"] as const;
export type EventAction = (typeof EVENT_ACTIONS)[number];

export function updateEvent(uuid: string, input: EventInput): void {
  const db = getDb();
  const ev = db.prepare("SELECT * FROM events WHERE uuid = ?").get(uuid) as Record<string, unknown> | undefined;
  if (!ev) throw new Error("Kegiatan tidak ditemukan.");
  if (input.title.trim().length < 5 || input.title.trim().length > 150) {
    throw new Error("Judul kegiatan harus 5-150 karakter.");
  }
  const start = normalizeDateTime(input.startAt);
  if (!start) throw new Error("Tanggal/jam mulai tidak valid.");
  const end = input.endAt ? normalizeDateTime(input.endAt) : null;
  if (input.endAt && !end) throw new Error("Tanggal/jam selesai tidak valid.");
  if (end && end < start) throw new Error("Waktu selesai tidak boleh sebelum waktu mulai.");
  const quota = input.quota === null ? null : Math.floor(Number(input.quota));
  if (quota !== null && (!Number.isFinite(quota) || quota <= 0)) throw new Error("Kuota harus bilangan positif.");
  db.prepare(
    `UPDATE events SET title = ?, description = ?, location = ?, start_at = ?, end_at = ?, quota = ?, organization_id = ?, updated_at = ?
     WHERE uuid = ?`
  ).run(input.title.trim(), input.description, input.location, start, end, quota, input.organizationId, now(), uuid);
}

export function setEventStatus(uuid: string, action: Exclude<EventAction, "ubah">): { status?: string; isPublished?: boolean } {
  const db = getDb();
  const ev = db.prepare("SELECT status, is_published FROM events WHERE uuid = ?").get(uuid) as
    | { status: string; is_published: number }
    | undefined;
  if (!ev) throw new Error("Kegiatan tidak ditemukan.");
  switch (action) {
    case "buka": {
      if (["done", "cancelled"].includes(ev.status)) throw new Error("Kegiatan sudah selesai/dibatalkan.");
      db.prepare(`UPDATE events SET status = 'open', updated_at = ? WHERE uuid = ?`).run(now(), uuid);
      return { status: "open" };
    }
    case "tutup": {
      if (ev.status !== "open" && ev.status !== "planned") throw new Error("Hanya kegiatan terbuka yang bisa ditutup.");
      db.prepare(`UPDATE events SET status = 'closed', updated_at = ? WHERE uuid = ?`).run(now(), uuid);
      return { status: "closed" };
    }
    case "selesai": {
      if (["done", "cancelled"].includes(ev.status)) throw new Error("Kegiatan sudah selesai/dibatalkan.");
      db.prepare(`UPDATE events SET status = 'done', updated_at = ? WHERE uuid = ?`).run(now(), uuid);
      return { status: "done" };
    }
    case "batal": {
      if (ev.status === "done") throw new Error("Kegiatan sudah selesai, gunakan status selesai.");
      db.prepare(`UPDATE events SET status = 'cancelled', updated_at = ? WHERE uuid = ?`).run(now(), uuid);
      return { status: "cancelled" };
    }
    case "publikasikan": {
      db.prepare(`UPDATE events SET is_published = 1, updated_at = ? WHERE uuid = ?`).run(now(), uuid);
      return { isPublished: true };
    }
    case "unpublish": {
      db.prepare(`UPDATE events SET is_published = 0, updated_at = ? WHERE uuid = ?`).run(now(), uuid);
      return { isPublished: false };
    }
  }
}

/* ---------- Registrasi anggota ---------- */

export function getEventRegistrationCount(eventId: number): number {
  return (getDb()
    .prepare(`SELECT count(*) c FROM event_registrations WHERE event_id = ? AND status != 'cancelled'`)
    .get(eventId) as { c: number }).c;
}

export function registerMemberToEvent(opts: {
  eventId: number;
  memberId: number;
  userId: number | null;
  name: string;
  phone: string | null;
}): { registrationId: number } {
  const db = getDb();
  const ev = db.prepare("SELECT * FROM events WHERE id = ?").get(opts.eventId) as Record<string, unknown> | undefined;
  if (!ev) throw new Error("Kegiatan tidak ditemukan.");
  if (ev.status !== "open") throw new Error("Pendaftaran untuk kegiatan ini tidak sedang dibuka.");
  if (Number(ev.is_published) !== 1) throw new Error("Kegiatan belum dipublikasikan.");

  const existing = db
    .prepare(`SELECT id, status FROM event_registrations WHERE event_id = ? AND member_id = ?`)
    .get(opts.eventId, opts.memberId) as { id: number; status: string } | undefined;
  if (existing && existing.status !== "cancelled") {
    throw new Error("Anda sudah terdaftar pada kegiatan ini.");
  }
  const current = getEventRegistrationCount(opts.eventId);
  if (ev.quota !== null && current >= Number(ev.quota)) {
    throw new Error("Kuota kegiatan sudah penuh.");
  }
  const tx = db.transaction(() => {
    if (existing) {
      db.prepare(`UPDATE event_registrations SET status = 'registered' WHERE id = ?`).run(existing.id);
      return existing.id;
    }
    const info = db
      .prepare(
        `INSERT INTO event_registrations (event_id, member_id, user_id, name, phone_normalized, status)
         VALUES (?, ?, ?, ?, ?, 'registered')`
      )
      .run(opts.eventId, opts.memberId, opts.userId, opts.name, opts.phone);
    return Number(info.lastInsertRowid);
  });
  return { registrationId: tx() };
}

export function cancelMemberRegistration(eventId: number, memberId: number): void {
  const db = getDb();
  const reg = db
    .prepare(`SELECT id, status FROM event_registrations WHERE event_id = ? AND member_id = ?`)
    .get(eventId, memberId) as { id: number; status: string } | undefined;
  if (!reg) throw new Error("Anda belum terdaftar pada kegiatan ini.");
  if (reg.status === "checked_in") throw new Error("Anda sudah check-in, pendaftaran tidak dapat dibatalkan.");
  db.prepare(`UPDATE event_registrations SET status = 'cancelled' WHERE id = ?`).run(reg.id);
}

/* ---------- Check-in (QR KTA / nomor anggota) ---------- */

export interface CheckInResult {
  memberName: string;
  memberNumber: string | null;
  registrationId: number | null;
  walkIn: boolean;
  attendanceId: number;
  checkedInAt: string;
}

export function checkInMember(opts: {
  eventUuid: string;
  qrToken?: string;
  memberNumber?: string;
  method: "qr" | "manual";
  actorUserId: number;
}): CheckInResult {
  const db = getDb();
  const ev = db
    .prepare(
      `SELECT e.*, o.name AS org_name FROM events e JOIN organizations o ON o.id = e.organization_id WHERE e.uuid = ?`
    )
    .get(opts.eventUuid) as Record<string, unknown> | undefined;
  if (!ev) throw new Error("Kegiatan tidak ditemukan.");
  if (!["planned", "open"].includes(String(ev.status))) {
    throw new Error("Check-in hanya untuk kegiatan yang sedang berjalan/terbuka.");
  }

  // 1) Identifikasi anggota: QR token KTA (hash) atau nomor anggota
  let member: Record<string, unknown> | undefined;
  let viaQr = false;
  if (opts.qrToken && opts.qrToken.trim()) {
    const tokenHash = sha256Hex(opts.qrToken.trim());
    const row = db
      .prepare(
        `SELECT m.* FROM qr_tokens q
          JOIN membership_cards c ON c.id = q.card_id
          JOIN members m ON m.id = c.member_id
         WHERE q.token_hash = ? AND q.status = 'active' AND c.status = 'active' AND m.deleted_at IS NULL`
      )
      .get(tokenHash) as Record<string, unknown> | undefined;
    if (!row) throw new Error("QR tidak dikenali atau kartu tidak aktif.");
    member = row;
    viaQr = true;
  } else if (opts.memberNumber && opts.memberNumber.trim()) {
    const row = db
      .prepare(`SELECT * FROM members WHERE member_number = ? AND deleted_at IS NULL`)
      .get(opts.memberNumber.trim().toUpperCase()) as Record<string, unknown> | undefined;
    if (!row) throw new Error("Nomor anggota tidak ditemukan.");
    member = row;
  } else {
    throw new Error("Sediakan QR KTA atau nomor anggota.");
  }

  // 2) Sudah pernah check-in?
  const already = db
    .prepare(`SELECT id, checked_in_at FROM event_attendance WHERE event_id = ? AND member_id = ?`)
    .get(Number(ev.id), Number(member.id)) as { id: number; checked_in_at: string } | undefined;
  if (already) {
    throw new Error(
      `${String(member.full_name)} sudah check-in pada ${already.checked_in_at.replace("T", " ").slice(0, 16)}.`
    );
  }

  // 3) Registrasi (ada / walk-in sesuai kuota)
  let registrationId: number | null = null;
  let walkIn = false;
  const reg = db
    .prepare(`SELECT id, status FROM event_registrations WHERE event_id = ? AND member_id = ?`)
    .get(Number(ev.id), Number(member.id)) as { id: number; status: string } | undefined;

  const quota = ev.quota === null ? null : Number(ev.quota);
  const attendanceCount = (db
    .prepare(`SELECT count(*) c FROM event_attendance WHERE event_id = ?`)
    .get(Number(ev.id)) as { c: number }).c;
  if (quota !== null && attendanceCount >= quota) throw new Error("Kuota kehadiran kegiatan sudah penuh.");

  const tx = db.transaction(() => {
    if (reg) {
      registrationId = reg.id;
      if (reg.status !== "checked_in") {
        db.prepare(`UPDATE event_registrations SET status = 'checked_in' WHERE id = ?`).run(reg.id);
      }
    } else {
      walkIn = true;
      const info = db
        .prepare(
          `INSERT INTO event_registrations (event_id, member_id, user_id, name, phone_normalized, status)
           VALUES (?, ?, ?, ?, ?, 'checked_in')`
        )
        .run(
          Number(ev.id),
          Number(member.id),
          (member.user_id as number) ?? null,
          String(member.full_name),
          (member.phone_normalized as string) ?? null
        );
      registrationId = Number(info.lastInsertRowid);
    }
    const info = db
      .prepare(`INSERT INTO event_attendance (event_id, member_id, registration_id, checked_in_at, method) VALUES (?, ?, ?, ?, ?)`)
      .run(
        Number(ev.id),
        Number(member.id),
        registrationId,
        now(),
        viaQr ? "qr" : opts.method
      );
    return { attendanceId: Number(info.lastInsertRowid) };
  });

  const result = tx();
  return {
    memberName: String(member.full_name),
    memberNumber: (member.member_number as string) ?? null,
    registrationId,
    walkIn,
    attendanceId: result.attendanceId,
    checkedInAt: now(),
  };
}

/* ---------- Daftar peserta & kehadiran ---------- */

export interface RegistrationRow {
  id: number;
  name: string;
  memberNumber: string | null;
  phone: string | null;
  status: string;
  createdAt: string;
  organizationName: string | null;
}

export interface AttendanceRow {
  id: number;
  memberName: string;
  memberNumber: string | null;
  method: string;
  checkedInAt: string;
}

export function listRegistrations(eventId: number): RegistrationRow[] {
  const rows = getDb()
    .prepare(
      `SELECT r.*, m.member_number, o.name AS org_name
       FROM event_registrations r
        LEFT JOIN members m ON m.id = r.member_id
        LEFT JOIN organizations o ON o.id = m.org_unit_id
       WHERE r.event_id = ?
       ORDER BY r.id ASC LIMIT 300`
    )
    .all(eventId) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    memberNumber: (r.member_number as string) ?? null,
    phone: (r.phone_normalized as string) ?? null,
    status: String(r.status),
    createdAt: String(r.created_at),
    organizationName: (r.org_name as string) ?? null,
  }));
}

export function listAttendance(eventId: number): AttendanceRow[] {
  const rows = getDb()
    .prepare(
      `SELECT a.*, m.full_name AS member_name, m.member_number
       FROM event_attendance a JOIN members m ON m.id = a.member_id
       WHERE a.event_id = ?
       ORDER BY a.id DESC LIMIT 300`
    )
    .all(eventId) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    memberName: String(r.member_name),
    memberNumber: (r.member_number as string) ?? null,
    method: String(r.method),
    checkedInAt: String(r.checked_in_at),
  }));
}

/* ---------- Portal anggota ---------- */

export interface PortalEventView {
  uuid: string;
  title: string;
  description: string | null;
  location: string | null;
  startAt: string;
  endAt: string | null;
  quota: number | null;
  status: string;
  registrationCount: number;
  myStatus: "none" | "registered" | "confirmed" | "checked_in" | "cancelled";
}

export function listPortalEvents(memberId: number | null): PortalEventView[] {
  const rows = getDb()
    .prepare(
      `SELECT e.uuid, e.title, e.description, e.location, e.start_at, e.end_at, e.quota, e.status,
        (SELECT count(*) FROM event_registrations r WHERE r.event_id = e.id AND r.status != 'cancelled') AS reg_count
       ${memberId ? `, (SELECT status FROM event_registrations r2 WHERE r2.event_id = e.id AND r2.member_id = ${Number(memberId)} ORDER BY r2.id DESC LIMIT 1) AS my_status` : ", NULL AS my_status"}
       FROM events e
       WHERE e.is_published = 1 AND e.status IN ('planned','open','done')
       ORDER BY e.start_at DESC LIMIT 30`
    )
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => {
    const my = (r.my_status as string) ?? null;
    return {
      uuid: String(r.uuid),
      title: String(r.title),
      description: (r.description as string) ?? null,
      location: (r.location as string) ?? null,
      startAt: String(r.start_at),
      endAt: (r.end_at as string) ?? null,
      quota: r.quota === null ? null : Number(r.quota),
      status: String(r.status),
      registrationCount: Number(r.reg_count),
      myStatus: (my ?? "none") as PortalEventView["myStatus"],
    };
  });
}

/** QR token KTA aktif milik anggota (untuk ditampilkan saat check-in). */
export function getActiveQrTokenHint(memberId: number): string | null {
  const row = getDb()
    .prepare(
      `SELECT q.token_hint FROM qr_tokens q
        JOIN membership_cards c ON c.id = q.card_id
       WHERE c.member_id = ? AND q.status = 'active' AND c.status = 'active'
       ORDER BY q.id DESC LIMIT 1`
    )
    .get(memberId) as { token_hint: string } | undefined;
  return row?.token_hint ?? null;
}
