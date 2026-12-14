import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Lora } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const lora = Lora({
  subsets: ["latin"],
  variable: "--font-lora",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || "http://localhost:3000"),
  title: {
    default: "IPHI — Ikatan Persaudaraan Haji Indonesia",
    template: "%s | IPHI Digital",
  },
  description:
    "SIPHI — Sistem Informasi dan Keanggotaan Ikatan Persaudaraan Haji Indonesia. Satu identitas, satu data, satu persaudaraan — Haji Mabrur Sepanjang Hayat.",
  keywords: ["IPHI", "haji", "alumni haji", "persaudaraan haji", "KTA", "kartu anggota"],
  openGraph: {
    title: "IPHI — Ikatan Persaudaraan Haji Indonesia",
    description: "Satu identitas, satu data, satu persaudaraan — Haji Mabrur Sepanjang Hayat.",
    type: "website",
    locale: "id_ID",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#0b5138",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${jakarta.variable} ${lora.variable}`}>
      <body>{children}</body>
    </html>
  );
}
