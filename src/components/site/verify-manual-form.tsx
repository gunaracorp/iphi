"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Input } from "@/components/ui/basic";
import { Search } from "lucide-react";

export function VerifyManualForm() {
  const [token, setToken] = useState("");
  const router = useRouter();

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const t = token.trim();
        if (t.length < 20) return;
        router.push(`/verify/${encodeURIComponent(t)}`);
      }}
      className="flex flex-col gap-3 sm:flex-row"
    >
      <Input
        value={token}
        onChange={(e) => setToken(e.target.value)}
        placeholder="Tempel kode verifikasi di sini"
        aria-label="Kode verifikasi KTA"
        autoComplete="off"
        spellCheck={false}
      />
      <Button type="submit" className="shrink-0" disabled={token.trim().length < 20}>
        <Search size={16} /> Periksa
      </Button>
    </form>
  );
}
