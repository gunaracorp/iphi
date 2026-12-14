"use client";

/**
 * Aksi kartu anggota: terbit ulang / cabut / tangguhkan / aktifkan.
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Label, Input, Alert } from "@/components/ui/basic";
import { RefreshCcw, Ban, PauseCircle, PlayCircle } from "lucide-react";

export function MemberCardActions({
  memberId,
  cardStatus,
  canIssue,
  canRevoke,
  canSuspend,
}: {
  memberId: number;
  cardStatus: string;
  canIssue: boolean;
  canRevoke: boolean;
  canSuspend: boolean;
}) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  async function act(action: string, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(action);
    setError("");
    setMsg("");
    try {
      const res = await fetch(`/api/admin/members/${memberId}/card`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason }),
      });
      const d = await res.json();
      if (!res.ok || !d.ok) throw new Error(d.error || "Aksi gagal.");
      setMsg("Aksi kartu berhasil dilakukan.");
      setReason("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="mt-4 space-y-3">
      {error && <Alert tone="danger">{error}</Alert>}
      {msg && <Alert tone="success">{msg}</Alert>}
      <div>
        <Label htmlFor="card-reason">Alasan (wajib untuk cabut/tangguhkan)</Label>
        <Input id="card-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Contoh: Kartu hilang / data perlu diperbaiki" />
      </div>
      <div className="flex flex-wrap gap-2">
        {canIssue && (
          <Button
            variant="outline"
            size="sm"
            disabled={busy !== ""}
            onClick={() => act("reissue", "Terbitkan ulang kartu? Token QR lama akan dicabut dan QR baru dibuat (nomor anggota tetap).")}
          >
            <RefreshCcw size={14} aria-hidden /> {busy === "reissue" ? "Memproses..." : "Terbitkan Ulang"}
          </Button>
        )}
        {canSuspend && cardStatus === "active" && (
          <Button variant="outline" size="sm" disabled={busy !== "" || reason.trim().length < 5} onClick={() => act("suspend")}>
            <PauseCircle size={14} aria-hidden /> {busy === "suspend" ? "..." : "Tangguhkan"}
          </Button>
        )}
        {canSuspend && cardStatus === "suspended" && (
          <Button variant="outline" size="sm" disabled={busy !== ""} onClick={() => act("activate")}>
            <PlayCircle size={14} aria-hidden /> {busy === "activate" ? "..." : "Aktifkan"}
          </Button>
        )}
        {canRevoke && cardStatus !== "revoked" && cardStatus !== "replaced" && (
          <Button variant="danger" size="sm" disabled={busy !== "" || reason.trim().length < 5} onClick={() => act("revoke", "Cabut kartu ini secara permanen?")}>
            <Ban size={14} aria-hidden /> {busy === "revoke" ? "..." : "Cabut Kartu"}
          </Button>
        )}
      </div>
    </div>
  );
}
