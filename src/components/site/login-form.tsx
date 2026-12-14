"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Input, Label, Alert } from "@/components/ui/basic";

export function LoginForm() {
  const [state, setState] = useState<"idle" | "sending">("idle");
  const [error, setError] = useState("");
  const router = useRouter();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setState("sending");
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: String(form.get("identifier") || ""),
          password: String(form.get("password") || ""),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Login gagal.");
      // Pengarah sesuai peran
      router.replace(data.redirect || "/portal");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
      setState("idle");
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error && <Alert tone="danger">{error}</Alert>}
      <div>
        <Label htmlFor="lg-id">Email atau Nomor HP</Label>
        <Input
          id="lg-id"
          name="identifier"
          required
          autoComplete="username"
          placeholder="nama@email.com atau 08xxxxxxxxxx"
        />
      </div>
      <div>
        <Label htmlFor="lg-pw">Password</Label>
        <Input id="lg-pw" name="password" type="password" required autoComplete="current-password" placeholder="••••••••" />
      </div>
      <Button type="submit" className="w-full" size="lg" disabled={state === "sending"}>
        {state === "sending" ? "Memproses..." : "Masuk"}
      </Button>
      <p className="text-center text-xs text-warmgray">
        Sesi dilindungi. Percobaan login berulang akan mengunci akun sementara.
      </p>
    </form>
  );
}
