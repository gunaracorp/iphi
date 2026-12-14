"use client";

/**
 * Form bantuan publik → POST /api/contact → tiket helpdesk nyata.
 */
import { useState } from "react";
import { Button, Input, Label, Select, Textarea, Alert } from "@/components/ui/basic";

export function ContactForm() {
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [error, setError] = useState("");
  const [ticketNumber, setTicketNumber] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setState("sending");
    setError("");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: String(form.get("name") || ""),
          phone: String(form.get("phone") || ""),
          email: String(form.get("email") || ""),
          category: String(form.get("category") || "pertanyaan"),
          subject: String(form.get("subject") || ""),
          body: String(form.get("body") || ""),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Gagal mengirim tiket.");
      setTicketNumber(data.ticketNumber);
      setState("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
      setState("error");
    }
  }

  if (state === "done") {
    return (
      <Alert tone="success" title="Tiket berhasil dibuat">
        Nomor tiket Anda: <strong>{ticketNumber}</strong>. Simpan nomor ini sebagai referensi.
        Tim helpdesk akan menghubungi Anda melalui kontak yang dicantumkan.
      </Alert>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {state === "error" && <Alert tone="danger">{error}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="cf-name">Nama Lengkap *</Label>
          <Input id="cf-name" name="name" required minLength={3} maxLength={100} placeholder="Nama sesuai KTP" />
        </div>
        <div>
          <Label htmlFor="cf-phone">Nomor HP Aktif *</Label>
          <Input id="cf-phone" name="phone" required inputMode="tel" placeholder="08xxxxxxxxxx" />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="cf-email">Email (opsional)</Label>
          <Input id="cf-email" name="email" type="email" placeholder="nama@email.com" />
        </div>
        <div>
          <Label htmlFor="cf-cat">Kategori *</Label>
          <Select id="cf-cat" name="category" defaultValue="pertanyaan">
            <option value="akun">Bantuan Akun</option>
            <option value="kta">KTA Bermasalah</option>
            <option value="perubahan_data">Perubahan Identitas</option>
            <option value="iuran">Iuran &amp; Pembayaran</option>
            <option value="pertanyaan">Pertanyaan Umum</option>
            <option value="lainnya">Lainnya</option>
          </Select>
        </div>
      </div>
      <div>
        <Label htmlFor="cf-subject">Subjek *</Label>
        <Input id="cf-subject" name="subject" required minLength={5} maxLength={150} placeholder="Ringkasan masalah" />
      </div>
      <div>
        <Label htmlFor="cf-body">Penjelasan *</Label>
        <Textarea id="cf-body" name="body" required minLength={10} maxLength={4000} rows={5} placeholder="Jelaskan kendala Anda" />
      </div>
      <Button type="submit" disabled={state === "sending"}>
        {state === "sending" ? "Mengirim..." : "Kirim Tiket"}
      </Button>
    </form>
  );
}
