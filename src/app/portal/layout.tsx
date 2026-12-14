/**
 * LAYOUT PORTAL ANGGOTA — semua halaman di sini WAJIB login (server check).
 */
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getSetting } from "@/lib/settings";
import { getDb } from "@/lib/db";
import { IphiLogo } from "@/components/site/logo";
import { LogoutButton } from "@/components/site/logout-button";
import { Bell, Home, IdCard, UserRound, LayoutDashboard, Wallet, CalendarDays } from "lucide-react";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  // Logo resmi: unggahan CMS bila ada, selain itu fallback logo tersemat
  // (lihat /api/public/logo) — portal selalu tampil dengan logo resmi.
  const logoFileId = getSetting("org_logo_file_id", "");
  const logoUrl = `/api/public/logo?v=${logoFileId || "resmi"}`;
  const unread = (getDb()
    .prepare("SELECT count(*) c FROM notifications WHERE user_id = ? AND is_read = 0")
    .get(user.id) as { c: number }).c;

  return (
    <div className="flex min-h-screen flex-col bg-cream">
      <header className="sticky top-0 z-40 border-b border-black/5 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <Link href="/portal" aria-label="Portal anggota">
            <IphiLogo logoUrl={logoUrl} />
          </Link>
          <nav aria-label="Menu portal" className="hidden items-center gap-1 md:flex">
            <PortalTab href="/portal" icon={Home} label="Beranda Portal" />
            <PortalTab href="/portal/kta" icon={IdCard} label="KTA Digital" />
            <PortalTab href="/portal/iuran" icon={Wallet} label="Iuran" />
            <PortalTab href="/portal/kegiatan" icon={CalendarDays} label="Kegiatan" />
            <PortalTab href="/portal/profil" icon={UserRound} label="Profil" />
          </nav>
          <div className="flex items-center gap-2">
            <span className="relative grid h-10 w-10 place-items-center rounded-xl text-warmgray hover:bg-emerald-soft" aria-label={`${unread} notifikasi belum dibaca`}>
              <Bell size={18} aria-hidden />
              {unread > 0 && (
                <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-[10px] font-bold text-primary-deep">
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </span>
            <div className="hidden text-right sm:block">
              <p className="text-sm font-bold leading-tight text-charcoal">{user.fullName}</p>
              <p className="text-[11px] text-warmgray">Anggota</p>
            </div>
            <LogoutButton />
          </div>
        </div>
        <nav aria-label="Menu portal seluler" className="flex border-t border-black/5 md:hidden">
          <PortalTabMobile href="/portal" icon={Home} label="Portal" />
          <PortalTabMobile href="/portal/kta" icon={IdCard} label="KTA" />
          <PortalTabMobile href="/portal/iuran" icon={Wallet} label="Iuran" />
          <PortalTabMobile href="/portal/kegiatan" icon={CalendarDays} label="Kegiatan" />
          <PortalTabMobile href="/portal/profil" icon={UserRound} label="Profil" />
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
      <footer className="border-t border-black/5 bg-white py-4">
        <p className="text-center text-xs text-warmgray">
          SIPHI — IPHI Digital Ecosystem · Haji Mabrur Sepanjang Hayat
        </p>
      </footer>
    </div>
  );
}

function PortalTab({ href, icon: Icon, label }: { href: string; icon: typeof Home; label: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-charcoal/80 transition-colors hover:bg-emerald-soft hover:text-primary">
      <Icon size={16} aria-hidden /> {label}
    </Link>
  );
}

function PortalTabMobile({ href, icon: Icon, label }: { href: string; icon: typeof Home; label: string }) {
  return (
    <Link href={href} className="flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold text-charcoal/80 hover:text-primary">
      <Icon size={18} aria-hidden /> {label}
    </Link>
  );
}

export function _unusedDashboardIcon() {
  return <LayoutDashboard size={16} />;
}
