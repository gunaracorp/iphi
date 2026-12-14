/**
 * JEJAK AUDIT — daftar aksi sensitif (permission: audit.view).
 */
import { redirect } from "next/navigation";
import { getAuthContext, hasPermission } from "@/lib/rbac";
import { getDb } from "@/lib/db";
import { Card, CardContent, Badge } from "@/components/ui/basic";
import { formatDateTimeId } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Jejak Audit" };

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  if (!hasPermission(ctx, "audit.view")) {
    return <Card><CardContent className="pt-6"><p className="text-sm text-warmgray">Anda tidak memiliki izin melihat jejak audit.</p></CardContent></Card>;
  }

  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page ?? "1") || 1);
  const perPage = 30;
  const db = getDb();
  const total = (db.prepare("SELECT count(*) c FROM audit_logs").get() as { c: number }).c;
  const rows = db
    .prepare(
      `SELECT a.action, a.actor_label, a.entity_type, a.entity_id, a.ip, a.created_at, a.metadata
        FROM audit_logs a ORDER BY a.created_at DESC LIMIT ? OFFSET ?`
    )
    .all(perPage, (page - 1) * perPage) as Array<Record<string, unknown>>;
  const totalPages = Math.max(1, Math.ceil(total / perPage));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif text-2xl font-bold text-primary">Jejak Audit</h1>
        <p className="text-xs text-warmgray">{total} catatan</p>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table w-full min-w-[760px]">
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Aksi</th>
                <th>Aktor</th>
                <th>Objek</th>
                <th>IP</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td className="whitespace-nowrap text-xs text-warmgray">{formatDateTimeId(String(r.created_at))}</td>
                  <td><Badge tone="green">{String(r.action)}</Badge></td>
                  <td className="text-sm font-semibold text-charcoal">{String(r.actor_label ?? "sistem")}</td>
                  <td className="text-xs text-warmgray">
                    {r.entity_type ? `${String(r.entity_type)} ${String(r.entity_id ?? "")}` : "—"}
                  </td>
                  <td className="font-mono text-xs text-warmgray">{String(r.ip ?? "—")}</td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={5} className="py-10 text-center text-sm text-warmgray">Belum ada catatan audit.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          {Array.from({ length: Math.min(totalPages, 10) }, (_, i) => i + 1).map((p) => (
            <a
              key={p}
              href={`/admin/audit?page=${p}`}
              className={`grid h-9 w-9 place-items-center rounded-lg text-sm font-bold ${
                p === page ? "bg-primary text-white" : "bg-black/5 text-charcoal/70 hover:bg-emerald-soft"
              }`}
            >
              {p}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
