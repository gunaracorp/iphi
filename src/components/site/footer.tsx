/**
 * Footer informatif — identitas, tautan penting, kontak sekretariat.
 */
import Link from "next/link";
import { IphiLogo } from "@/components/site/logo";

export function SiteFooter({ logoUrl = null }: { logoUrl?: string | null }) {
  return (
    <footer className="mt-16 bg-primary-deep text-white/85">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-4">
        <div className="md:col-span-1">
          <IphiLogo light logoUrl={logoUrl} />
          <p className="mt-4 text-sm leading-relaxed text-white/70">
            Ikatan Persaudaraan Haji Indonesia — wadah persaudaraan alumni haji Indonesia.
            Haji Mabrur Sepanjang Hayat.
          </p>
        </div>
        <nav aria-label="Organisasi" className="text-sm">
          <h3 className="mb-3 font-bold uppercase tracking-wider text-gold">Organisasi</h3>
          <ul className="space-y-2">
            <li><Link href="/profil" className="hover:text-gold-light">Profil IPHI</Link></li>
            <li><Link href="/sejarah" className="hover:text-gold-light">Sejarah</Link></li>
            <li><Link href="/visi-misi" className="hover:text-gold-light">Visi &amp; Misi</Link></li>
            <li><Link href="/pengurus" className="hover:text-gold-light">Pengurus &amp; Struktur</Link></li>
            <li><Link href="/ad-art" className="hover:text-gold-light">AD/ART &amp; Muktamar</Link></li>
            <li><Link href="/agenda" className="hover:text-gold-light">Agenda Kegiatan</Link></li>
          </ul>
        </nav>
        <nav aria-label="Layanan" className="text-sm">
          <h3 className="mb-3 font-bold uppercase tracking-wider text-gold">Layanan</h3>
          <ul className="space-y-2">
            <li><Link href="/daftar" className="hover:text-gold-light">Pendaftaran Anggota</Link></li>
            <li><Link href="/verifikasi" className="hover:text-gold-light">Verifikasi KTA</Link></li>
            <li><Link href="/login" className="hover:text-gold-light">Portal Anggota</Link></li>
            <li><Link href="/kontak" className="hover:text-gold-light">Bantuan &amp; Kontak</Link></li>
          </ul>
        </nav>
        <div className="text-sm">
          <h3 className="mb-3 font-bold uppercase tracking-wider text-gold">Legalitas &amp; Privasi</h3>
          <ul className="space-y-2">
            <li><Link href="/kebijakan-privasi" className="hover:text-gold-light">Kebijakan Privasi</Link></li>
            <li><Link href="/ketentuan-penggunaan" className="hover:text-gold-light">Ketentuan Penggunaan</Link></li>
          </ul>
          <p className="mt-4 text-xs leading-relaxed text-white/60">
            Sistem melindungi data pribadi sesuai UU No. 27/2022 (PDP) dan PP No. 71/2019 (PSTE).
          </p>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-white/60 md:flex-row">
          <p>© {new Date().getFullYear()} Ikatan Persaudaraan Haji Indonesia. Hak cipta dilindungi.</p>
          <p>SIPHI — Sistem Informasi dan Keanggotaan IPHI</p>
        </div>
      </div>
    </footer>
  );
}
