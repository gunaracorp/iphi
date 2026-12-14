import { CmsPage } from "@/components/site/cms-page";

export const dynamic = "force-dynamic"; // data dari DB/CMS — selalu render server-side terkini

export const metadata = { title: "Sejarah Organisasi" };

export default function SejarahPage() {
  return <CmsPage slug="sejarah" intro="Sejarah" />;
}
