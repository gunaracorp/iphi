/**
 * MANAJEMEN HALAMAN STATIS (CMS) — editor profil, sejarah, visi-misi, FAQ,
 * kebijakan privasi, dan ketentuan penggunaan. Permission: news.manage.
 */
import { redirect } from "next/navigation";
import { getAuthContext, hasPermission } from "@/lib/rbac";
import { getDb } from "@/lib/db";
import { Card, CardContent } from "@/components/ui/basic";
import { PageEditor, type StaticPage } from "@/components/admin/page-editor";

export const dynamic = "force-dynamic";
export const metadata = { title: "Halaman Statis (CMS)" };

export default async function AdminHalamanPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  if (!hasPermission(ctx, "news.manage")) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-sm text-warmgray">Anda tidak memiliki izin mengelola halaman statis.</p>
        </CardContent>
      </Card>
    );
  }

  const db = getDb();
  const rows = db
    .prepare("SELECT id, slug, title, body, is_published, updated_at FROM content_pages ORDER BY id")
    .all() as Array<{ id: number; slug: string; title: string; body: string; is_published: number; updated_at: string | null }>;
  const pages: StaticPage[] = rows.map((p) => ({
    id: Number(p.id),
    slug: p.slug,
    title: p.title,
    body: p.body,
    is_published: Number(p.is_published) === 1,
    updated_at: p.updated_at ?? "",
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-bold text-primary">Halaman Statis</h1>
        <p className="mt-1 text-sm text-warmgray">
          Kelola isi halaman publik: Profil, Sejarah, Visi &amp; Misi, FAQ, Kebijakan Privasi, dan Ketentuan
          Penggunaan. Perubahan langsung tayang di situs.
        </p>
      </div>
      <Card>
        <CardContent className="pt-6">
          <PageEditor pages={pages} />
        </CardContent>
      </Card>
    </div>
  );
}
