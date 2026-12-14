/**
 * DETAIL KEGIATAN (Tahap 5) — info, aksi status, QR check-in, peserta, kehadiran.
 * Lihat = event.view; kelola & check-in = event.manage.
 */
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getAuthContext, hasPermission, canAccessOrg } from "@/lib/rbac";
import { Card, CardContent, Badge } from "@/components/ui/basic";
import { getEventByUuid, listRegistrations, listAttendance } from "@/features/events";
import { EventStatusActions } from "@/components/admin/event-forms";
import { EventCheckIn } from "@/components/admin/event-checkin";
import { formatDateTimeId } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminEventDetailPage({ params }: { params: Promise<{ uuid: string }> }) {
  const { uuid } = await params;
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  if (!hasPermission(ctx, "event.view")) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-sm text-warmgray">Anda tidak memiliki izin melihat modul kegiatan.</p>
        </CardContent>
      </Card>
    );
  }

  const ev = getEventByUuid(uuid);
  if (!ev || !canAccessOrg(ctx, ev.organizationId)) notFound();

  const canManage = hasPermission(ctx, "event.manage");
  const registrations = listRegistrations(ev.id);
  const attendance = listAttendance(ev.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/admin/kegiatan" className="text-sm font-semibold text-primary hover:underline">
          ← Daftar Kegiatan
        </Link>
      </div>

      <div className="premium-card p-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={ev.status === "open" ? "green" : ev.status === "planned" ? "blue" : ev.status === "closed" ? "amber" : ev.status === "done" ? "gray" : "red"}>
            {ev.status === "open" ? "Pendaftaran terbuka" : ev.status === "planned" ? "Dijadwalkan" : ev.status === "closed" ? "Ditutup" : ev.status === "done" ? "Selesai" : "Dibatalkan"}
          </Badge>
          {ev.isPublished ? <Badge tone="green">Publik</Badge> : <Badge tone="gray">Tidak publik</Badge>}
          {ev.quota !== null && <Badge tone="gold">Kuota {ev.registrationCount}/{ev.quota}</Badge>}
        </div>
        <h1 className="mt-3 font-serif text-2xl font-bold text-primary">{ev.title}</h1>
        <p className="mt-1 text-sm text-warmgray">
          {formatDateTimeId(ev.startAt)}
          {ev.endAt ? ` — ${formatDateTimeId(ev.endAt)}` : ""}
          {ev.location ? ` · ${ev.location}` : ""} · Penyelenggara: {ev.organizationName}
        </p>
        {ev.description && <p className="mt-3 text-sm leading-relaxed text-warmgray">{ev.description}</p>}
        {canManage && (
          <div className="mt-4">
            <EventStatusActions uuid={ev.uuid} status={ev.status} isPublished={ev.isPublished} />
          </div>
        )}
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardContent className="pt-5">
            <h2 className="font-bold text-charcoal">Check-in Peserta</h2>
            <p className="mt-1 text-xs text-warmgray">
              Pindai QR KTA anggota (portal → KTA Digital) atau masukkan nomor anggota. Sudah hadir: {attendance.length}.
            </p>
            <div className="mt-4">
              <EventCheckIn eventUuid={ev.uuid} canManage={canManage} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <h2 className="font-bold text-charcoal">Kehadiran ({attendance.length})</h2>
            {attendance.length === 0 ? (
              <p className="mt-3 text-sm text-warmgray">Belum ada yang check-in.</p>
            ) : (
              <div className="mt-3 max-h-96 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-black/5 text-left text-xs uppercase tracking-wide text-warmgray">
                      <th className="py-2 pr-3">Anggota</th>
                      <th className="py-2 pr-3">Metode</th>
                      <th className="py-2">Waktu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/5">
                    {attendance.map((a) => (
                      <tr key={a.id}>
                        <td className="py-2.5 pr-3">
                          <p className="font-semibold text-charcoal">{a.memberName}</p>
                          <p className="font-mono text-xs text-warmgray">{a.memberNumber ?? "-"}</p>
                        </td>
                        <td className="py-2.5 pr-3">
                          <Badge tone={a.method === "qr" ? "green" : "gray"}>{a.method === "qr" ? "QR" : "Manual"}</Badge>
                        </td>
                        <td className="py-2.5 text-xs text-warmgray">{formatDateTimeId(a.checkedInAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="pt-5">
          <h2 className="font-bold text-charcoal">Peserta Terdaftar ({registrations.filter((r) => r.status !== "cancelled").length})</h2>
          {registrations.length === 0 ? (
            <p className="mt-3 text-sm text-warmgray">Belum ada pendaftaran.</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-black/5 text-left text-xs uppercase tracking-wide text-warmgray">
                    <th className="py-2 pr-3">Nama</th>
                    <th className="py-2 pr-3">Nomor Anggota</th>
                    <th className="py-2 pr-3">Unit</th>
                    <th className="py-2 pr-3">Kontak</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Mendaftar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5">
                  {registrations.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 pr-3 font-semibold text-charcoal">{r.name}</td>
                      <td className="py-2.5 pr-3 font-mono text-xs">{r.memberNumber ?? "walk-in"}</td>
                      <td className="py-2.5 pr-3 text-warmgray">{r.organizationName ?? "-"}</td>
                      <td className="py-2.5 pr-3 text-warmgray">{r.phone ?? "-"}</td>
                      <td className="py-2.5 pr-3">
                        <Badge tone={r.status === "checked_in" ? "green" : r.status === "cancelled" ? "red" : "blue"}>
                          {r.status === "checked_in" ? "Hadir" : r.status === "cancelled" ? "Batal" : r.status === "confirmed" ? "Dikonfirmasi" : "Terdaftar"}
                        </Badge>
                      </td>
                      <td className="py-2.5 text-xs text-warmgray">{formatDateTimeId(r.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
