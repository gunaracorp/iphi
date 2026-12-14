/**
 * Pengaturan sistem terpusat (tabel system_settings).
 * Nilai dapat diubah admin pusat tanpa menyentuh source code.
 */
import { getDb } from "@/lib/db";

const cache = new Map<string, { value: string; at: number }>();
const TTL = 15_000;

export function getSetting(key: string, fallback = ""): string {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.value;
  const row = getDb().prepare("SELECT value FROM system_settings WHERE key = ?").get(key) as
    | { value: string }
    | undefined;
  const value = row?.value ?? fallback;
  cache.set(key, { value, at: Date.now() });
  return value;
}

export function getSettingNumber(key: string, fallback: number): number {
  const v = getSetting(key, "");
  const n = Number(v);
  return v !== "" && Number.isFinite(n) ? n : fallback;
}

export function getSettingInt(key: string, fallback: number): number {
  const n = getSettingNumber(key, fallback);
  return Math.max(0, Math.floor(n));
}

export function setSetting(key: string, value: string, updatedBy: number | null): void {
  getDb()
    .prepare(
      `INSERT INTO system_settings (key, value, updated_by, updated_at) VALUES (?, ?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = datetime('now')`
    )
    .run(key, value, updatedBy);
  cache.delete(key);
}

export function invalidateSettingsCache(): void {
  cache.clear();
}
