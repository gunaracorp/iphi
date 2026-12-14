"use client";

/**
 * Aksi portal anggota pada daftar kegiatan: daftar / batalkan.
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/basic";

export function EventPortalAction({ eventUuid, myStatus }: { eventUuid: string; myStatus: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const act = async (endpoint: "register" | "cancel") => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/portal/events/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event_uuid: eventUuid }),
      });
      const d = await res.json();
      if (!res.ok || !d.ok) throw new Error(d.error || "Gagal memproses permintaan.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setBusy(false);
    }
  };

  if (myStatus === "checked_in") {
    return <span className="rounded-xl bg-emerald-soft px-3.5 py-2 text-xs font-bold text-primary">Anda sudah hadir</span>;
  }
  if (myStatus === "registered" || myStatus === "confirmed") {
    return (
      <span className="inline-flex flex-col items-start gap-1">
        <span className="inline-flex items-center gap-2">
          <span className="rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-white">Sudah terdaftar</span>
          <button
            type="button"
            disabled={busy}
            onClick={() => act("cancel")}
            className="rounded-xl px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"
          >
            {busy ? "..." : "Batalkan"}
          </button>
        </span>
        {error && <span className="text-xs font-semibold text-red-700">{error}</span>}
      </span>
    );
  }
  if (myStatus === "cancelled") {
    return (
      <span className="inline-flex flex-col items-start gap-1">
        <span className="inline-flex items-center gap-2">
          <span className="rounded-xl bg-black/5 px-3.5 py-2 text-xs font-bold text-warmgray">Pendaftaran dibatalkan</span>
          <button
            type="button"
            disabled={busy}
            onClick={() => act("register")}
            className="rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-white hover:bg-primary-dark disabled:opacity-50"
          >
            {busy ? "..." : "Daftar Lagi"}
          </button>
        </span>
        {error && <span className="text-xs font-semibold text-red-700">{error}</span>}
      </span>
    );
  }
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        disabled={busy}
        onClick={() => act("register")}
        className="rounded-xl bg-gold px-4 py-2.5 text-xs font-bold text-primary-deep shadow-card hover:bg-gold-light disabled:opacity-50"
      >
        {busy ? "Memproses..." : "Daftar Kegiatan"}
      </button>
      {error && <Alert tone="danger">{error}</Alert>}
    </span>
  );
}
