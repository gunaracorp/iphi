import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { getSetting } from "@/lib/settings";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  // Logo resmi dari CMS (aset publik via /api/public/logo). Bila pengurus
  // pusat belum mengunggah logo, route menyajikan logo resmi tersemat
  // (baseline) — header/footer selalu tampil dengan logo resmi IPHI.
  const logoFileId = getSetting("org_logo_file_id", "");
  const logoUrl = `/api/public/logo?v=${logoFileId || "resmi"}`;
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader logoUrl={logoUrl} />
      <main className="flex-1">{children}</main>
      <SiteFooter logoUrl={logoUrl} />
    </div>
  );
}
