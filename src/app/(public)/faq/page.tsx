import { CmsPage } from "@/components/site/cms-page";

export const dynamic = "force-dynamic"; // data dari DB/CMS — selalu render server-side terkini

export const metadata = { title: "Pertanyaan Umum" };

export default function FaqPage() {
  return <CmsPage slug="faq" intro="Bantuan" />;
}
