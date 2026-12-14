"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Input, Label, Textarea, Alert, Badge } from "@/components/ui/basic";

export interface StaticPage {
  id: number;
  slug: string;
  title: string;
  body: string;
  is_published: boolean;
  updated_at: string;
}

const SLUG_LABEL: Record<string, string> = {
  profil: "Profil",
  sejarah: "Sejarah",
  "visi-misi": "Visi & Misi",
  faq: "FAQ",
  "kebijakan-privasi": "Kebijakan Privasi",
  "ketentuan-penggunaan": "Ketentuan Penggunaan",
};

export function PageEditor({ pages }: { pages: StaticPage[] }) {
  const router = useRouter();
  const [activeId, setActiveId] = useState<number>(pages[0]?.id ?? 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  const active = pages.find((p) => p.id === activeId) ?? pages[0];
  if (!active) return <p className="text-sm text-warmgray">Belum ada halaman.</p>;

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    setMsg("");
    try {
      const res = await fetch("/api/admin/pages", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: active.id,
          title: String(form.get("title") || ""),
          body: String(form.get("body") || ""),
          isPublished: form.get("publish") === "on",
        }),
      });
      const d = await res.json();
      if (!res.ok || !d.ok) throw new Error(d.error || "Gagal menyimpan halaman.");
      setMsg("Halaman tersimpan" + (d.data?.published ?? d.published ? " & tayang di situs publik." : " sebagai draf."));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Pilih halaman">
        {pages.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={p.id === activeId}
            onClick={() => {
              setActiveId(p.id);
              setMsg("");
              setError("");
            }}
            className={
              p.id === activeId
                ? "rounded-full border border-emerald-brand bg-emerald-brand px-3 py-1.5 text-xs font-semibold text-white"
                : "rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-semibold text-charcoal hover:border-emerald-brand/40"
            }
          >
            {SLUG_LABEL[p.slug] ?? p.slug}
            {p.is_published ? "" : " (draf)"}
          </button>
        ))}
      </div>

      <form key={active.id} className="space-y-3" onSubmit={save}>
        {error && <Alert tone="danger">{error}</Alert>}
        {msg && <Alert tone="success">{msg}</Alert>}
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone="green">/{active.slug}</Badge>
          <span className="text-xs text-warmgray">Terakhir diubah: {active.updated_at || "belum pernah"}</span>
        </div>
        <div>
          <Label htmlFor="pg-title">Judul *</Label>
          <Input id="pg-title" name="title" defaultValue={active.title} required minLength={3} maxLength={150} />
        </div>
        <div>
          <Label htmlFor="pg-body">Isi halaman * (Markdown: ## judul, **tebal**, daftar)</Label>
          <Textarea id="pg-body" name="body" defaultValue={active.body} required rows={16} minLength={20} className="font-mono text-[13px]" />
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-charcoal">
          <input type="checkbox" name="publish" defaultChecked={active.is_published} className="h-4 w-4 accent-[#0b5138]" />
          Tayangkan di situs publik
        </label>
        <Button type="submit" disabled={busy}>{busy ? "Menyimpan..." : "Simpan Halaman"}</Button>
      </form>
    </div>
  );
}
