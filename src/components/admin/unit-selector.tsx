"use client";

/** Pemilih unit organisasi — memperbarui parameter ?unit=<id>. */
import { useRouter } from "next/navigation";
import { Select } from "@/components/ui/basic";

export function UnitSelector({
  units,
  selectedId,
}: {
  units: Array<{ id: number; label: string }>;
  selectedId: number;
}) {
  const router = useRouter();
  return (
    <Select
      aria-label="Pilih unit organisasi"
      value={String(selectedId)}
      onChange={(e) => router.push(`/admin/pengurus?unit=${e.target.value}`)}
      className="max-w-xl"
    >
      {units.map((u) => (
        <option key={u.id} value={u.id}>{u.label}</option>
      ))}
    </Select>
  );
}
