/**
 * KEGIATAN & QR CHECK-IN (Tahap 5) — daftar kegiatan + formulir baru.
 * Lihat = event.view; kelola = event.manage.
 */
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthContext, hasPermission, scopeSqlCondition } from "@/lib/rbac";
import { getDb } from "@/lib/db";
import { Card, CardContent, Badge } from "@/components/ui/basic";
import { listEventsAdmin } from "@/features/events";
import { EventForm } from "@/components/admin/event-forms";
import { formatDateTimeId, formatNumber, ORG_LEVEL_LABELS } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kegiatan & QR Check-in" };

export default async function AdminKegiatanPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  const canView = hasPermission(ctx, "event.view");
  const canManage = hasPermission(ctx, "event.manage");
  if (!canView) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-sm text-warmgray">Anda tidak memiliki izin melihat modul kegiatan.</p>
        </CardContent>
      </Card>
    );
  }

  const db = getDb();
  const events = listEventsAdmin(50);

  // Unit organisasi dalam scope untuk pemilih penyelenggara
  const cond = scopeSqlCondition(ctx, "id");
  const orgs = db
    .prepare(
      `SELECT id, name, level FROM organizations
       WHERE deleted_at IS NULL AND is_active = 1 AND ${cond.clause}
       ORDER BY CASE level WHEN 'pusat' THEN 1 WHEN 'wilayah' THEN 2 WHEN 'daerah' THEN 3 WHEN 'cabang' THEN 4 ELSE 5 END, name`
    )
    .all(...cond.params) as Array<{ id: number; name: string; level: string }>;

  const totalReg = events.reduce((s, e) => s + e.registrationCount, 0);
  const totalAtt = events.reduce((s, e) => s + e.attendanceCount, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-bold text-primary">Kegiatan &amp; QR Check-in</h1>
        <p className="mt-1 text-sm text-warmgray">
          Kelola agenda, pendaftaran anggota, dan kehadiran lewat pemindaian QR KTA.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <MiniStat label="Total Kegiatan" value={formatNumber(events.length)} />
        <MiniStat label="Pendaftaran" value={formatNumber(totalReg)} />
        <MiniStat label="Kehadiran (check-in)" value={formatNumber(totalAtt)} />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardContent className="pt-5">
            <h2 className="font-bold text-charcoal">Buat Kegiatan Baru</h2>
            {canManage ? (
              <div className="mt-3">
                <EventForm orgs={orgs.map((o) => ({ id: o.id, name: o.name, levelLabel: ORG_LEVEL_LABELS[o.level] ?? o.level }))} />
              </div>
            ) : (
              <p className="mt-3 text-sm text-warmgray">Anda tidak memiliki izin mengelola kegiatan.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <h2 className="font-bold text-charcoal">Daftar Kegiatan</h2>
            {events.length === 0 ? (
              <p className="mt-3 text-sm text-warmgray">Belum ada kegiatan.</p>
            ) : (
              <ul className="mt-3 divide-y divide-black/5">
                {events.map((e) => (
                  <li key={e.uuid} className="py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={e.status === "open" ? "green" : e.status === "done" ? "gray" : e.status === "cancelled" ? "red" : e.status === "closed" ? "amber" : "blue"}>
                        {e.status === "open" ? "Pendaftaran terbuka" : e.status === "planned" ? "Dijadwalkan" : e.status === "closed" ? "Ditutup" : e.status === "done" ? "Selesai" : "Dibatalkan"}
                      </Badge>
                      {!e.isPublished && <Badge tone="gray">Draft (tidak publik)</Badge>}
                      {e.quota !== null && (
                        <span className="text-xs text-warmgray">
                          Kuota {e.registrationCount}/{e.quota}
                        </span>
                      )}
                    </div>
                    <Link href={`/admin/kegiatan/${e.uuid}`} className="mt-1 block text-sm font-bold text-primary hover:underline">
                      {e.title}
                    </Link>
                    <p className="text-xs text-warmgray">
                      {formatDateTimeId(e.startAt)} {e.location ? `· ${e.location}` : ""} · {e.organizationName} · {e.registrationCount} pendaftar · {e.attendanceCount} hadir
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="premium-card flex items-center gap-4 p-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-warmgray">{label}</p>
        <p className="font-serif text-2xl font-bold text-charcoal">{value}</p>
      </div>
    </div>
  );
}
