/**
 * Komponen halaman CMS — konten dikelola administrator tanpa source code.
 * Mendukung subset Markdown ringan (##, **, list, paragraf).
 */
import { notFound } from "next/navigation";
import { getDb } from "@/lib/db";
import { renderMiniMarkdown } from "@/lib/markdown";

export function getCmsPage(slug: string): { title: string; body: string } | null {
  const row = getDb()
    .prepare("SELECT title, body FROM content_pages WHERE slug = ? AND is_published = 1")
    .get(slug) as { title: string; body: string } | undefined;
  return row ?? null;
}

export function CmsPage({ slug, intro }: { slug: string; intro?: string }) {
  const page = getCmsPage(slug);
  if (!page) notFound();
  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <p className="text-xs font-bold uppercase tracking-widest text-gold">{intro ?? "IPHI"}</p>
      <h1 className="mt-2 font-serif text-3xl font-bold text-primary md:text-4xl">{page.title}</h1>
      <div className="gold-hr my-6" />
      <div className="prose-siphi">{renderMiniMarkdown(page.body)}</div>
    </article>
  );
}
