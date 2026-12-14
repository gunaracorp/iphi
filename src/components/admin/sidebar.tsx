"use client";

/**
 * Sidebar admin — navigasi disesuaikan permission (server mengirim daftar menu).
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IphiLogo } from "@/components/site/logo";
import {
  LayoutDashboard, ClipboardCheck, Users, Landmark, Newspaper, Settings, ScrollText, X, ExternalLink, Network,
  Wallet, CalendarCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface NavItem {
  href: string;
  label: string;
  icon: string;
}

const ICONS: Record<string, typeof LayoutDashboard> = {
  dashboard: LayoutDashboard,
  applications: ClipboardCheck,
  members: Users,
  org: Landmark,
  officers: Network,
  finance: Wallet,
  events: CalendarCheck,
  news: Newspaper,
  settings: Settings,
  audit: ScrollText,
};

export function AdminSidebar({
  roleNames,
  logoUrl = null,
  permissions = [],
}: {
  roleNames: string[];
  logoUrl?: string | null;
  permissions?: string[];
}) {
  const pathname = usePathname();

  const allItems: Array<{ href: string; label: string; icon: keyof typeof ICONS; permission?: string }> = [
    { href: "/admin", label: "Dashboard", icon: "dashboard", permission: "dashboard.view" },
    { href: "/admin/permohonan", label: "Permohonan Anggota", icon: "applications", permission: "application.view" },
    { href: "/admin/anggota", label: "Data Anggota", icon: "members", permission: "member.view" },
    { href: "/admin/organisasi", label: "Struktur Organisasi", icon: "org", permission: "org.view" },
    { href: "/admin/pengurus", label: "Pengurus & SK", icon: "officers", permission: "org.view" },
    { href: "/admin/keuangan", label: "Keuangan & Iuran", icon: "finance", permission: "finance.view" },
    { href: "/admin/kegiatan", label: "Kegiatan & QR Check-in", icon: "events", permission: "event.view" },
    { href: "/admin/berita", label: "Berita & Pengumuman", icon: "news", permission: "news.view" },
    { href: "/admin/halaman", label: "Halaman Statis (CMS)", icon: "news", permission: "news.view" },
    { href: "/admin/audit", label: "Jejak Audit", icon: "audit", permission: "audit.view" },
    { href: "/admin/pengaturan", label: "Pengaturan Sistem", icon: "settings", permission: "settings.manage" },
  ];
  // Menu hanya tampil bila pengguna memiliki permission terkait
  const items = allItems.filter((i) => !i.permission || permissions.includes(i.permission));

  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-black/5 bg-white lg:flex">
      <div className="border-b border-black/5 px-5 py-4">
        <Link href="/admin"><IphiLogo logoUrl={logoUrl} /></Link>
        <p className="mt-2 text-[10px] font-bold uppercase tracking-widest text-gold">Command Center</p>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Menu admin">
        {items.map((item) => {
          const Icon = ICONS[item.icon];
          const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors",
                active ? "bg-primary text-white shadow-card" : "text-charcoal/75 hover:bg-emerald-soft hover:text-primary"
              )}
              aria-current={active ? "page" : undefined}
            >
              <Icon size={17} aria-hidden /> {item.label}
            </Link>
          );
        })}
        <Link
          href="/"
          className="mt-2 flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-warmgray hover:bg-emerald-soft hover:text-primary"
        >
          <ExternalLink size={16} aria-hidden /> Situs Publik
        </Link>
      </nav>
      <div className="border-t border-black/5 px-5 py-4">
        <p className="text-[10px] font-bold uppercase tracking-widest text-warmgray">Peran Anda</p>
        <ul className="mt-1.5 space-y-0.5">
          {roleNames.slice(0, 3).map((r) => (
            <li key={r} className="truncate text-xs font-semibold text-charcoal/70">{r}</li>
          ))}
        </ul>
      </div>
    </aside>
  );
}

export function AdminMobileNav({ items }: { items: Array<{ href: string; label: string }> }) {
  const pathname = usePathname();
  return (
    <nav className="flex gap-2 overflow-x-auto border-b border-black/5 bg-white px-4 py-3 lg:hidden" aria-label="Menu admin seluler">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={cn(
            "whitespace-nowrap rounded-full px-4 py-2 text-xs font-bold",
            pathname.startsWith(item.href) || (item.href === "/admin" && pathname === "/admin")
              ? "bg-primary text-white"
              : "bg-black/5 text-charcoal/70"
          )}
        >
          {item.label}
        </Link>
      ))}
      <X size={16} className="hidden" aria-hidden />
    </nav>
  );
}
