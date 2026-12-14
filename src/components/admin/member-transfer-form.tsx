"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Select, Input, Label, Alert } from "@/components/ui/basic";
import { ArrowRightLeft } from "lucide-react";

export function MemberTransferForm({
  memberId,
  currentOrgId,
  units,
}: {
  memberId: number;
  currentOrgId: number;
  units: Array<{ id: number; label: string }>;
}) {
  const router = useRouter();
  const [target, setTarget] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!target) return;
        setBusy(true);
        setError("");
        setMsg("");
        try {
          const res = await fetch(`/api/admin/members/${memberId}/transfer`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ targetOrgUnitId: Number(target), note }),
          });
          const d = await res.json();
          if (!res.ok || !d.ok) throw new Error(d.error || "Gagal memindahkan.");
          setMsg("Anggota berhasil dipindahkan — nomor anggota tidak berubah.");
          setNote("");
          setTarget("");
          router.refresh();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
        } finally {
          setBusy(false);
        }
      }}
    >
      {error && <Alert tone="danger">{error}</Alert>}
      {msg && <Alert tone="success">{msg}</Alert>}
      <div>
        <Label htmlFor="tr-target">Unit Tujuan</Label>
        <Select id="tr-target" value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value="">— Pilih unit —</option>
          {units
            .filter((u) => u.id !== currentOrgId)
            .map((u) => (
              <option key={u.id} value={u.id}>{u.label}</option>
            ))}
        </Select>
      </div>
      <div>
        <Label htmlFor="tr-note">Catatan (opsional)</Label>
        <Input id="tr-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Contoh: Mengikuti wilayah domisili baru" />
      </div>
      <Button type="submit" size="sm" disabled={busy || !target}>
        <ArrowRightLeft size={14} aria-hidden /> {busy ? "Memproses..." : "Pindahkan"}
      </Button>
    </form>
  );
}
