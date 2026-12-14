/**
 * API berita (CMS) — buat/publikasikan artikel. Permission: news.manage.
 */
import { NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { getDb, now } from "@/lib/db";
import { checkSameOrigin, jsonError, jsonOk, GuardError, requireAuth } from "@/lib/api-guard";
import { writeAudit } from "@/lib/audit";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 80)
    .replace(/-+/g, "-");
}

export async function POST(req: NextRequest) {
  try {
    if (!checkSameOrigin(req)) return jsonError(403, "Permintaan tidak sah (origin).");
    const { ctx } = await requireAuth(req, "news.manage");

    const body = (await req.json().catch(() => ({}))) as {
      title?: string;
      excerpt?: string;
      content?: string;
      category?: string;
      publish?: boolean;
    };
    const title = String(body.title ?? "").trim();
    const excerpt = String(body.excerpt ?? "").trim().slice(0, 300);
    const content = String(body.content ?? "").trim();
    const category = ["berita", "artikel", "siaran_pers"].includes(body.category ?? "") ? body.category! : "berita";
    const publish = body.publish === true;

    if (title.length < 5 || title.length > 150) return jsonError(400, "Judul harus 5-150 karakter.");
    if (content.length < 20) return jsonError(400, "Isi artikel minimal 20 karakter.");

    const db = getDb();
    let slug = slugify(title) || `artikel-${Date.now()}`;
    let n = 1;
    while (db.prepare("SELECT 1 FROM news_articles WHERE slug = ?").get(slug)) {
      slug = `${slugify(title)}-${n++}`;
    }

    const info = db
      .prepare(
        `INSERT INTO news_articles (uuid, slug, title, excerpt, body, category, is_published, published_at, author_id, organization_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, (SELECT id FROM organizations WHERE level='pusat' LIMIT 1))`
      )
      .run(randomUUID(), slug, title, excerpt || null, content, category, publish ? 1 : 0, publish ? now() : null, ctx.user.id);

    writeAudit({
      actorUserId: ctx.user.id,
      actorLabel: ctx.user.fullName,
      action: publish ? "news.publish" : "news.create_draft",
      entityType: "news_article",
      entityId: slug,
      ip: req.headers.get("x-forwarded-for") ?? null,
    });

    return jsonOk({ id: Number(info.lastInsertRowid), slug, published: publish }, 201);
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    console.error("[api/admin/news]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}
