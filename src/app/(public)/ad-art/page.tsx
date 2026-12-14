/**
 * AD/ART & HASIL MUKTAMAR (publik).
 * Konten CMS slug "ad-art" — ringkasan Anggaran Dasar & Anggaran Rumah Tangga,
 * struktur organisasi lima tingkat, dan hasil Muktamar VIII (2026).
 */
import { CmsPage } from "@/components/site/cms-page";

export const dynamic = "force-dynamic"; // data dari DB/CMS — selalu render server-side terkini

export const metadata = {
  title: "AD/ART & Hasil Muktamar",
  description:
    "Ringkasan Anggaran Dasar dan Anggaran Rumah Tangga IPHI, struktur organisasi lima tingkat, serta hasil Muktamar VIII 2026 (PP IPHI 2026–2031).",
};

export default function AdArtPage() {
  return <CmsPage slug="ad-art" intro="AD/ART & Muktamar" />;
}
