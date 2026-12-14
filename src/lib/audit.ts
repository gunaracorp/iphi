/**
 * Audit trail — setiap aksi sensitif wajib tercatat (Bagian H.16).
 */
import { getDb, now } from "@/lib/db";

export interface AuditEntry {
  actorUserId?: number | null;
  actorLabel?: string | null;
  action: string;
  entityType?: string | null;
  entityId?: string | number | null;
  organizationId?: number | null;
  ip?: string | null;
  metadata?: Record<string, unknown> | null;
}

export function writeAudit(entry: AuditEntry): void {
  try {
    getDb()
      .prepare(
        `INSERT INTO audit_logs (actor_user_id, actor_label, action, entity_type, entity_id, organization_id, ip, metadata)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        entry.actorUserId ?? null,
        entry.actorLabel ?? null,
        entry.action,
        entry.entityType ?? null,
        entry.entityId !== undefined && entry.entityId !== null ? String(entry.entityId) : null,
        entry.organizationId ?? null,
        entry.ip ?? null,
        entry.metadata ? JSON.stringify(entry.metadata) : null
      );
  } catch (err) {
    // Audit tidak boleh mematahkan alur utama, tetapi dicatat ke log server
    console.error("[audit] gagal menulis jejak audit:", err);
  }
}
