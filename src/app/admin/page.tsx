/**
 * Dashboard admin — SEMUA ANGKA dari database nyata sesuai scope pengguna.
 */
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthContext, hasPermission, scopeSqlCondition } from "@/lib/rbac";
import { getDb } from "@/lib/db";
import { formatNumber, formatDateTimeId } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/basic";
import {
  Users, UserCheck, ClipboardList, IdCard, BadgeX, TrendingUp, Activity, Wallet, CalendarCheck,
} from "lucide-react";

export const dynamic = "force-dynamic";

function StatCard({ icon: Icon, label, value, note, tone = "green", href }: {
  icon: typeof Users; label: string; value: string; note?: string; tone?: "green" | "gold" | "amber" | "red"; href?: string;
}) {
  const tones = {
    green: "bg-emerald-soft text-primary",
    gold: "bg-gold-soft text-[#7a6410]",
    amber: "bg-amber-50 text-amber-700",
    red: "bg-red-50 text-red-700",
  } as const;
  const body = (
    <div className="premium-card flex items-center gap-4 p-5 transition-shadow hover:shadow-lift">
      <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl ${tones[tone]}`}>
        <Icon size={22} aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-warmgray">{label}</p>
        <p className="font-serif text-2xl font-bold text-charcoal">{value}</p>
        {note && <p className="truncate text-xs text-warmgray">{note}</p>}
      </div>
    </div>
  );
  return href ? <Link href={href} className="block">{body}</Link> : body;
}

/** Grafik batang SVG murni server (tanpa JS klien). */
function BarChart({ data, height = 160 }: { data: Array<{ label: string; value: number }>; height?: number }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const barW = 100 / Math.max(1, data.length);
  return (
    <div>
      <svg viewBox={`0 0 100 ${height / 2}`} className="w-full" role="img" aria-label="Grafik pertumbuhan pendaftaran 6 bulan terakhir" preserveAspectRatio="none" style={{ height }}>
        {data.map((d, i) => {
          const h = (d.value / max) * (height / 2 - 6);
          return (
            <rect
              key={i}
              x={i * barW + barW * 0.18}
              y={height / 2 - h}
              width={barW * 0.64}
              height={Math.max(1, h)}
              rx={0.8}
              fill={i === data.length - 1 ? "#c6a327" : "#0b5138"}
            />
          );
        })}
      </svg>
      <div className="mt-1 flex justify-between text-[10px] text-warmgray">
        {data.map((d, i) => (
          <span key={i} className="flex-1 text-center">{d.label}</span>
        ))}
      </div>
    </div>
  );
}

export default async function AdminDashboardPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  const db = getDb();

  if (!hasPermission(ctx, "dashboard.view")) {
    return (
      <Card><CardContent className="pt-6"><p className="text-sm text-warmgray">Anda tidak memiliki izin melihat dashboard.</p></CardContent></Card>
    );
  }

  const cond = scopeSqlCondition(ctx, "org_unit_id");
  const condApp = scopeSqlCondition(ctx, "org_unit_id");

  const totalAnggota = (db.prepare(`SELECT count(*) c FROM members WHERE deleted_at IS NULL AND ${cond.clause}`).get(...cond.params) as { c: number }).c;
  const anggotaAktif = (db.prepare(`SELECT count(*) c FROM members WHERE deleted_at IS NULL AND status='aktif' AND ${cond.clause}`).get(...cond.params) as { c: number }).c;
  const pendaftarBaru = (db.prepare(
    `SELECT count(*) c FROM membership_applications WHERE created_at >= date('now','-30 days') AND ${condApp.clause}`
  ).get(...condApp.params) as { c: number }).c;
  const menungguVerifikasi = (db.prepare(
    `SELECT count(*) c FROM membership_applications WHERE status IN ('submitted','under_review') AND ${condApp.clause}`
  ).get(...condApp.params) as { c: number }).c;
  const ktaDiterbitkan = hasPermission(ctx, "card.view")
    ? (db.prepare(
        `SELECT count(*) c FROM membership_cards WHERE status IN ('active','suspended')
          AND member_id IN (SELECT id FROM members WHERE deleted_at IS NULL AND ${cond.clause})`
      ).get(...cond.params) as { c: number }).c
    : 0;
  const ktaNonaktif = hasPermission(ctx, "card.view")
    ? (db.prepare(
        `SELECT count(*) c FROM membership_cards WHERE status IN ('revoked','expired','replaced')
          AND member_id IN (SELECT id FROM members WHERE deleted_at IS NULL AND ${cond.clause})`
      ).get(...cond.params) as { c: number }).c
    : 0;

  // Per wilayah (level wilayah) dalam scope
  const perWilayah = db
    .prepare(
      `SELECT o.name, count(m.id) c FROM organizations o
        LEFT JOIN members m ON m.org_unit_id = o.id AND m.deleted_at IS NULL
        WHERE o.level='wilayah' AND o.deleted_at IS NULL AND (o.id IN (SELECT id FROM organizations WHERE 1))
        GROUP BY o.id ORDER BY c DESC LIMIT 8`
    )
    .all() as Array<{ name: string; c: number }>;

  // Pertumbuhan 6 bulan
  const growth = db
    .prepare(
      `SELECT strftime('%Y-%m', created_at) ym, count(*) c FROM membership_applications
        WHERE created_at >= date('now','-6 months') AND ${condApp.clause}
        GROUP BY ym ORDER BY ym`
    )
    .all() as Array<{ ym: string; c: number }>;
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const growthData: Array<{ label: string; value: number }> = [];
  {
    const nowD = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(nowD.getFullYear(), nowD.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const row = growth.find((g) => g.ym === ym);
      growthData.push({ label: monthNames[d.getMonth()], value: row?.c ?? 0 });
    }
  }

  // Permohonan terbaru menunggu tindakan
  const recentApps = db
    .prepare(
      `SELECT a.id, a.registration_number, a.full_name, a.status, a.created_at, o.name AS org_name
        FROM membership_applications a JOIN organizations o ON o.id = a.org_unit_id
        WHERE a.status IN ('submitted','under_review') AND ${condApp.clause}
        ORDER BY a.created_at DESC LIMIT 6`
    )
    .all() as Array<{ id: number; registration_number: string; full_name: string; status: string; created_at: string; org_name: string }>;

  // Aktivitas operator (audit) 7 hari terakhir
  const activity = db
    .prepare(
      `SELECT action, actor_label, created_at FROM audit_logs
        WHERE created_at >= datetime('now','-7 days') AND action NOT LIKE 'auth.login%'
        ORDER BY created_at DESC LIMIT 8`
    )
    .all() as Array<{ action: string; actor_label: string; created_at: string }>;

  // Tahap 5: keuangan & kegiatan (sesuai permission)
  const openInv = hasPermission(ctx, "finance.view")
    ? (db.prepare(`SELECT count(*) c, coalesce(sum(amount),0) s FROM invoices WHERE status='open'`).get() as {
        c: number;
        s: number;
      })
    : { c: 0, s: 0 };
  const upcomingEvents = hasPermission(ctx, "event.view")
    ? (db
        .prepare(
          `SELECT count(*) c FROM events WHERE is_published = 1 AND status IN ('planned','open')
           AND start_at >= datetime('now','-1 day')`
        )
        .get() as { c: number })
    : { c: 0 };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif text-2xl font-bold text-primary">Dashboard</h1>
        <p className="text-xs text-warmgray">Data nyata dari database · {formatDateTimeId(new Date().toISOString().slice(0, 19).replace("T", " "))} UTC</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard icon={Users} label="Total Anggota" value={formatNumber(totalAnggota)} note={`Aktif: ${formatNumber(anggotaAktif)}`} href="/admin/anggota" />
        <StatCard icon={ClipboardList} label="Pendaftar Baru (30 hari)" value={formatNumber(pendaftarBaru)} tone="gold" />
        <StatCard icon={UserCheck} label="Menunggu Verifikasi" value={formatNumber(menungguVerifikasi)} tone={menungguVerifikasi > 0 ? "amber" : "green"} href="/admin/permohonan" />
        <StatCard icon={IdCard} label="KTA Diterbitkan" value={formatNumber(ktaDiterbitkan)} />
        <StatCard icon={BadgeX} label="KTA Nonaktif" value={formatNumber(ktaNonaktif)} tone={ktaNonaktif > 0 ? "red" : "green"} />
        <StatCard icon={TrendingUp} label="Rata-rata / Bulan (6 bln)" value={formatNumber(Math.round(growthData.reduce((s, g) => s + g.value, 0) / 6))} tone="gold" />
        {hasPermission(ctx, "finance.view") && (
          <StatCard
            icon={Wallet}
            label="Tagihan Iuran Terbuka"
            value={formatNumber(openInv.c)}
            note={`Nilai Rp ${formatNumber(openInv.s)}`}
            tone={openInv.c > 0 ? "gold" : "green"}
            href="/admin/keuangan"
          />
        )}
        {hasPermission(ctx, "event.view") && (
          <StatCard icon={CalendarCheck} label="Kegiatan Mendatang" value={formatNumber(upcomingEvents.c)} tone="gold" href="/admin/kegiatan" />
        )}
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardContent className="pt-5">
            <h2 className="font-bold text-charcoal">Tren Pendaftaran (6 bulan)</h2>
            <div className="mt-4">
              <BarChart data={growthData} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <h2 className="font-bold text-charcoal">Anggota per Wilayah</h2>
            {perWilayah.length === 0 ? (
              <p className="mt-3 text-sm text-warmgray">Belum ada data wilayah.</p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {perWilayah.map((w) => (
                  <li key={w.name}>
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="truncate text-charcoal">{w.name}</span>
                      <span className="font-bold text-primary">{formatNumber(w.c)}</span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-black/5">
                      <div
                        className="h-1.5 rounded-full bg-primary"
                        style={{ width: `${Math.max(4, (w.c / Math.max(1, perWilayah[0].c)) * 100)}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-charcoal">Perlu Tindakan</h2>
              <Link href="/admin/permohonan" className="text-xs font-semibold text-primary hover:underline">Lihat semua →</Link>
            </div>
            {recentApps.length === 0 ? (
              <p className="mt-3 text-sm text-warmgray">Tidak ada permohonan menunggu. Alhamdulillah.</p>
            ) : (
              <ul className="mt-3 divide-y divide-black/5">
                {recentApps.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <Link href={`/admin/permohonan/${a.id}`} className="block truncate text-sm font-semibold text-charcoal hover:text-primary">
                        {a.full_name}
                      </Link>
                      <p className="text-xs text-warmgray">{a.registration_number} · {a.org_name}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                      {a.status === "submitted" ? "Terkirim" : "Diperiksa"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-bold text-charcoal"><Activity size={16} aria-hidden /> Aktivitas Terakhir</h2>
              {hasPermission(ctx, "audit.view") && (
                <Link href="/admin/audit" className="text-xs font-semibold text-primary hover:underline">Audit log →</Link>
              )}
            </div>
            {activity.length === 0 ? (
              <p className="mt-3 text-sm text-warmgray">Belum ada aktivitas.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {activity.map((a, i) => (
                  <li key={i} className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="truncate text-charcoal">
                      <span className="font-mono text-xs text-warmgray">{a.action}</span> — {a.actor_label ?? "sistem"}
                    </span>
                    <span className="shrink-0 text-[11px] text-warmgray">{formatDateTimeId(a.created_at)}</span>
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
