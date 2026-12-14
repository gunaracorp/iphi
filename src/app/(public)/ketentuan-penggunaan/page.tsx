import { CmsPage } from "@/components/site/cms-page";

export const dynamic = "force-dynamic"; // data dari DB/CMS — selalu render server-side terkini

export const metadata = { title: "Ketentuan Penggunaan" };

export default function KetentuanPage() {
  return <CmsPage slug="ketentuan-penggunaan" intro="Legal" />;
}
