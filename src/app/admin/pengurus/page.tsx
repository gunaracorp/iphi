/**
 * TAHAP 4 — MANAJEMEN PENGURUS / SK / MASA BAKTI / UNIT ORGANISASI.
 * Kewenangan diperiksa di server: org.view untuk melihat, org.manage +
 * scope organisasi untuk mengubah (Modul 7).
 */
import { redirect } from "next/navigation";
import Link from "next/link";
import { getAuthContext, hasPermission, type AuthContext } from "@/lib/rbac";
import { getDb } from "@/lib/db";
import { Card, CardContent, Alert } from "@/components/ui/basic";
import { OrgUnitManager, type UnitItem } from "@/components/admin/org-unit-manager";
import { OfficerManager, type OfficerItem, type MemberOption } from "@/components/admin/officer-manager";
import { UnitSelector } from "@/components/admin/unit-selector";
import { ORG_LEVEL_LABELS } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pengurus & SK" };

interface OrgRow {
  id: number;
  code: string;
  name: string;
  level: string;
  parent_id: number | null;
  is_active: number;
  address: string | null;
  work_area: string | null;
  phone: string | null;
  email: string | null;
  sk_number: string | null;
  sk_date: string | null;
  tenure_start: string | null;
  tenure_end: string | null;
}

function scopedOrgs(ctx: AuthContext): OrgRow[] {
  const db = getDb();
  if (ctx.scope === "all") {
    return db
      .prepare(
        `SELECT o.*,
          (SELECT count(*) FROM members m WHERE m.org_unit_id = o.id AND m.deleted_at IS NULL) AS member_count
         FROM organizations o WHERE o.deleted_at IS NULL
         ORDER BY CASE o.level WHEN 'pusat' THEN 1 WHEN 'wilayah' THEN 2 WHEN 'daerah' THEN 3
           WHEN 'cabang' THEN 4 WHEN 'ranting' THEN 5 ELSE 6 END, o.code`
      )
      .all() as unknown as OrgRow[];
  }
  if (ctx.scope.length === 0) return [];
  const placeholders = ctx.scope.map(() => "?").join(",");
  return db
    .prepare(
      `SELECT o.*,
        (SELECT count(*) FROM members m WHERE m.org_unit_id = o.id AND m.deleted_at IS NULL) AS member_count
       FROM organizations o WHERE o.deleted_at IS NULL AND o.id IN (${placeholders})
       ORDER BY CASE o.level WHEN 'pusat' THEN 1 WHEN 'wilayah' THEN 2 WHEN 'daerah' THEN 3
         WHEN 'cabang' THEN 4 WHEN 'ranting' THEN 5 ELSE 6 END, o.code`
    )
    .all(...ctx.scope) as unknown as OrgRow[];
}

function toUnitItem(r: OrgRow): UnitItem {
  return {
    id: r.id,
    code: r.code,
    name: r.name,
    level: r.level,
    levelLabel: ORG_LEVEL_LABELS[r.level] ?? r.level,
    parentId: r.parent_id,
    isActive: r.is_active === 1,
    address: r.address,
    workArea: r.work_area,
    phone: r.phone,
    email: r.email,
    skNumber: r.sk_number,
    skDate: r.sk_date,
    tenureStart: r.tenure_start,
    tenureEnd: r.tenure_end,
    memberCount: Number((r as unknown as { member_count?: number }).member_count ?? 0),
  };
}

