/**
 * Halaman 404 profesional.
 */
import Link from "next/link";
import { IphiLogo } from "@/components/site/logo";

export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center bg-primary-deep px-4">
      <div className="text-center">
        <IphiLogo light className="justify-center" />
        <p className="mt-8 font-serif text-6xl font-bold text-gold">404</p>
        <h1 className="mt-2 font-serif text-xl font-bold text-white">Halaman Tidak Ditemukan</h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-white/70">
          Halaman yang Anda tuju tidak tersedia atau telah dipindahkan.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/" className="rounded-xl bg-gold px-5 py-3 text-sm font-bold text-primary-deep hover:bg-gold-light">
            Kembali ke Beranda
          </Link>
          <Link href="/kontak" className="rounded-xl border border-white/25 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10">
            Hubungi Bantuan
          </Link>
        </div>
      </div>
    </div>
  );
}
