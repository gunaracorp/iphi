/**
 * API daftar unit organisasi yang bisa dipilih saat pendaftaran (ranting/cabang aktif).
 * Publik (dibutuhkan wizard), tanpa data pribadi.
 */
import { jsonOk } from "@/lib/api-guard";
import { getRegisterableUnits } from "@/features/organization";

export function GET() {
  const units = getRegisterableUnits().map((u) => ({
    id: u.id,
    code: u.code,
    name: u.name,
    level: u.level,
    levelLabel: u.levelLabel,
  }));
  return jsonOk({ units });
}
