"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Input, Label, Select, Textarea, Alert } from "@/components/ui/basic";

export function NewsForm() {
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
          const res = await fetch("/api/admin/news", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title: String(form.get("title") || ""),
              excerpt: String(form.get("excerpt") || ""),
              content: String(form.get("content") || ""),
              category: String(form.get("category") || "berita"),
              publish: form.get("publish") === "on",
            }),
          });
          const d = await res.json();
          if (!res.ok || !d.ok) throw new Error(d.error || "Gagal menyimpan artikel.");
          setMsg(d.published ? "Artikel diterbitkan di situs publik." : "Draf artikel disimpan.");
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
        <Label htmlFor="nw-title">Judul *</Label>
        <Input id="nw-title" name="title" required minLength={5} maxLength={150} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="nw-cat">Kategori</Label>
          <Select id="nw-cat" name="category" defaultValue="berita">
            <option value="berita">Berita</option>
            <option value="artikel">Artikel</option>
            <option value="siaran_pers">Siaran Pers</option>
          </Select>
        </div>
        <div className="flex items-end">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-charcoal">
            <input type="checkbox" name="publish" className="h-4 w-4 accent-[#0b5138]" />
            Terbitkan sekarang
          </label>
        </div>
      </div>
      <div>
        <Label htmlFor="nw-ex">Ringkasan</Label>
        <Input id="nw-ex" name="excerpt" maxLength={300} placeholder="1-2 kalimat untuk daftar berita" />
      </div>
      <div>
        <Label htmlFor="nw-body">Isi * (dukung ## judul, **tebal**, daftar bernomor)</Label>
        <Textarea id="nw-body" name="content" required rows={8} minLength={20} />
      </div>
      <Button type="submit" disabled={busy}>{busy ? "Menyimpan..." : "Simpan Artikel"}</Button>
    </form>
  );
}
