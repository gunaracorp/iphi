/**
 * MANAJEMEN BERITA (CMS) — daftar + buat/publikasikan artikel nyata.
 */
import { redirect } from "next/navigation";
import { getAuthContext, hasPermission } from "@/lib/rbac";
import { getDb } from "@/lib/db";
import { Card, CardContent, Badge } from "@/components/ui/basic";
import { NewsForm } from "@/components/admin/news-form";
import { formatDateTimeId } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Berita & Pengumuman" };

export default async function AdminBeritaPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  if (!hasPermission(ctx, "news.manage")) {
    return <Card><CardContent className="pt-6"><p className="text-sm text-warmgray">Anda tidak memiliki izin mengelola berita.</p></CardContent></Card>;
  }

  const rows = getDb()
    .prepare("SELECT slug, title, category, is_published, published_at, views FROM news_articles ORDER BY created_at DESC LIMIT 30")
    .all() as Array<{ slug: string; title: string; category: string; is_published: number; published_at: string | null; views: number }>;

  return (
    <div className="space-y-5">
      <h1 className="font-serif text-2xl font-bold text-primary">Berita &amp; Pengumuman</h1>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardContent className="pt-5">
            <h2 className="font-bold text-charcoal">Tulis Artikel Baru</h2>
            <div className="mt-3">
              <NewsForm />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <h2 className="font-bold text-charcoal">Artikel Terakhir</h2>
            <ul className="mt-3 divide-y divide-black/5">
              {rows.map((a) => (
                <li key={a.slug} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-charcoal">{a.title}</p>
                    <p className="text-xs text-warmgray">
                      {a.category} · {a.is_published ? `Terbit ${formatDateTimeId(a.published_at)}` : "Draf"} · {a.views} dibaca
                    </p>
                  </div>
                  {a.is_published ? <Badge tone="green">Publik</Badge> : <Badge tone="gray">Draf</Badge>}
                </li>
              ))}
              {rows.length === 0 && <li className="py-6 text-center text-sm text-warmgray">Belum ada artikel.</li>}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
