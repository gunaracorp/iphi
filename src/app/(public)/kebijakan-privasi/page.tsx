import { CmsPage } from "@/components/site/cms-page";

export const dynamic = "force-dynamic"; // data dari DB/CMS — selalu render server-side terkini

export const metadata = { title: "Kebijakan Privasi" };

export default function KebijakanPrivasiPage() {
  return <CmsPage slug="kebijakan-privasi" intro="Perlindungan Data" />;
}
