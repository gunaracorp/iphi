"use client";

/**
 * Manajer logo resmi organisasi (CMS → Pengaturan → Data Resmi Organisasi).
 * Logo tersimpan privat; disajikan publik hanya melalui /api/public/logo.
 */
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Alert } from "@/components/ui/basic";

export function OrgLogoManager({ hasLogo }: { hasLogo: boolean }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  async function upload(file: File) {
    setBusy(true);
    setMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/organization/logo", { method: "POST", body: fd });
      const d = await res.json();
      if (!res.ok || !d.ok) throw new Error(d.error || "Gagal mengunggah.");
      setMsg({ tone: "success", text: "Logo resmi tersimpan dan langsung tampil di seluruh situs." });
      setPreview(`/api/public/logo?v=${d.fileId}`);
      router.refresh();
    } catch (err) {
      setMsg({ tone: "danger", text: err instanceof Error ? err.message : "Terjadi kesalahan." });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm("Hapus logo resmi? Situs kembali memakai placeholder sementara.")) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/organization/logo", { method: "DELETE" });
      const d = await res.json();
      if (!res.ok || !d.ok) throw new Error(d.error || "Gagal menghapus.");
      setMsg({ tone: "success", text: "Logo resmi dihapus. Placeholder dipakai kembali." });
      setPreview(null);
      router.refresh();
    } catch (err) {
      setMsg({ tone: "danger", text: err instanceof Error ? err.message : "Terjadi kesalahan." });
    } finally {
      setBusy(false);
    }
  }

  const src = preview ?? (hasLogo ? "/api/public/logo" : null);

  return (
    <div className="space-y-3">
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <div className="flex flex-wrap items-center gap-4">
        <span className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-2xl border border-black/10 bg-cream">
          {src ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt="Logo resmi organisasi" className="h-full w-full object-contain" />
          ) : (
            <span className="text-[10px] font-bold uppercase tracking-widest text-warmgray">Belum ada</span>
          )}
        </span>
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={busy} onClick={() => fileRef.current?.click()}>
              {hasLogo ? "Ganti Logo" : "Unggah Logo Resmi"}
            </Button>
            {hasLogo && (
              <Button size="sm" variant="danger" disabled={busy} onClick={remove}>
                Hapus Logo
              </Button>
            )}
          </div>
          <p className="max-w-md text-[11px] leading-relaxed text-warmgray">
            Gunakan logo resmi hasil pengesahan pengurus (PNG transparan disarankan, maks 5 MB).
            File otomatis diubah ke PNG maks 512px dan metadata dibuang. Logo tampil di header,
            footer, dan seluruh halaman setelah disimpan.
          </p>
        </div>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept=".png,.jpg,.jpeg,.webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) upload(f);
          e.target.value = "";
        }}
      />
    </div>
  );
}
