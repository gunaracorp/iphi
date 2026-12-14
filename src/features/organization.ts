/**
 * MODUL ORGANISASI — pohon hierarki unit organisasi (Bagian C).
 * Nomenklatur & kewenangan mengikuti AD/ART; dapat dikelola admin pusat.
 */
import { getDb, now } from "@/lib/db";
import { ORG_LEVEL_LABELS } from "@/lib/utils";

export interface OrgNode {
  id: number;
  uuid: string;
  code: string;
  name: string;
  level: string;
  levelLabel: string;
  parentId: number | null;
  isActive: boolean;
  childCount: number;
  memberCount: number;
}

function rowToNode(r: Record<string, unknown>): OrgNode {
  return {
    id: Number(r.id),
    uuid: String(r.uuid),
    code: String(r.code),
    name: String(r.name),
    level: String(r.level),
    levelLabel: ORG_LEVEL_LABELS[String(r.level)] ?? String(r.level),
    parentId: r.parent_id === null || r.parent_id === undefined ? null : Number(r.parent_id),
    isActive: Number(r.is_active) === 1,
    childCount: Number(r.child_count ?? 0),
    memberCount: Number(r.member_count ?? 0),
  };
}

/** Ambil pohon organisasi lengkap (untuk halaman struktur & pilih wilayah). */
export function getOrgTree(): OrgNode[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT o.*,
        (SELECT count(*) FROM organizations c WHERE c.parent_id = o.id AND c.deleted_at IS NULL) AS child_count,
        (SELECT count(*) FROM members m WHERE m.org_unit_id = o.id AND m.deleted_at IS NULL) AS member_count
       FROM organizations o WHERE o.deleted_at IS NULL
       ORDER BY CASE o.level
         WHEN 'pusat' THEN 1 WHEN 'wilayah' THEN 2 WHEN 'daerah' THEN 3
         WHEN 'cabang' THEN 4 WHEN 'ranting' THEN 5 ELSE 6 END,
         o.code`
    )
    .all() as Array<Record<string, unknown>>;
  return rows.map(rowToNode);
}

/** Daftar unit aktif yang dapat dipilih untuk pendaftaran (ranting & cabang). */
export function getRegisterableUnits(): OrgNode[] {
  return getOrgTree().filter(
    (n) => n.isActive && (n.level === "ranting" || n.level === "cabang")
  );
}

/** Rantai unit dari akar sampai unit (untuk tampilan hierarki). */
export function getOrgChain(orgId: number): OrgNode[] {
  const db = getDb();
  const rows = db
    .prepare(
      `WITH RECURSIVE up(id) AS (
         SELECT id FROM organizations WHERE id = ? AND deleted_at IS NULL
         UNION ALL
         SELECT o.parent_id FROM organizations o JOIN up u ON o.id = u.id
          WHERE o.parent_id IS NOT NULL
       ) SELECT o.* FROM organizations o JOIN up u ON o.id = u.id
         ORDER BY CASE o.level WHEN 'pusat' THEN 1 WHEN 'wilayah' THEN 2
           WHEN 'daerah' THEN 3 WHEN 'cabang' THEN 4 ELSE 5 END`
    )
    .all(orgId) as Array<Record<string, unknown>>;
  return rows.map(rowToNode);
}

export function getOrgById(orgId: number): OrgNode | null {
  const db = getDb();
  const r = db
    .prepare(
      `SELECT o.*, 0 AS child_count, 0 AS member_count FROM organizations o
        WHERE o.id = ? AND o.deleted_at IS NULL`
    )
    .get(orgId) as Record<string, unknown> | undefined;
  return r ? rowToNode(r) : null;
}

/** Pengurus aktif sebuah unit. */
export function getOfficers(orgId: number) {
  return getDb()
    .prepare(
      `SELECT * FROM organization_officers WHERE organization_id = ? AND is_active = 1
       ORDER BY position_order, id`
    )
    .all(orgId) as Array<Record<string, unknown>>;
}

/** Statistik agregat per wilayah untuk dashboard/peta (data nyata). */
export function getMemberCountByLevel(level: string) {
  const db = getDb();
  return db
    .prepare(
      `SELECT o.id, o.code, o.name, o.parent_id, COUNT(m.id) AS member_count
        FROM organizations o
        LEFT JOIN members m ON m.org_unit_id = o.id AND m.deleted_at IS NULL AND m.status = 'aktif'
        WHERE o.level = ? AND o.deleted_at IS NULL AND o.is_active = 1
        GROUP BY o.id ORDER BY member_count DESC, o.name`
    )
    .all(level) as Array<{ id: number; code: string; name: string; parent_id: number | null; member_count: number }>;
}

export function touchOrg(orgId: number): void {
  getDb().prepare("UPDATE organizations SET updated_at = ? WHERE id = ?").run(now(), orgId);
}

/* ============================================================
   TAHAP 4 — MANAJEMEN PENGURUS / SK / MASA BAKTI
   Riwayat kepengurusan disimpan sebagai baris is_active = 0
   (tidak pernah dihapus). SK dokumen privat via tabel files.
   ============================================================ */

export interface OfficerRow {
  id: number;
  organizationId: number;
  orgName: string;
  memberId: number | null;
  memberNumber: string | null;
  name: string;
  position: string;
  positionOrder: number;
  phone: string | null;
  skNumber: string | null;
  skDate: string | null;
  skFileId: number | null;
  isActive: boolean;
  startDate: string | null;
  endDate: string | null;
  note: string | null;
}

const OFFICER_SELECT = `
  SELECT f.*, o.name AS org_name, m.member_number
  FROM organization_officers f
  JOIN organizations o ON o.id = f.organization_id
  LEFT JOIN members m ON m.id = f.member_id
`;

function mapOfficer(r: Record<string, unknown>): OfficerRow {
  return {
    id: Number(r.id),
    organizationId: Number(r.organization_id),
    orgName: String(r.org_name),
    memberId: r.member_id === null || r.member_id === undefined ? null : Number(r.member_id),
    memberNumber: (r.member_number as string) ?? null,
    name: String(r.name),
    position: String(r.position),
    positionOrder: Number(r.position_order),
    phone: (r.phone as string) ?? null,
    skNumber: (r.sk_number as string) ?? null,
    skDate: (r.sk_date as string) ?? null,
    skFileId: r.sk_file_id === null || r.sk_file_id === undefined ? null : Number(r.sk_file_id),
    isActive: Number(r.is_active) === 1,
    startDate: (r.start_date as string) ?? null,
    endDate: (r.end_date as string) ?? null,
    note: (r.note as string) ?? null,
  };
}

/** Pengurus aktif & riwayat sebuah unit (is_active = 1 aktif, 0 riwayat). */
export function listOfficers(orgId: number, activeOnly: boolean): OfficerRow[] {
  const rows = getDb()
    .prepare(`${OFFICER_SELECT} WHERE f.organization_id = ? ${activeOnly ? "AND f.is_active = 1" : ""}
      ORDER BY f.is_active DESC, f.position_order, f.id DESC`)
    .all(orgId) as Array<Record<string, unknown>>;
  return rows.map(mapOfficer);
}

/** Satu pengurus berdasarkan ID. */
export function getOfficerById(id: number): OfficerRow | null {
  const r = getDb().prepare(`${OFFICER_SELECT} WHERE f.id = ?`).get(id) as
    | Record<string, unknown>
    | undefined;
  return r ? mapOfficer(r) : null;
}

export interface OfficerInput {
  organizationId: number;
  memberId?: number | null;
  name: string;
  position: string;
  positionOrder?: number;
  phone?: string | null;
  skNumber?: string | null;
  skDate?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  note?: string | null;
}

function validateOfficerInput(input: OfficerInput, db: ReturnType<typeof getDb>): void {
  if (!input.name.trim()) throw new Error("Nama pengurus wajib diisi.");
  if (!input.position.trim()) throw new Error("Jabatan wajib diisi.");
  const org = db.prepare("SELECT id FROM organizations WHERE id = ? AND deleted_at IS NULL").get(input.organizationId);
  if (!org) throw new Error("Unit organisasi tidak ditemukan.");
  if (input.memberId) {
    const m = db
      .prepare("SELECT id, org_unit_id FROM members WHERE id = ? AND deleted_at IS NULL")
      .get(input.memberId) as { org_unit_id: number } | undefined;
    if (!m) throw new Error("Anggota yang ditautkan tidak ditemukan.");
    if (Number(m.org_unit_id) !== Number(input.organizationId)) {
      throw new Error("Anggota yang ditautkan harus terdaftar di unit organisasi yang sama.");
    }
  }
  for (const [field, v] of [["Tanggal SK", input.skDate], ["Mulai masa bakti", input.startDate], ["Akhir masa bakti", input.endDate]] as const) {
    if (v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new Error(`${field} harus format tanggal YYYY-MM-DD.`);
  }
}

/** Tambah pengurus baru (aktif). */
export function createOfficer(input: OfficerInput): number {
  const db = getDb();
  validateOfficerInput(input, db);
  const info = db
    .prepare(
      `INSERT INTO organization_officers
        (organization_id, member_id, name, position, position_order, phone, sk_number, sk_date,
         is_active, start_date, end_date, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`
    )
    .run(
      input.organizationId,
      input.memberId ?? null,
      input.name.trim(),
      input.position.trim(),
      input.positionOrder ?? 100,
      input.phone?.trim() || null,
      input.skNumber?.trim() || null,
      input.skDate ?? null,
      input.startDate ?? null,
      input.endDate ?? null,
      input.note?.trim() || null
    );
  return Number(info.lastInsertRowid);
}

/** Ubah data pengurus (tanpa mengubah status aktif). */
export function updateOfficer(id: number, input: OfficerInput): void {
  const db = getDb();
  const existing = getOfficerById(id);
  if (!existing) throw new Error("Data pengurus tidak ditemukan.");
  validateOfficerInput({ ...input, organizationId: input.organizationId || existing.organizationId }, db);
  db.prepare(
    `UPDATE organization_officers SET member_id=?, name=?, position=?, position_order=?, phone=?,
      sk_number=?, sk_date=?, start_date=?, end_date=?, note=?, updated_at=? WHERE id=?`
  ).run(
    input.memberId ?? null,
    input.name.trim(),
    input.position.trim(),
    input.positionOrder ?? existing.positionOrder,
    input.phone?.trim() || null,
    input.skNumber?.trim() || null,
    input.skDate ?? null,
    input.startDate ?? null,
    input.endDate ?? null,
    input.note?.trim() || null,
    now(),
    id
  );
}

/**
 * Status pengurus: nonaktifkan (masa bakti berakhir/diganti — riwayat
 * tetap tersimpan) atau aktifkan kembali.
 */
export function setOfficerActive(id: number, active: boolean, endDate?: string | null): void {
  const db = getDb();
  const existing = getOfficerById(id);
  if (!existing) throw new Error("Data pengurus tidak ditemukan.");
  if (!active) {
    if (!existing.isActive) throw new Error("Pengurus sudah tidak aktif.");
    const end = endDate && /^\d{4}-\d{2}-\d{2}$/.test(endDate) ? endDate : now().slice(0, 10);
    db.prepare("UPDATE organization_officers SET is_active=0, end_date=?, updated_at=? WHERE id=?").run(end, now(), id);
  } else {
    if (existing.isActive) throw new Error("Pengurus sudah aktif.");
    db.prepare("UPDATE organization_officers SET is_active=1, end_date=NULL, updated_at=? WHERE id=?").run(now(), id);
  }
}

/** Lampirkan dokumen SK pada pengurus. */
export function attachOfficerSkDocument(officerId: number, fileId: number): void {
  getDb()
    .prepare("UPDATE organization_officers SET sk_file_id=?, updated_at=? WHERE id=?")
    .run(fileId, now(), officerId);
}

/** Hapus pengurus hanya bila belum pernah aktif (salah input). */
export function deleteOfficer(id: number): void {
  const db = getDb();
  const existing = getOfficerById(id);
  if (!existing) throw new Error("Data pengurus tidak ditemukan.");
  if (existing.isActive) {
    throw new Error("Pengurus aktif tidak dapat dihapus. Gunakan 'Nonaktifkan' agar riwayat tercatat.");
  }
  db.prepare("DELETE FROM organization_officers WHERE id = ?").run(id);
}

/* ---------- Manajemen unit organisasi (Modul 7) ---------- */

const CHILD_LEVEL: Record<string, string> = {
  pusat: "wilayah",
  wilayah: "daerah",
  daerah: "cabang",
  cabang: "ranting",
};

export interface OrgUnitInput {
  parentId: number | null;
  code: string;
  name: string;
  level?: string;
  address?: string | null;
  workArea?: string | null;
  phone?: string | null;
  email?: string | null;
  skNumber?: string | null;
  skDate?: string | null;
  tenureStart?: string | null;
  tenureEnd?: string | null;
}

const LEVELS = ["pusat", "wilayah", "daerah", "cabang", "ranting", "perwakilan_luar_negeri"];

/** Buat unit baru di bawah unit induk (pengajuan pembentukan unit). */
export function createOrgUnit(input: OrgUnitInput): number {
  const db = getDb();
  if (!input.code.trim()) throw new Error("Kode unit wajib diisi.");
  if (!input.name.trim()) throw new Error("Nama unit wajib diisi.");
  const dupe = db.prepare("SELECT id FROM organizations WHERE code = ?").get(input.code.trim());
  if (dupe) throw new Error("Kode unit sudah dipakai unit lain.");

  let level = input.level;
  if (input.parentId) {
    const parent = db
      .prepare("SELECT id, level FROM organizations WHERE id = ? AND deleted_at IS NULL")
      .get(input.parentId) as { level: string } | undefined;
    if (!parent) throw new Error("Unit induk tidak ditemukan.");
    const expected = CHILD_LEVEL[parent.level];
    if (expected && level && level !== expected) {
      throw new Error(`Unit di bawah tingkat ${parent.level} harus bertingkat ${expected}.`);
    }
    level = level ?? expected ?? "ranting";
  } else {
    level = level ?? "pusat";
  }
  if (!LEVELS.includes(level)) throw new Error("Tingkat organisasi tidak valid.");
  for (const [field, v] of [
    ["Tanggal SK", input.skDate],
    ["Mulai masa bakti", input.tenureStart],
    ["Akhir masa bakti", input.tenureEnd],
  ] as const) {
    if (v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new Error(`${field} harus format tanggal YYYY-MM-DD.`);
  }

  const info = db
    .prepare(
      `INSERT INTO organizations (uuid, code, name, level, parent_id, address, work_area, phone, email,
        sk_number, sk_date, tenure_start, tenure_end)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      crypto.randomUUID(),
      input.code.trim(),
      input.name.trim(),
      level,
      input.parentId,
      input.address?.trim() || null,
      input.workArea?.trim() || null,
      input.phone?.trim() || null,
      input.email?.trim() || null,
      input.skNumber?.trim() || null,
      input.skDate ?? null,
      input.tenureStart ?? null,
      input.tenureEnd ?? null
    );
  return Number(info.lastInsertRowid);
}

