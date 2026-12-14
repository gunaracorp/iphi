/**
 * INFO VERIFIKASI KTA — edukasi cara memverifikasi + form token manual.
 */
import Link from "next/link";
import { VerifyManualForm } from "@/components/site/verify-manual-form";
import { ShieldCheck, QrCode, Lock } from "lucide-react";

export const dynamic = "force-dynamic"; // data dari DB/CMS — selalu render server-side terkini

export const metadata = {
  title: "Verifikasi KTA",
  description: "Verifikasi keaslian Kartu Tanda Anggota IPHI melalui QR code atau kode verifikasi.",
};

export default function VerifikasiPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <p className="text-xs font-bold uppercase tracking-widest text-gold">Layanan Publik</p>
      <h1 className="mt-2 font-serif text-3xl font-bold text-primary md:text-4xl">Verifikasi Kartu Tanda Anggota</h1>
      <div className="gold-hr my-6" />

      <div className="grid gap-5 md:grid-cols-3">
        {[
          {
            icon: QrCode,
            title: "1. Pindai QR",
            desc: "Pindai QR code yang tertera pada KTA digital atau KTA cetak menggunakan kamera ponsel.",
          },
          {
            icon: ShieldCheck,
            title: "2. Buka Situs Resmi",
            desc: "QR mengarah ke halaman verifikasi pada domain resmi IPHI. Periksa alamat situs sebelum mempercayai hasil.",
          },
          {
            icon: Lock,
            title: "3. Lihat Status",
            desc: "Halaman verifikasi hanya menampilkan informasi minimum — tanpa data pribadi sensitif.",
          },
        ].map((s) => (
          <div key={s.title} className="premium-card p-5">
            <s.icon size={22} className="text-primary" aria-hidden />
            <h2 className="mt-3 font-bold text-charcoal">{s.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-warmgray">{s.desc}</p>
          </div>
        ))}
      </div>

      <div className="premium-card mt-10 p-6">
        <h2 className="font-bold text-charcoal">Verifikasi Manual</h2>
        <p className="mt-1 text-sm text-warmgray">
          Jika Anda menerima kode verifikasi (misalnya dari foto kartu), masukkan kode di bawah.
          Kode adalah deretan panjang huruf-angka pada tautan verifikasi.
        </p>
        <div className="mt-4">
          <VerifyManualForm />
        </div>
      </div>

      <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
        <strong className="font-bold">Waspada pemalsuan.</strong> Hasil verifikasi hanya sah bila diakses
        melalui situs resmi IPHI. Bila kartu tidak ditemukan atau status tidak aktif, hubungi sekretariat
        melalui halaman <Link href="/kontak" className="font-semibold underline">Kontak</Link>.
      </div>
    </div>
  );
}