export default async function AdminPengurusPage({
  searchParams,
}: {
  searchParams: Promise<{ unit?: string }>;
}) {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  if (!hasPermission(ctx, "org.view")) {
    return (
      <Card><CardContent className="pt-6">
        <p className="text-sm text-warmgray">Anda tidak memiliki izin melihat modul pengurus organisasi.</p>
      </CardContent></Card>
    );
  }

  const canManage = hasPermission(ctx, "org.manage");
  const orgRows = scopedOrgs(ctx);
  const units = orgRows.map(toUnitItem);
  const unitLabels = orgRows.map((r) => ({
    id: r.id,
    label: `${(ORG_LEVEL_LABELS[r.level] ?? r.level).padEnd(8, "\u00a0")} — ${r.name} (${r.code})${r.is_active ? "" : " [nonaktif]"}`,
  }));

  const params = await searchParams;
  const requested = Number(params.unit);
  const selected = units.find((u) => u.id === requested) ?? units[0] ?? null;

  let officers: OfficerItem[] = [];
  let memberOptions: MemberOption[] = [];
  if (selected) {
    const db = getDb();
    const officerRows = db
      .prepare(
        `SELECT f.*, m.member_number FROM organization_officers f
         LEFT JOIN members m ON m.id = f.member_id
         WHERE f.organization_id = ?
         ORDER BY f.is_active DESC, f.position_order, f.id DESC`
      )
      .all(selected.id) as Array<Record<string, unknown>>;
    officers = officerRows.map((r) => ({
      id: Number(r.id),
      name: String(r.name),
      position: String(r.position),
      positionOrder: Number(r.position_order),
      phone: (r.phone as string) ?? null,
      skNumber: (r.sk_number as string) ?? null,
      skDate: (r.sk_date as string) ?? null,
      skFileId: r.sk_file_id ? Number(r.sk_file_id) : null,
      memberId: r.member_id ? Number(r.member_id) : null,
      memberNumber: (r.member_number as string) ?? null,
      isActive: Number(r.is_active) === 1,
      startDate: (r.start_date as string) ?? null,
      endDate: (r.end_date as string) ?? null,
      note: (r.note as string) ?? null,
    }));

    memberOptions = (
      db
        .prepare(
          `SELECT id, member_number, full_name FROM members
           WHERE org_unit_id = ? AND deleted_at IS NULL AND status = 'aktif'
           ORDER BY full_name LIMIT 500`
        )
        .all(selected.id) as Array<{ id: number; member_number: string | null; full_name: string }>
    ).map((m) => ({ id: m.id, memberNumber: m.member_number, fullName: m.full_name }));
  }

  const activeCount = officers.filter((o) => o.isActive).length;
  const historyCount = officers.length - activeCount;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif text-2xl font-bold text-primary">Pengurus &amp; SK Kepengurusan</h1>
        <Link href="/admin/organisasi" className="text-xs font-semibold text-primary underline underline-offset-2">
          Lihat struktur pohon →
        </Link>
      </div>

      <Alert tone="info" title="Modul Tahap 4 — aktif">
        Kelola susunan pengurus setiap unit: jabatan, SK pengangkatan (nomor, tanggal, dan dokumen),
        masa bakti, serta riwayat pergantian pengurus. Pengurus nonaktif tidak dihapus — menjadi
        riwayat kepengurusan yang dapat diaudit. Dokumen SK disimpan privat dan hanya dapat diunduh
        oleh pengurus berwenang dalam scope Anda.
      </Alert>

      {units.length === 0 ? (
        <Card><CardContent className="pt-6">
          <p className="text-sm text-warmgray">
            Tidak ada unit organisasi dalam kewenangan Anda. Hubungi pengurus pusat bila ini keliru.
          </p>
        </CardContent></Card>
      ) : (
        <>
          <Card>
            <CardContent className="pt-5 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-sm font-bold text-charcoal">Unit yang dikelola:</p>
                <UnitSelector units={unitLabels} selectedId={selected!.id} />
              </div>
              <OrgUnitManager units={units} selectedId={selected!.id} canManage={canManage} />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-serif text-lg font-bold text-primary">Susunan Pengurus — {selected!.name}</h2>
                <p className="text-xs text-warmgray">{activeCount} pengurus aktif · {historyCount} riwayat</p>
              </div>
              <OfficerManager unitId={selected!.id} officers={officers} memberOptions={memberOptions} canManage={canManage} />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
