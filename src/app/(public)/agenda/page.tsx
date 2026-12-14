/**
 * AGENDA — daftar kegiatan publik (data nyata dari tabel events).
 */
import { getDb } from "@/lib/db";
import { Card, CardContent, Badge } from "@/components/ui/basic";
import { formatDateTimeId } from "@/lib/utils";
import { CalendarDays, MapPin } from "lucide-react";

export const metadata = { title: "Agenda Kegiatan" };
export const dynamic = "force-dynamic";

export default function AgendaPage() {
  const rows = getDb()
    .prepare(
      `SELECT uuid, title, description, location, start_at, end_at, status FROM events
        WHERE is_published = 1 AND status IN ('planned','open') ORDER BY start_at ASC LIMIT 50`
    )
    .all() as Array<{ uuid: string; title: string; description: string; location: string; start_at: string; end_at: string; status: string }>;

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <p className="text-xs font-bold uppercase tracking-widest text-gold">Kegiatan</p>
      <h1 className="mt-2 font-serif text-3xl font-bold text-primary md:text-4xl">Agenda Kegiatan</h1>
      <div className="gold-hr my-6" />
      {rows.length === 0 ? (
        <p className="text-sm text-warmgray">Belum ada agenda yang dijadwalkan.</p>
      ) : (
        <div className="space-y-4">
          {rows.map((e) => (
            <Card key={e.uuid}>
              <CardContent className="pt-5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={e.status === "open" ? "green" : "gray"}>
                    {e.status === "open" ? "Pendaftaran dibuka" : "Dijadwalkan"}
                  </Badge>
                  <span className="inline-flex items-center gap-1 text-xs text-warmgray">
                    <CalendarDays size={14} aria-hidden /> {formatDateTimeId(e.start_at)}
                    {e.end_at ? ` — ${formatDateTimeId(e.end_at)}` : ""}
                  </span>
                </div>
                <h2 className="mt-3 font-bold text-charcoal">{e.title}</h2>
                {e.location && (
                  <p className="mt-1 inline-flex items-center gap-1 text-sm text-warmgray">
                    <MapPin size={14} aria-hidden /> {e.location}
                  </p>
                )}
                {e.description && <p className="mt-3 text-sm leading-relaxed text-warmgray">{e.description}</p>}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
