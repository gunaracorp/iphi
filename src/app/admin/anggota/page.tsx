/**
 * DATA ANGGOTA — daftar dengan pencarian, sesuai scope organisasi.
 */
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthContext, hasPermission, scopeSqlCondition } from "@/lib/rbac";
import { getDb } from "@/lib/db";
import { StatusBadge, Card, CardContent } from "@/components/ui/basic";
import { formatNumber, formatDateId } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Data Anggota" };

export default async function AdminAnggotaPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  if (!hasPermission(ctx, "member.view")) {
    return <Card><CardContent className="pt-6"><p className="text-sm text-warmgray">Anda tidak memiliki izin melihat data anggota.</p></CardContent></Card>;
  }

  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const page = Math.max(1, Number(sp.page ?? "1") || 1);
  const perPage = 20;

  const cond = scopeSqlCondition(ctx, "m.org_unit_id");
  const whereParts = ["m.deleted_at IS NULL", cond.clause];
  const params: unknown[] = [...cond.params];
  if (q) {
    whereParts.push("(m.full_name LIKE ? OR m.member_number LIKE ? OR m.phone_normalized LIKE ?)");
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  const where = whereParts.join(" AND ");

  const db = getDb();
  const total = (db.prepare(`SELECT count(*) c FROM members m WHERE ${where}`).get(...params) as { c: number }).c;
  const rows = db
    .prepare(
      `SELECT m.id, m.uuid, m.member_number, m.full_name, m.status, m.joined_at,
              t.name AS type_name, o.name AS org_name, c.status AS card_status
        FROM members m
        JOIN membership_types t ON t.id = m.membership_type_id
        JOIN organizations o ON o.id = m.org_unit_id
        LEFT JOIN membership_cards c ON c.member_id = m.id AND c.status IN ('active','suspended','pending')
        WHERE ${where}
        ORDER BY m.created_at DESC LIMIT ? OFFSET ?`
    )
    .all(...params, perPage, (page - 1) * perPage) as Array<Record<string, unknown>>;
  const totalPages = Math.max(1, Math.ceil(total / perPage));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-bold text-primary">Data Anggota</h1>
          <p className="text-sm text-warmgray">{formatNumber(total)} anggota dalam kewenangan Anda</p>
        </div>
        <form className="flex gap-2" action="/admin/anggota" method="get">
          <input
            name="q"
            defaultValue={q}
            placeholder="Cari nama / nomor anggota / HP"
            className="h-10 w-72 rounded-xl border border-black/10 px-3.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
            aria-label="Cari anggota"
          />
          <button type="submit" className="h-10 rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-dark">
            Cari
          </button>
        </form>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table w-full min-w-[780px]">
            <thead>
              <tr>
                <th>Nomor Anggota</th>
                <th>Nama</th>
                <th>Jenis</th>
                <th>Unit Organisasi</th>
                <th>Kartu</th>
                <th>Status</th>
                <th><span className="sr-only">Aksi</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr><td colSpan={7} className="py-10 text-center text-sm text-warmgray">Tidak ada anggota ditemukan.</td></tr>
              )}
              {rows.map((m) => (
                <tr key={String(m.id)}>
                  <td className="font-mono text-xs font-semibold">{String(m.member_number ?? "—")}</td>
                  <td className="font-semibold text-charcoal">{String(m.full_name)}</td>
                  <td className="text-warmgray">{String(m.type_name)}</td>
                  <td className="text-warmgray">{String(m.org_name)}</td>
                  <td>{m.card_status ? <StatusBadge status={String(m.card_status)} kind="card" /> : <span className="text-xs text-warmgray">belum ada</span>}</td>
                  <td><StatusBadge status={String(m.status)} kind="member" /></td>
                  <td>
                    <Link href={`/admin/anggota/${m.id}`} className="rounded-lg bg-emerald-soft px-3 py-1.5 text-xs font-bold text-primary hover:bg-primary hover:text-white">
                      Detail
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          {Array.from({ length: Math.min(totalPages, 10) }, (_, i) => i + 1).map((p) => (
            <Link
              key={p}
              href={`/admin/anggota${q ? `?q=${encodeURIComponent(q)}&page=${p}` : `?page=${p}`}`}
              className={`grid h-9 w-9 place-items-center rounded-lg text-sm font-bold ${
                p === page ? "bg-primary text-white" : "bg-black/5 text-charcoal/70 hover:bg-emerald-soft"
              }`}
            >
              {p}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function formatDate(dateStr: unknown): string {
  return formatDateId(dateStr ? String(dateStr) : null);
}
