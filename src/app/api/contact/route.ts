/**
 * API KONTAK — tiket helpdesk nyata (Modul 13, subset publik).
 */
import { NextRequest } from "next/server";
import { getDb, now } from "@/lib/db";
import { checkSameOrigin, getClientIp, jsonError, jsonOk, enforceRateLimit, GuardError } from "@/lib/api-guard";
import { normalizePhone } from "@/lib/security";
import { randomUUID } from "node:crypto";

const CATEGORIES = new Set(["akun", "kta", "perubahan_data", "iuran", "pertanyaan", "lainnya"]);

export async function POST(req: NextRequest) {
  try {
    if (!checkSameOrigin(req)) return jsonError(403, "Permintaan tidak sah (origin).");
    enforceRateLimit(req, "contact", 5, 60 * 60_000);

    const body = (await req.json().catch(() => ({}))) as Record<string, string>;
    const name = String(body.name ?? "").trim();
    const phoneRaw = String(body.phone ?? "").trim();
    const email = String(body.email ?? "").trim();
    const category = CATEGORIES.has(body.category ?? "") ? body.category! : "lainnya";
    const subject = String(body.subject ?? "").trim();
    const text = String(body.body ?? "").trim();

    if (name.length < 3 || name.length > 100) return jsonError(400, "Nama tidak valid.");
    const phone = normalizePhone(phoneRaw);
    if (!phone) return jsonError(400, "Nomor HP tidak valid. Gunakan format 08xxxxxxxxxx.");
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return jsonError(400, "Email tidak valid.");
    if (subject.length < 5 || subject.length > 150) return jsonError(400, "Subjek harus 5-150 karakter.");
    if (text.length < 10 || text.length > 4000) return jsonError(400, "Penjelasan harus 10-4000 karakter.");

    const db = getDb();
    const year = new Date().getFullYear();
    const seqRow = db
      .prepare(`INSERT INTO registration_counters (year, last_seq) VALUES (?, 1)
                ON CONFLICT(year) DO UPDATE SET last_seq = last_seq + 1
                RETURNING last_seq`)
      .get(year) as { last_seq: number };
    const ticketNumber = `TGT-${year}-${String(seqRow.last_seq).padStart(6, "0")}`;

    db.prepare(
      `INSERT INTO support_tickets (uuid, ticket_number, requester_name, requester_phone, requester_email, category, subject, body)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(randomUUID(), ticketNumber, name, phone, email || null, category, subject, text);

    return jsonOk({ ticketNumber, createdAt: now() }, 201);
  } catch (err) {
    if (err instanceof GuardError) return jsonError(err.status, err.message);
    console.error("[api/contact]", err);
    return jsonError(500, "Terjadi kesalahan pada server.");
  }
}
