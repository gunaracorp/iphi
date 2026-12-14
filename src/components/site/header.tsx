"use client";

/**
 * Header website publik — responsif, navigasi jelas, CTA pendaftaran.
 */
import Link from "next/link";
import { useState } from "react";
import { IphiLogo } from "@/components/site/logo";
import { Menu, X } from "lucide-react";

const NAV = [
  { href: "/", label: "Beranda" },
  { href: "/profil", label: "Profil" },
  { href: "/pengurus", label: "Pengurus" },
  { href: "/ad-art", label: "AD/ART" },
  { href: "/berita", label: "Berita" },
  { href: "/agenda", label: "Agenda" },
  { href: "/verifikasi", label: "Verifikasi KTA" },
  { href: "/kontak", label: "Kontak" },
];

export function SiteHeader({ logoUrl = null }: { logoUrl?: string | null }) {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-black/5 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <Link href="/" aria-label="Beranda IPHI">
          <IphiLogo logoUrl={logoUrl} />
        </Link>
        <nav aria-label="Navigasi utama" className="hidden items-center gap-1 lg:flex">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className="rounded-lg px-3 py-2 text-sm font-semibold text-charcoal/80 transition-colors hover:bg-emerald-soft hover:text-primary"
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          <Link
            href="/login"
            className="rounded-xl px-4 py-2.5 text-sm font-semibold text-primary transition-colors hover:bg-emerald-soft"
          >
            Masuk
          </Link>
          <Link
            href="/daftar"
            className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-dark"
          >
            Daftar Anggota
          </Link>
        </div>
        <button
          className="grid h-10 w-10 place-items-center rounded-xl text-primary hover:bg-emerald-soft lg:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={open ? "Tutup menu" : "Buka menu"}
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>
      {open && (
        <nav aria-label="Navigasi seluler" className="border-t border-black/5 bg-white px-4 pb-4 lg:hidden">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              onClick={() => setOpen(false)}
              className="block rounded-lg px-3 py-3 text-sm font-semibold text-charcoal hover:bg-emerald-soft"
            >
              {n.label}
            </Link>
          ))}
          <div className="mt-3 flex gap-2">
            <Link href="/login" onClick={() => setOpen(false)} className="flex-1 rounded-xl border border-primary/25 px-4 py-3 text-center text-sm font-semibold text-primary">
              Masuk
            </Link>
            <Link href="/daftar" onClick={() => setOpen(false)} className="flex-1 rounded-xl bg-primary px-4 py-3 text-center text-sm font-semibold text-white">
              Daftar Anggota
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
