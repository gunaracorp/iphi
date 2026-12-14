/**
 * DAFTAR PERMOHONAN KEANGGOTAAN — filter status + scope organisasi.
 */
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthContext, hasPermission, scopeSqlCondition } from "@/lib/rbac";
import { listApplicationsFiltered } from "@/features/membership";
import { StatusBadge, Card, CardContent } from "@/components/ui/basic";
import { formatDateTimeId } from "@/lib/utils";
import { ClipboardList } from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = { title: "Permohonan Anggota" };

const FILTERS = [
  { key: "all", label: "Semua", where: "a.status NOT IN ('draft')" },
  { key: "submitted", label: "Terkirim", where: "a.status = 'submitted'" },
  { key: "under_review", label: "Diperiksa", where: "a.status = 'under_review'" },
  { key: "need_correction", label: "Perlu Koreksi", where: "a.status = 'need_correction'" },
  { key: "card_issued", label: "KTA Diterbitkan", where: "a.status = 'card_issued'" },
  { key: "rejected", label: "Ditolak", where: "a.status = 'rejected'" },
];

export default async function AdminPermohonanPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; page?: string }>;
}) {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  if (!hasPermission(ctx, "application.view")) {
    return <Card><CardContent className="pt-6"><p className="text-sm text-warmgray">Anda tidak memiliki izin melihat permohonan.</p></CardContent></Card>;
  }

  const sp = await searchParams;
  const statusKey = FILTERS.some((f) => f.key === sp.status) ? sp.status! : "all";
  const filter = FILTERS.find((f) => f.key === statusKey)!;
  const q = (sp.q ?? "").trim();
  const page = Math.max(1, Number(sp.page ?? "1") || 1);
  const perPage = 20;

  const cond = scopeSqlCondition(ctx, "a.org_unit_id");
  const whereParts = [filter.where, cond.clause];
  const params: unknown[] = [...cond.params];
  if (q) {
    whereParts.push("(a.full_name LIKE ? OR a.registration_number LIKE ? OR a.phone_normalized LIKE ?)");
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }

  const { rows, total } = listApplicationsFiltered(whereParts.join(" AND "), params, perPage, (page - 1) * perPage);
  const totalPages = Math.max(1, Math.ceil(total / perPage));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif text-2xl font-bold text-primary">Permohonan Keanggotaan</h1>
        <form className="flex gap-2" action="/admin/permohonan" method="get">
          <input type="hidden" name="status" value={statusKey} />
          <input
            name="q"
            defaultValue={q}
            placeholder="Cari nama / no. registrasi / HP"
            className="h-10 w-64 rounded-xl border border-black/10 px-3.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
            aria-label="Cari permohonan"
          />
          <button type="submit" className="h-10 rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-dark">
            Cari
          </button>
        </form>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={`/admin/permohonan?status=${f.key}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
            className={`rounded-full px-4 py-2 text-xs font-bold transition-colors ${
              f.key === statusKey ? "bg-primary text-white" : "bg-black/5 text-charcoal/70 hover:bg-emerald-soft"
            }`}
          >
            {f.label}
          </Link>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table w-full min-w-[720px]">
            <thead>
              <tr>
                <th>No. Registrasi</th>
                <th>Nama</th>
                <th>Unit Organisasi</th>
                <th>Status</th>
                <th>Dikirim</th>
                <th><span className="sr-only">Aksi</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr><td colSpan={6} className="py-10 text-center text-sm text-warmgray">Tidak ada permohonan pada filter ini.</td></tr>
              )}
              {rows.map((a) => (
                <tr key={a.id}>
                  <td className="font-mono text-xs font-semibold">{a.registrationNumber}</td>
                  <td className="font-semibold text-charcoal">{a.fullName}</td>
                  <td className="text-warmgray">{a.orgUnitName}</td>
                  <td><StatusBadge status={a.status} kind="app" /></td>
                  <td className="text-xs text-warmgray">{formatDateTimeId(a.submittedAt)}</td>
                  <td>
                    <Link href={`/admin/permohonan/${a.id}`} className="rounded-lg bg-emerald-soft px-3 py-1.5 text-xs font-bold text-primary hover:bg-primary hover:text-white">
                      Periksa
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
              href={`/admin/permohonan?status=${statusKey}${q ? `&q=${encodeURIComponent(q)}` : ""}&page=${p}`}
              className={`grid h-9 w-9 place-items-center rounded-lg text-sm font-bold ${
                p === page ? "bg-primary text-white" : "bg-black/5 text-charcoal/70 hover:bg-emerald-soft"
              }`}
            >
              {p}
            </Link>
          ))}
        </div>
      )}

      <p className="flex items-center gap-2 text-xs text-warmgray">
        <ClipboardList size={14} aria-hidden /> Total {total} permohonan sesuai filter dan scope kewenangan Anda.
      </p>
    </div>
  );
}
