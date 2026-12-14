"use client";

import { useState } from "react";
import { Button, Input, Label, Alert } from "@/components/ui/basic";

export function ChangePasswordForm() {
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setState("sending");
    setError("");
    try {
      const res = await fetch("/api/portal/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: String(form.get("current") || ""),
          newPassword: String(form.get("next") || ""),
        }),
      });
      const d = await res.json();
      if (!res.ok || !d.ok) throw new Error(d.error || "Gagal mengganti password.");
      setState("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
      setState("idle");
    }
  }

  if (state === "done") {
    return <Alert tone="success" title="Password berhasil diganti">Gunakan password baru pada login berikutnya.</Alert>;
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      {error && <Alert tone="danger">{error}</Alert>}
      <div>
        <Label htmlFor="cp-cur">Password Saat Ini</Label>
        <Input id="cp-cur" name="current" type="password" required autoComplete="current-password" />
      </div>
      <div>
        <Label htmlFor="cp-new">Password Baru (min. 8 karakter)</Label>
        <Input id="cp-new" name="next" type="password" required minLength={8} autoComplete="new-password" />
      </div>
      <Button type="submit" disabled={state === "sending"}>
        {state === "sending" ? "Menyimpan..." : "Ganti Password"}
      </Button>
    </form>
  );
}
