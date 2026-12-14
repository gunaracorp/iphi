import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { getSetting } from "@/lib/settings";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  // Logo resmi dari CMS (aset publik via /api/public/logo) — placeholder
  // dipakai otomatis bila pengurus pusat belum mengunggah logo.
  const logoFileId = getSetting("org_logo_file_id", "");
  const logoUrl = logoFileId ? `/api/public/logo?v=${logoFileId}` : null;
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader logoUrl={logoUrl} />
      <main className="flex-1">{children}</main>
      <SiteFooter logoUrl={logoUrl} />
    </div>
  );
}
