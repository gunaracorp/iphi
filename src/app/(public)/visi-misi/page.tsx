import { CmsPage } from "@/components/site/cms-page";

export const dynamic = "force-dynamic"; // data dari DB/CMS — selalu render server-side terkini

export const metadata = { title: "Visi dan Misi" };

export default function VisiMisiPage() {
  return <CmsPage slug="visi-misi" intro="Arah Organisasi" />;
}
