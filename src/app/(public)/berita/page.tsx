/**
 * BERITA — daftar artikel publikasi (CMS).
 */
import Link from "next/link";
import { getDb } from "@/lib/db";
import { Card, CardContent, Badge } from "@/components/ui/basic";
import { formatDateId } from "@/lib/utils";

export const metadata = { title: "Berita & Publikasi" };
export const dynamic = "force-dynamic";

const CAT_LABEL: Record<string, string> = {
  berita: "Berita",
  artikel: "Artikel",
  siaran_pers: "Siaran Pers",
};

export default function BeritaPage() {
  const rows = getDb()
    .prepare(
      `SELECT slug, title, excerpt, category, published_at FROM news_articles
        WHERE is_published = 1 ORDER BY published_at DESC LIMIT 50`
    )
    .all() as Array<{ slug: string; title: string; excerpt: string; category: string; published_at: string }>;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <p className="text-xs font-bold uppercase tracking-widest text-gold">Media IPHI</p>
      <h1 className="mt-2 font-serif text-3xl font-bold text-primary md:text-4xl">Berita &amp; Publikasi</h1>
      <div className="gold-hr my-6" />
      {rows.length === 0 ? (
        <p className="text-sm text-warmgray">Belum ada berita yang dipublikasikan.</p>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {rows.map((n) => (
            <Link key={n.slug} href={`/berita/${n.slug}`} className="group">
              <Card className="h-full transition-all group-hover:-translate-y-0.5 group-hover:shadow-lift">
                <CardContent className="pt-5">
                  <div className="flex items-center justify-between">
                    <Badge tone="gold">{CAT_LABEL[n.category] ?? n.category}</Badge>
                    <span className="text-xs text-warmgray">{formatDateId(n.published_at)}</span>
                  </div>
                  <h2 className="mt-3 font-bold leading-snug text-charcoal group-hover:text-primary">{n.title}</h2>
                  <p className="mt-2 line-clamp-3 text-sm text-warmgray">{n.excerpt}</p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
