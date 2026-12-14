/**
 * BERANDA — hero premium, statistik nyata dari database, program, berita.
 */
import Link from "next/link";
import { getDb } from "@/lib/db";
import { getSetting } from "@/lib/settings";
import { Badge, Card, CardContent } from "@/components/ui/basic";
import { formatNumber, formatDateId } from "@/lib/utils";
import { ArrowRight, BadgeCheck, Users, Landmark, QrCode, ShieldCheck, HeartHandshake, CalendarDays } from "lucide-react";

export const dynamic = "force-dynamic";

export default function BerandaPage() {
  const db = getDb();
  const statsPublic = getSetting("site_statistics_public", "1") === "1";

  // Statistik AGREGAT dari database nyata (tanpa data pribadi)
  const memberAktif = (db
    .prepare("SELECT count(*) c FROM members WHERE deleted_at IS NULL AND status='aktif'")
    .get() as { c: number }).c;
  const ktaAktif = (db
    .prepare("SELECT count(*) c FROM membership_cards WHERE status='active'")
    .get() as { c: number }).c;
  const unitCounts = db
    .prepare(
      `SELECT level, count(*) c FROM organizations WHERE is_active=1 AND deleted_at IS NULL GROUP BY level`
    )
    .all() as Array<{ level: string; c: number }>;
  const wilayah = unitCounts.find((u) => u.level === "wilayah")?.c ?? 0;
  const daerah = unitCounts.find((u) => u.level === "daerah")?.c ?? 0;
  const cabangRanting =
    (unitCounts.find((u) => u.level === "cabang")?.c ?? 0) +
    (unitCounts.find((u) => u.level === "ranting")?.c ?? 0);

  const news = db
    .prepare(
      `SELECT slug, title, excerpt, published_at FROM news_articles
        WHERE is_published=1 ORDER BY published_at DESC LIMIT 3`
    )
    .all() as Array<{ slug: string; title: string; excerpt: string; published_at: string }>;

  const agenda = db
    .prepare(
      `SELECT uuid, title, location, start_at FROM events
        WHERE is_published=1 AND status IN ('planned','open') ORDER BY start_at ASC LIMIT 3`
    )
    .all() as Array<{ uuid: string; title: string; location: string; start_at: string }>;

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden bg-primary-deep text-white">
        <div
          aria-hidden
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 30%, #c6a32755 0, transparent 40%), radial-gradient(circle at 80% 70%, #146b4a66 0, transparent 45%)",
          }}
        />
        <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-20 md:py-28">
          <div className="max-w-2xl">
            <Badge tone="gold" className="mb-5">
              Berdiri 22 Maret 1990 — Jakarta
            </Badge>
            <h1 className="font-serif text-4xl font-bold leading-tight md:text-5xl">
              Satu Identitas, Satu Data, <span className="text-gold-light">Satu Persaudaraan.</span>
            </h1>
            <p className="mt-5 text-base leading-relaxed text-white/80 md:text-lg">
              SIPHI membawa keanggotaan Ikatan Persaudaraan Haji Indonesia ke era digital:
              pendaftaran mudah, KTA digital dengan QR terverifikasi, dan satu database
              anggota nasional — dari pusat sampai ranting.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/daftar"
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-gold px-6 font-bold text-primary-deep shadow-lift transition-all hover:bg-gold-light"
              >
                Daftar Anggota <ArrowRight size={18} />
              </Link>
              <Link
                href="/verifikasi"
                className="inline-flex h-12 items-center gap-2 rounded-xl border border-white/25 px-6 font-semibold text-white transition-colors hover:bg-white/10"
              >
                <QrCode size={18} /> Verifikasi KTA
              </Link>
            </div>
            <p className="mt-4 text-xs text-white/60">
              Butuh bantuan pendaftaran? Operator unit organisasi dapat membantu Anda.
            </p>
          </div>

          {/* Statistik agregat terverifikasi */}
          {statsPublic && (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {[
                { icon: Users, label: "Anggota Aktif", value: formatNumber(memberAktif) },
                { icon: BadgeCheck, label: "KTA Aktif", value: formatNumber(ktaAktif) },
                { icon: Landmark, label: "Wilayah & Daerah", value: formatNumber(wilayah + daerah) },
                { icon: ShieldCheck, label: "Cabang & Ranting", value: formatNumber(cabangRanting) },
              ].map((s) => (
                <div key={s.label} className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur">
                  <s.icon size={20} className="text-gold" aria-hidden />
                  <p className="mt-3 font-serif text-2xl font-bold md:text-3xl">{s.value}</p>
                  <p className="mt-1 text-xs text-white/70">{s.label}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* PILLAR PROGRAM */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="section-title text-center">Program Utama Persaudaraan</h2>
        <p className="mx-auto mt-3 max-w-2xl text-center text-sm text-warmgray">
          Menjaga kemabruran haji, memberdayakan potensi haji, dan mengembangkan dakwah bilhal
          demi kemaslahatan umat dan bangsa.
        </p>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {[
            {
              icon: BadgeCheck,
              title: "Keanggotaan Digital",
              desc: "Nomor anggota nasional unik dan KTA digital otomatis setelah persetujuan pengurus berwenang.",
            },
            {
              icon: HeartHandshake,
              title: "Pelayanan Sosial & Dakwah",
              desc: "Santunan, bantuan kemanusiaan, bakti sosial, dan program dakwah bilhal bagi masyarakat.",
            },
            {
              icon: CalendarDays,
              title: "Silaturahmi & Kegiatan",
              desc: "Agenda kegiatan berjenjang dengan pendaftaran dan kehadiran digital via QR.",
            },
          ].map((p) => (
            <Card key={p.title} className="transition-shadow hover:shadow-lift">
              <CardContent className="pt-6">
                <span className="grid h-12 w-12 place-items-center rounded-xl bg-emerald-soft text-primary">
                  <p.icon size={22} aria-hidden />
                </span>
                <h3 className="mt-4 font-bold text-charcoal">{p.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-warmgray">{p.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* AGENDA */}
      {agenda.length > 0 && (
        <section className="bg-emerald-soft/60 py-14">
          <div className="mx-auto max-w-6xl px-4">
            <div className="flex items-end justify-between">
              <h2 className="section-title">Agenda Terdekat</h2>
              <Link href="/agenda" className="text-sm font-semibold text-primary hover:underline">
                Semua agenda →
              </Link>
            </div>
            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {agenda.map((a) => (
                <Card key={a.uuid}>
                  <CardContent className="pt-5">
                    <p className="text-xs font-bold uppercase tracking-wide text-gold">
                      {formatDateId(a.start_at)}
                    </p>
                    <h3 className="mt-2 font-bold leading-snug text-charcoal">{a.title}</h3>
                    <p className="mt-1 text-sm text-warmgray">{a.location}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* BERITA */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="flex items-end justify-between">
          <h2 className="section-title">Berita &amp; Publikasi</h2>
          <Link href="/berita" className="text-sm font-semibold text-primary hover:underline">
            Semua berita →
          </Link>
        </div>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {news.map((n) => (
            <Link key={n.slug} href={`/berita/${n.slug}`} className="group">
              <Card className="h-full transition-all group-hover:-translate-y-0.5 group-hover:shadow-lift">
                <CardContent className="pt-5">
                  <p className="text-xs text-warmgray">{formatDateId(n.published_at)}</p>
                  <h3 className="mt-2 font-bold leading-snug text-charcoal group-hover:text-primary">
                    {n.title}
                  </h3>
                  <p className="mt-2 line-clamp-3 text-sm text-warmgray">{n.excerpt}</p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      {/* CTA STRUKTUR */}
      <section className="mx-auto max-w-6xl px-4 pb-20">
        <div className="rounded-3xl bg-primary px-8 py-12 text-white md:flex md:items-center md:justify-between md:px-12">
          <div className="max-w-xl">
            <h2 className="font-serif text-2xl font-bold md:text-3xl">
              Terhubung dari Pusat hingga Ranting
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-white/80">
              Pengelolaan organisasi berjenjang: Pengurus Pusat, Wilayah, Daerah, Cabang,
              dan Ranting — dengan satu database anggota nasional yang aman dan terverifikasi.
            </p>
          </div>
          <Link
            href="/daftar"
            className="mt-6 inline-flex h-12 items-center gap-2 rounded-xl bg-gold px-6 font-bold text-primary-deep shadow-lift transition-all hover:bg-gold-light md:mt-0"
          >
            Gabung Sekarang <ArrowRight size={18} />
          </Link>
        </div>
      </section>
    </>
  );
}
