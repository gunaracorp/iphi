/**
 * API HALAMAN STATIS (CMS) — profil, sejarah, visi-misi, FAQ, kebijakan privasi,
 * ketentuan penggunaan. GET: daftar (Permission: news.view). PUT: perbarui (Permission: news.manage).
 * Slug dilindungi — tidak bisa dibuat/hapus lewat API agar rute publik tetap utuh.
 */
import { NextRequest } from "next/server";
import { getDb, now } from "@/lib/db";
import { checkSameOrigin, jsonError, jsonOk, GuardError, requireAuth } from "@/lib/api-guard";
import { writeAudit } from "@/lib/audit";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req, "news.view");
    const db = getDb();
    const rows = db
      .prepare("SELECT id, slug, title, body, is_published, updated_at FROM content_pages ORDER BY id")
      .all() as Array<{ id: number; slug: string; title: string; body: string; is_published: number; updated_at: string | null }>;
    const pages = rows.map((p) => ({
      id: Number(p.id),
      slug: p.slug,
      title: p.title,
      body: p.body,
      is_published: Number(p.is_published) === 1,
      updated_at: p.updated_at ?? "",
    }));
    return jsonOk({ pages });
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    console.error("[api/admin/pages GET]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}

export async function PUT(req: NextRequest) {
  try {
    if (!checkSameOrigin(req)) return jsonError(403, "Permintaan tidak sah (origin).");
    const { ctx } = await requireAuth(req, "news.manage");

    const body = (await req.json().catch(() => ({}))) as {
      id?: number;
      title?: string;
      body?: string;
      isPublished?: boolean;
    };
    const id = Number(body.id);
    const title = String(body.title ?? "").trim();
    const content = String(body.body ?? "").trim();
    const isPublished = body.isPublished === true;

    if (!Number.isInteger(id) || id <= 0) return jsonError(400, "Halaman tidak dikenal.");
    if (title.length < 3 || title.length > 150) return jsonError(400, "Judul harus 3-150 karakter.");
    if (content.length < 20) return jsonError(400, "Isi halaman minimal 20 karakter.");

    const db = getDb();
    const existing = db
      .prepare("SELECT id, slug FROM content_pages WHERE id = ?")
      .get(id) as { id: number; slug: string } | undefined;
    if (!existing) return jsonError(404, "Halaman tidak ditemukan.");

    db.prepare("UPDATE content_pages SET title = ?, body = ?, is_published = ?, updated_at = ? WHERE id = ?").run(
      title,
      content,
      isPublished ? 1 : 0,
      now(),
      id
    );

    writeAudit({
      actorUserId: ctx.user.id,
      actorLabel: ctx.user.fullName,
      action: "cms.page_update",
      entityType: "content_page",
      entityId: existing.slug,
      ip: req.headers.get("x-forwarded-for") ?? null,
      metadata: { isPublished },
    });

    return jsonOk({ id, slug: existing.slug, published: isPublished });
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    console.error("[api/admin/pages PUT]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}
