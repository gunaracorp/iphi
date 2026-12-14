"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LogOut } from "lucide-react";

export function LogoutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      onClick={async () => {
        setBusy(true);
        await fetch("/api/auth/logout", { method: "POST" });
        router.replace("/");
        router.refresh();
      }}
      disabled={busy}
      className="grid h-10 w-10 place-items-center rounded-xl text-warmgray transition-colors hover:bg-red-50 hover:text-red-700"
      aria-label="Keluar dari akun"
      title="Keluar"
    >
      <LogOut size={18} aria-hidden />
    </button>
  );
}
