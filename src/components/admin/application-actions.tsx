"use client";

/**
 * Tombol aksi workflow permohonan dengan konfirmasi alasan.
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Label, Textarea, Alert } from "@/components/ui/basic";
import { CheckCircle2, PencilLine, XCircle, Search } from "lucide-react";

export function ApplicationActions({
  appId,
  status,
  canReview,
  canCorrection,
  canReject,
  canApprove,
}: {
  appId: number;
  status: string;
  canReview: boolean;
  canCorrection: boolean;
  canReject: boolean;
  canApprove: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string>("");
  const [error, setError] = useState("");
  const [notes, setNotes] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  async function act(action: string) {
    setBusy(action);
    setError("");
    setSuccessMsg("");
    try {
      const res = await fetch(`/api/admin/applications/${appId}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, notes: notes.trim() || undefined }),
      });
      const d = await res.json();
      if (!res.ok || !d.ok) throw new Error(d.error || "Aksi gagal.");
      if (action === "setujui") {
        setSuccessMsg(`Disetujui! Nomor anggota ${d.memberNumber} diterbitkan beserta KTA digital.`);
      } else {
        setSuccessMsg("Status permohonan diperbarui.");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setBusy("");
    }
  }

  const available: Array<{ action: string; label: string; icon: typeof Search; variant: "primary" | "gold" | "danger" | "outline"; needNotes: boolean }> = [];
  if (status === "submitted" && canReview) {
    available.push({ action: "mulai_periksa", label: "Mulai Periksa", icon: Search, variant: "primary", needNotes: false });
  }
  if (["submitted", "under_review"].includes(status) && canCorrection) {
    available.push({ action: "minta_koreksi", label: "Minta Koreksi", icon: PencilLine, variant: "outline", needNotes: true });
  }
  if (["submitted", "under_review", "need_correction"].includes(status) && canReject) {
    available.push({ action: "tolak", label: "Tolak", icon: XCircle, variant: "danger", needNotes: true });
  }
  if (["submitted", "under_review", "need_correction"].includes(status) && canApprove) {
    available.push({ action: "setujui", label: "Setujui & Terbitkan KTA", icon: CheckCircle2, variant: "gold", needNotes: false });
  }

  if (available.length === 0) {
    return <p className="mt-2 text-sm text-warmgray">Tidak ada aksi tersedia untuk peran Anda pada status ini.</p>;
  }

  const needNotes = (action: string) => {
    const a = available.find((x) => x.action === action);
    return Boolean(a?.needNotes);
  };

  return (
    <div className="mt-3 space-y-4">
      {error && <Alert tone="danger">{error}</Alert>}
      {successMsg && <Alert tone="success">{successMsg}</Alert>}
      <div>
        <Label htmlFor="action-notes">Catatan (wajib untuk koreksi/penolakan)</Label>
        <Textarea
          id="action-notes"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Contoh: Foto tidak jelas, mohon unggah ulang; atau alasan penolakan."
        />
      </div>
      <div className="flex flex-wrap gap-2">
        {available.map((a) => (
          <Button
            key={a.action}
            variant={a.variant}
            disabled={busy !== "" || (needNotes(a.action) && notes.trim().length < 5)}
            onClick={() => {
              if (a.needNotes && notes.trim().length < 5) return;
              if (a.action === "setujui" && !window.confirm("Setujui permohonan ini? Nomor anggota nasional dan KTA akan diterbitkan otomatis.")) return;
              if ((a.action === "tolak" || a.action === "minta_koreksi") && !window.confirm(`Lanjutkan aksi "${a.label}"?`)) return;
              void act(a.action);
            }}
          >
            <a.icon size={16} aria-hidden /> {busy === a.action ? "Memproses..." : a.label}
          </Button>
        ))}
      </div>
      <p className="text-xs text-warmgray">
        Setiap aksi tercatat pada jejak audit dengan identitas Anda.
      </p>
    </div>
  );
}
