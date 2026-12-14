/**
 * KEGIATAN PORTAL ANGGOTA (Tahap 5) — agenda publik, pendaftaran mandiri,
 * pengingat QR KTA untuk check-in di lokasi.
 */
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { listPortalEvents } from "@/features/events";
import { Card, CardContent, Badge, Alert } from "@/components/ui/basic";
import { EventPortalAction } from "@/components/portal/event-actions";
import { formatDateTimeId, formatDateId } from "@/lib/utils";
import { CalendarDays, MapPin, QrCode } from "lucide-react";

export const metadata = { title: "Kegiatan" };
export const dynamic = "force-dynamic";

export default async function PortalKegiatanPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const member = getDb()
    .prepare(`SELECT id FROM members WHERE user_id = ? AND deleted_at IS NULL ORDER BY id DESC LIMIT 1`)
    .get(user.id) as { id: number } | undefined;
  const events = listPortalEvents(member ? member.id : null);

  const upcoming = events.filter((e) => e.status !== "done");
  const past = events.filter((e) => e.status === "done");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-bold text-primary">Kegiatan</h1>
        <p className="mt-1 text-sm text-warmgray">Daftar kegiatan organisasi dan pendaftaran mandiri.</p>
      </div>

      <Alert tone="info" title="Check-in di lokasi memakai QR KTA">
        Setelah mendaftar, tunjukkan <Link href="/portal/kta" className="font-bold underline">KTA Digital</Link> Anda kepada
        petugas di lokasi — QR kartu dipindai untuk mencatat kehadiran.
      </Alert>

      {upcoming.length === 0 && past.length === 0 && (
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-warmgray">Belum ada kegiatan yang dipublikasikan.</p>
          </CardContent>
        </Card>
      )}

      <div className="space-y-4">
        {upcoming.map((e) => (
          <Card key={e.uuid}>
            <CardContent className="pt-5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={e.status === "open" ? "green" : "blue"}>
                  {e.status === "open" ? "Pendaftaran dibuka" : "Dijadwalkan"}
                </Badge>
                {e.quota !== null && (
                  <span className="text-xs text-warmgray">
                    {e.registrationCount}/{e.quota} pendaftar
                  </span>
                )}
              </div>
              <h2 className="mt-2 font-bold text-charcoal">{e.title}</h2>
              <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-warmgray">
                <CalendarDays size={14} aria-hidden /> {formatDateTimeId(e.startAt)}
                {e.endAt ? ` — ${formatDateId(e.endAt)}` : ""}
              </p>
              {e.location && (
                <p className="mt-0.5 inline-flex items-center gap-1.5 text-sm text-warmgray">
                  <MapPin size={14} aria-hidden /> {e.location}
                </p>
              )}
              {e.description && <p className="mt-2 text-sm leading-relaxed text-warmgray">{e.description}</p>}
              <div className="mt-4">
                <EventPortalAction eventUuid={e.uuid} myStatus={e.myStatus} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {past.length > 0 && (
        <Card>
          <CardContent className="pt-5">
            <h2 className="font-bold text-charcoal">Kegiatan Selesai</h2>
            <ul className="mt-3 divide-y divide-black/5">
              {past.map((e) => (
                <li key={e.uuid} className="flex items-center justify-between gap-3 py-2.5">
                  <div>
                    <p className="text-sm font-semibold text-charcoal">{e.title}</p>
                    <p className="text-xs text-warmgray">{formatDateId(e.startAt)}{e.location ? ` · ${e.location}` : ""}</p>
                  </div>
                  {e.myStatus === "checked_in" ? (
                    <Badge tone="green">Anda hadir</Badge>
                  ) : e.myStatus !== "none" ? (
                    <Badge tone="gray">Tidak hadir</Badge>
                  ) : null}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <div className="premium-card flex items-center gap-4 p-5">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-emerald-soft text-primary">
          <QrCode size={22} aria-hidden />
        </span>
        <p className="text-sm text-warmgray">
          QR KTA Anda juga dipakai untuk check-in kegiatan. Bila kartu belum terbit, hubungi sekretariat.
        </p>
      </div>
    </div>
  );
}