/** Ubah data unit (identitas, kontak, SK, masa bakti). */
export function updateOrgUnit(id: number, input: OrgUnitInput): void {
  const db = getDb();
  const existing = getOrgById(id);
  if (!existing) throw new Error("Unit organisasi tidak ditemukan.");
  if (!input.name.trim()) throw new Error("Nama unit wajib diisi.");
  for (const [field, v] of [
    ["Tanggal SK", input.skDate],
    ["Mulai masa bakti", input.tenureStart],
    ["Akhir masa bakti", input.tenureEnd],
  ] as const) {
    if (v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new Error(`${field} harus format tanggal YYYY-MM-DD.`);
  }
  db.prepare(
    `UPDATE organizations SET name=?, address=?, work_area=?, phone=?, email=?, sk_number=?, sk_date=?,
      tenure_start=?, tenure_end=?, updated_at=? WHERE id=?`
  ).run(
    input.name.trim(),
    input.address?.trim() || null,
    input.workArea?.trim() || null,
    input.phone?.trim() || null,
    input.email?.trim() || null,
    input.skNumber?.trim() || null,
    input.skDate ?? null,
    input.tenureStart ?? null,
    input.tenureEnd ?? null,
    now(),
    id
  );
}

/**
 * Aktivasi / penonaktifan unit. Penonaktifan diblok bila masih ada unit
 * anak aktif atau anggota aktif — kewenangan organisasi harus jelas.
 */
export function setOrgUnitActive(id: number, active: boolean): void {
  const db = getDb();
  const existing = getOrgById(id);
  if (!existing) throw new Error("Unit organisasi tidak ditemukan.");
  if (!active) {
    if (existing.level === "pusat") throw new Error("Unit pusat tidak dapat dinonaktifkan.");
    const child = db
      .prepare("SELECT id FROM organizations WHERE parent_id = ? AND is_active = 1 AND deleted_at IS NULL LIMIT 1")
      .get(id);
    if (child) throw new Error("Masih ada unit anak aktif. Nonaktifkan unit anak terlebih dahulu.");
    const member = db
      .prepare("SELECT id FROM members WHERE org_unit_id = ? AND status = 'aktif' AND deleted_at IS NULL LIMIT 1")
      .get(id);
    if (member) throw new Error("Masih ada anggota aktif di unit ini. Pindahkan anggota terlebih dahulu.");
    db.prepare("UPDATE organizations SET is_active=0, updated_at=? WHERE id=?").run(now(), id);
  } else {
    db.prepare("UPDATE organizations SET is_active=1, updated_at=? WHERE id=?").run(now(), id);
  }
}

/* ---------- Tampilan publik pengurus & struktur (Modul 1 #5-6) ---------- */

export interface PublicOfficer {
  position: string;
  name: string;
  skNumber: string | null;
  startDate: string | null;
  endDate: string | null;
}

export interface PublicOrgUnit {
  id: number;
  code: string;
  name: string;
  level: string;
  levelLabel: string;
  skNumber: string | null;
  skDate: string | null;
  tenureStart: string | null;
  tenureEnd: string | null;
  officers: PublicOfficer[];
  children: PublicOrgUnit[];
}

/** Struktur organisasi + pengurus aktif untuk halaman publik. */
export function getPublicOrgStructure(): PublicOrgUnit[] {
  const db = getDb();
  const orgs = db
    .prepare(
      `SELECT * FROM organizations WHERE is_active = 1 AND deleted_at IS NULL
       ORDER BY CASE level WHEN 'pusat' THEN 1 WHEN 'wilayah' THEN 2 WHEN 'daerah' THEN 3
         WHEN 'cabang' THEN 4 WHEN 'ranting' THEN 5 ELSE 6 END, code`
    )
    .all() as Array<Record<string, unknown>>;
  const officers = db
    .prepare(
      `SELECT organization_id, position, name, sk_number, start_date, end_date
       FROM organization_officers WHERE is_active = 1 ORDER BY position_order, id`
    )
    .all() as Array<Record<string, unknown>>;

  const byOrg = new Map<number, PublicOfficer[]>();
  for (const o of officers) {
    const orgId = Number(o.organization_id);
    if (!byOrg.has(orgId)) byOrg.set(orgId, []);
    byOrg.get(orgId)!.push({
      position: String(o.position),
      name: String(o.name),
      skNumber: (o.sk_number as string) ?? null,
      startDate: (o.start_date as string) ?? null,
      endDate: (o.end_date as string) ?? null,
    });
  }

  const nodes = new Map<number, PublicOrgUnit>();
  for (const r of orgs) {
    nodes.set(Number(r.id), {
      id: Number(r.id),
      code: String(r.code),
      name: String(r.name),
      level: String(r.level),
      levelLabel: ORG_LEVEL_LABELS[String(r.level)] ?? String(r.level),
      skNumber: (r.sk_number as string) ?? null,
      skDate: (r.sk_date as string) ?? null,
      tenureStart: (r.tenure_start as string) ?? null,
      tenureEnd: (r.tenure_end as string) ?? null,
      officers: byOrg.get(Number(r.id)) ?? [],
      children: [],
    });
  }
  const roots: PublicOrgUnit[] = [];
  for (const r of orgs) {
    const node = nodes.get(Number(r.id))!;
    if (r.parent_id && nodes.has(Number(r.parent_id))) nodes.get(Number(r.parent_id))!.children.push(node);
    else roots.push(node);
  }
  return roots;
}
