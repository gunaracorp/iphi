"use client";

/**
 * Formulir & aksi client modul kegiatan (Tahap 5).
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Input, Label, Select, Textarea, Alert } from "@/components/ui/basic";

export interface OrgOption {
  id: number;
  name: string;
  levelLabel: string;
}

/* ---------- Formulir kegiatan baru ---------- */
export function EventForm({ orgs }: { orgs: OrgOption[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        setBusy(true);
        setError("");
        setMsg("");
        try {
          const res = await fetch("/api/admin/events", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title: String(form.get("title") || ""),
              description: String(form.get("description") || ""),
              location: String(form.get("location") || ""),
              start_at: String(form.get("start_at") || ""),
              end_at: String(form.get("end_at") || ""),
              quota: String(form.get("quota") || ""),
              organization_id: Number(form.get("organization_id") || 0),
              is_published: form.get("is_published") === "on",
            }),
          });
          const d = await res.json();
          if (!res.ok || !d.ok) throw new Error(d.error || "Gagal menyimpan kegiatan.");
          setMsg("Kegiatan tersimpan dan langsung terbuka untuk pendaftaran.");
          (e.target as HTMLFormElement).reset();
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
        <Label htmlFor="ev-title">Judul kegiatan *</Label>
        <Input id="ev-title" name="title" required minLength={5} maxLength={150} placeholder="Silaturahmi & Kajian Daerah" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="ev-unit">Unit penyelenggara *</Label>
          <Select id="ev-unit" name="organization_id" required defaultValue={orgs[0]?.id ?? ""}>
            {orgs.map((o) => (
              <option key={o.id} value={o.id}>
                {o.levelLabel} — {o.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="ev-location">Lokasi</Label>
          <Input id="ev-location" name="location" maxLength={150} placeholder="Kantor wilayah / masjid" />
        </div>
        <div>
          <Label htmlFor="ev-start">Mulai *</Label>
          <Input id="ev-start" name="start_at" type="datetime-local" required />
        </div>
        <div>
          <Label htmlFor="ev-end">Selesai</Label>
          <Input id="ev-end" name="end_at" type="datetime-local" />
        </div>
        <div>
          <Label htmlFor="ev-quota">Kuota peserta</Label>
          <Input id="ev-quota" name="quota" type="number" min={1} placeholder="Kosong = tanpa batas" />
        </div>
        <div className="flex items-end">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-charcoal">
            <input type="checkbox" name="is_published" defaultChecked className="h-4 w-4 accent-[#0b5138]" />
            Tampilkan di agenda publik
          </label>
        </div>
      </div>
      <div>
        <Label htmlFor="ev-desc">Deskripsi</Label>
        <Textarea id="ev-desc" name="description" rows={3} maxLength={1000} />
      </div>
      <Button type="submit" disabled={busy}>{busy ? "Menyimpan..." : "Simpan Kegiatan"}</Button>
    </form>
  );
}

/* ---------- Aksi status kegiatan (halaman detail) ---------- */
const STATUS_ACTIONS: Array<{ action: string; label: string; className: string }> = [
  { action: "buka", label: "Buka Pendaftaran", className: "bg-primary text-white hover:bg-primary-dark" },
  { action: "tutup", label: "Tutup Pendaftaran", className: "bg-charcoal/80 text-white hover:bg-charcoal" },
  { action: "selesai", label: "Tandai Selesai", className: "bg-primary text-white hover:bg-primary-dark" },
  { action: "batal", label: "Batalkan", className: "bg-red-700 text-white hover:bg-red-800" },
  { action: "publikasikan", label: "Publikasikan", className: "bg-gold text-primary-deep hover:bg-gold-light" },
  { action: "unpublish", label: "Sembunyikan", className: "border border-black/10 bg-white text-charcoal hover:bg-black/5" },
];

export function EventStatusActions({
  uuid,
  status,
  isPublished,
}: {
  uuid: string;
  status: string;
  isPublished: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const enabled: Record<string, boolean> = {
    buka: ["planned", "closed"].includes(status),
    tutup: ["planned", "open"].includes(status),
    selesai: !["done", "cancelled"].includes(status),
    batal: status !== "done",
    publikasikan: !isPublished,
    unpublish: isPublished,
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {error && <Alert tone="danger">{error}</Alert>}
      {STATUS_ACTIONS.filter((a) => enabled[a.action]).map((a) => (
        <button
          key={a.action}
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError("");
            try {
              const res = await fetch(`/api/admin/events/${uuid}/action`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: a.action }),
              });
              const d = await res.json();
              if (!res.ok || !d.ok) throw new Error(d.error || "Gagal memproses aksi.");
              router.refresh();
            } catch (err) {
              setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
            } finally {
              setBusy(false);
            }
          }}
          className={`rounded-xl px-3.5 py-2 text-xs font-bold disabled:opacity-50 ${a.className}`}
        >
          {a.label}
        </button>
      ))}
    </div>
  );
}
