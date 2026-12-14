import { CmsPage } from "@/components/site/cms-page";

export const dynamic = "force-dynamic"; // data dari DB/CMS — selalu render server-side terkini

export const metadata = { title: "Profil IPHI" };

export default function ProfilPage() {
  return <CmsPage slug="profil" intro="Tentang Kami" />;
}
