import type { MetadataRoute } from "next";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const base =
    process.env.APP_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");
  const statics = ["", "/profil", "/sejarah", "/visi-misi", "/ad-art", "/berita", "/agenda", "/verifikasi", "/kontak", "/faq", "/kebijakan-privasi", "/ketentuan-penggunaan", "/daftar"];
  let news: Array<{ slug: string; published_at: string | null }> = [];
  try {
    news = getDb()
      .prepare("SELECT slug, published_at FROM news_articles WHERE is_published = 1")
      .all() as Array<{ slug: string; published_at: string | null }>;
  } catch { /* db belum siap */ }

  return [
    ...statics.map((p) => ({ url: `${base}${p}`, lastModified: new Date(), priority: p === "" ? 1 : 0.7 })),
    ...news.map((n) => ({ url: `${base}/berita/${n.slug}`, lastModified: n.published_at ? new Date(n.published_at.replace(" ", "T") + "Z") : new Date(), priority: 0.6 })),
  ];
}
