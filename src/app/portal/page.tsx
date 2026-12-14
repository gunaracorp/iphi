/**
 * DASHBOARD PORTAL ANGGOTA — status keanggotaan, KTA cepat, notifikasi.
 * Anggota hanya melihat data miliknya sendiri.
 */
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getCardByMemberId } from "@/features/cards";
import { StatusBadge, Card, CardContent, Alert } from "@/components/ui/basic";
import { formatDateId, formatDateTimeId } from "@/lib/utils";
import { IdCard, ClipboardList, CalendarDays, Megaphone, Wallet } from "lucide-react";

export const metadata = { title: "Portal Anggota" };
export const dynamic = "force-dynamic";

export default async function PortalPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const db = getDb();

  const member = db
    .prepare(
      `SELECT m.*, t.name AS type_name, o.name AS org_name FROM members m
        JOIN membership_types t ON t.id = m.membership_type_id
        JOIN organizations o ON o.id = m.org_unit_id
        WHERE m.user_id = ? AND m.deleted_at IS NULL ORDER BY m.id DESC LIMIT 1`
    )
    .get(user.id) as Record<string, unknown> | undefined;

  const latestApp = db
    .prepare(
      `SELECT a.registration_number, a.status, a.submitted_at, o.name AS org_name
        FROM membership_applications a JOIN organizations o ON o.id = a.org_unit_id
        WHERE a.user_id = ? ORDER BY a.id DESC LIMIT 1`
    )
    .get(user.id) as Record<string, unknown> | undefined;

  const card = member ? getCardByMemberId(Number(member.id)) : null;

  const notifications = db
    .prepare("SELECT title, body, created_at, is_read FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 8")
    .all(user.id) as Array<{ title: string; body: string; created_at: string; is_read: number }>;

  const announcements = db
    .prepare(
      `SELECT title, published_at FROM announcements WHERE is_published = 1
        AND (level = 'nasional' OR organization_id = ?)
        ORDER BY published_at DESC LIMIT 4`
    )
    .all(member ? Number(member.org_unit_id) : -1) as Array<{ title: string; published_at: string }>;

  const events = db
    .prepare(
      `SELECT uuid, title, start_at, location FROM events
        WHERE is_published = 1 AND status IN ('planned','open') ORDER BY start_at ASC LIMIT 3`
    )
    .all() as Array<{ uuid: string; title: string; start_at: string; location: string }>;

  return (
    <div className="space-y-6">
      {/* Sambutan */}
      <div className="rounded-3xl bg-primary px-6 py-8 text-white md:px-10">
        <p className="text-sm text-white/75">Assalamualaikum,</p>
        <h1 className="mt-1 font-serif text-2xl font-bold md:text-3xl">{user.fullName}</h1>
        {member ? (
          <p className="mt-2 text-sm text-white/80">
            Anggota {String(member.type_name)} — {String(member.org_name)} · Nomor Anggota{" "}
            <span className="font-mono font-bold text-gold-light">{String(member.member_number)}</span>
          </p>
        ) : latestApp ? (
          <p className="mt-2 text-sm text-white/80">
            Permohonan <span className="font-mono">{String(latestApp.registration_number)}</span> sedang diproses.
          </p>
        ) : (
          <p className="mt-2 text-sm text-white/80">
            Anda belum memiliki data keanggotaan. Silakan daftar atau hubungi sekretariat.
          </p>
        )}
      </div>

      {/* Aksi cepat */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <QuickCard href="/portal/kta" icon={IdCard} title="KTA Digital" desc={card ? "Lihat & unduh kartu Anda" : "Menunggu penerbitan"} highlight={Boolean(card)} />
        <QuickCard href="/portal/iuran" icon={Wallet} title="Iuran Saya" desc="Tagihan & kuitansi" />
        <QuickCard href="/portal/kegiatan" icon={CalendarDays} title="Kegiatan" desc="Daftar & check-in QR" />
        <QuickCard href={latestApp ? `/tracking/${String(latestApp.registration_number)}` : "/daftar"} icon={ClipboardList} title="Status Permohonan" desc={latestApp ? "Lihat progres pemeriksaan" : "Belum mendaftar"} />
      </div>

      {/* Status kartu */}
      {card && (
        <Card>
          <CardContent className="pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-bold text-charcoal">Kartu Tanda Anggota</h2>
                <p className="mt-0.5 text-sm text-warmgray">
                  Nomor kartu {card.cardCode} · Diterbitkan {formatDateId(card.issuedAt)}
                  {card.expiresAt ? ` · Berlaku hingga ${formatDateId(card.expiresAt)}` : ""}
                </p>
              </div>
              <StatusBadge status={card.status} kind="card" />
            </div>
            {card.status === "active" ? (
              <Link href="/portal/kta" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark">
                <IdCard size={16} aria-hidden /> Buka Kartu Digital
              </Link>
            ) : (
              <div className="mt-4">
                <Alert tone="warning">
                  Kartu Anda tidak aktif ({card.status}). Silakan hubungi sekretariat untuk bantuan.
                </Alert>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        {/* Notifikasi */}
        <Card>
          <CardContent className="pt-5">
            <h2 className="font-bold text-charcoal">Notifikasi</h2>
            {notifications.length === 0 ? (
              <p className="mt-3 text-sm text-warmgray">Belum ada notifikasi.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {notifications.map((n, i) => (
                  <li key={i} className="rounded-xl bg-cream px-4 py-3">
                    <p className="text-sm font-semibold text-charcoal">{n.title}</p>
                    {n.body && <p className="mt-0.5 text-xs leading-relaxed text-warmgray">{n.body}</p>}
                    <p className="mt-1 text-[11px] text-warmgray">{formatDateTimeId(n.created_at)}</p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Pengumuman + agenda */}
        <Card>
          <CardContent className="pt-5">
            <h2 className="flex items-center gap-2 font-bold text-charcoal">
              <Megaphone size={16} aria-hidden /> Pengumuman
            </h2>
            {announcements.length === 0 ? (
              <p className="mt-3 text-sm text-warmgray">Belum ada pengumuman.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {announcements.map((a, i) => (
                  <li key={i} className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="text-charcoal">{a.title}</span>
                    <span className="shrink-0 text-xs text-warmgray">{formatDateId(a.published_at)}</span>
                  </li>
                ))}
              </ul>
            )}
            <h3 className="mt-5 font-bold text-charcoal">Agenda Terdekat</h3>
            {events.length === 0 ? (
              <p className="mt-2 text-sm text-warmgray">Belum ada agenda.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {events.map((e) => (
                  <li key={e.uuid} className="rounded-xl bg-emerald-soft/60 px-4 py-2.5 text-sm">
                    <p className="font-semibold text-charcoal">{e.title}</p>
                    <p className="text-xs text-warmgray">{formatDateTimeId(e.start_at)} · {e.location}</p>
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

function QuickCard({ href, icon: Icon, title, desc, highlight }: { href: string; icon: typeof IdCard; title: string; desc: string; highlight?: boolean }) {
  return (
    <Link href={href} className="premium-card group flex items-center gap-4 p-5 transition-all hover:-translate-y-0.5 hover:shadow-lift">
      <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl ${highlight ? "bg-primary text-gold" : "bg-emerald-soft text-primary"}`}>
        <Icon size={22} aria-hidden />
      </span>
      <span>
        <span className="block font-bold text-charcoal group-hover:text-primary">{title}</span>
        <span className="block text-xs text-warmgray">{desc}</span>
      </span>
    </Link>
  );
}
