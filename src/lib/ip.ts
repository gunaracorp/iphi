/**
 * Ambil IP klien di server component (tanpa NextRequest).
 */
import { headers } from "next/headers";

export async function getClientIpFromHeaders(): Promise<string> {
  const h = await headers();
  const fwd = h.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return h.get("x-real-ip") || "unknown";
}
