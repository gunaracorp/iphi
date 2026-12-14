/**
 * Detail berita — SEO friendly dengan metadata dinamis.
 */
import { notFound } from "next/navigation";
import { getDb } from "@/lib/db";
import { renderMiniMarkdown } from "@/lib/markdown";
import { formatDateId } from "@/lib/utils";
import { Badge } from "@/components/ui/basic";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const row = getDb()
    .prepare("SELECT title, excerpt FROM news_articles WHERE slug = ? AND is_published = 1")
    .get(slug) as { title: string; excerpt: string } | undefined;
  if (!row) return { title: "Berita tidak ditemukan" };
  return { title: row.title, description: row.excerpt ?? undefined };
}

export default async function BeritaDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const db = getDb();
  const row = db
    .prepare(
      "SELECT title, body, excerpt, category, published_at FROM news_articles WHERE slug = ? AND is_published = 1"
    )
    .get(slug) as Record<string, string> | undefined;
  if (!row) notFound();

  db.prepare("UPDATE news_articles SET views = views + 1 WHERE slug = ?").run(slug);

  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <Badge tone="gold">{row.category === "siaran_pers" ? "Siaran Pers" : row.category === "artikel" ? "Artikel" : "Berita"}</Badge>
      <h1 className="mt-3 font-serif text-3xl font-bold leading-tight text-primary md:text-4xl">{row.title}</h1>
      <p className="mt-3 text-sm text-warmgray">{formatDateId(row.published_at)}</p>
      <div className="gold-hr my-6" />
      <div className="prose-siphi">{renderMiniMarkdown(row.body)}</div>
    </article>
  );
}
