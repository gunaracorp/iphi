/**
 * LAYOUT ADMIN — wajib login + memiliki setidaknya satu permission admin.
 * Otorisasi diperiksa di server untuk SETIAP halaman di bawah /admin.
 */
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getAuthContext } from "@/lib/rbac";
import { getSetting } from "@/lib/settings";
import { AdminSidebar, AdminMobileNav } from "@/components/admin/sidebar";
import { LogoutButton } from "@/components/site/logout-button";
import { ShieldCheck } from "lucide-react";

export const metadata = { title: "Admin — SIPHI" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const logoFileId = getSetting("org_logo_file_id", "");
  const logoUrl = logoFileId ? `/api/public/logo?v=${logoFileId}` : null;
  const ctx = await getAuthContext();
  // Pengguna tanpa permission admin apa pun tidak boleh masuk area admin
  if (!ctx || ctx.permissions.length === 0) {
    return (
      <div className="grid min-h-screen place-items-center bg-cream px-4">
        <div className="premium-card max-w-md p-8 text-center">
          <ShieldCheck className="mx-auto text-primary" size={40} aria-hidden />
          <h1 className="mt-4 font-serif text-xl font-bold text-primary">Akses Ditolak</h1>
          <p className="mt-2 text-sm leading-relaxed text-warmgray">
            Akun Anda tidak memiliki kewenangan admin. Gunakan Portal Anggota, atau hubungi
            pengurus pusat bila Anda adalah pengurus organisasi.
          </p>
          <Link href="/portal" className="mt-5 inline-flex rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white">
            Ke Portal Anggota
          </Link>
        </div>
      </div>
    );
  }

  // Menu seluler mengikuti permission yang sama dengan sidebar
  const allMobileItems: Array<{ href: string; label: string; permission?: string }> = [
    { href: "/admin", label: "Dashboard", permission: "dashboard.view" },
    { href: "/admin/permohonan", label: "Permohonan", permission: "application.view" },
    { href: "/admin/anggota", label: "Anggota", permission: "member.view" },
    { href: "/admin/organisasi", label: "Organisasi", permission: "org.view" },
    { href: "/admin/pengurus", label: "Pengurus & SK", permission: "org.view" },
    { href: "/admin/keuangan", label: "Keuangan", permission: "finance.view" },
    { href: "/admin/kegiatan", label: "Kegiatan", permission: "event.view" },
    { href: "/admin/berita", label: "Berita", permission: "news.view" },
    { href: "/admin/audit", label: "Audit", permission: "audit.view" },
    { href: "/admin/pengaturan", label: "Pengaturan", permission: "settings.manage" },
  ];
  const mobileItems = allMobileItems.filter(
    (i) => !i.permission || (ctx && ctx.permissions.includes(i.permission))
  );

  return (
    <div className="flex min-h-screen bg-cream">
      <AdminSidebar roleNames={ctx.roles.map((r) => r.name)} logoUrl={logoUrl} permissions={ctx.permissions} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-black/5 bg-white px-5">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-charcoal">
              Selamat bertugas, {user.fullName}
            </p>
            <p className="text-xs text-warmgray">
              {ctx.scope === "all"
                ? "Scope: Nasional (seluruh unit organisasi)"
                : `Scope: ${ctx.scope.length} unit organisasi di bawah kewenangan Anda`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/portal" className="rounded-xl px-3 py-2 text-sm font-semibold text-primary hover:bg-emerald-soft">
              Portal Anggota
            </Link>
            <LogoutButton />
          </div>
        </header>
        <AdminMobileNav items={mobileItems} />
        <main className="min-w-0 flex-1 p-5">{children}</main>
      </div>
    </div>
  );
}
