/**
 * HALAMAN PENDAFTARAN ANGGOTA — wizard 7 tahap (Bagian J).
 */
import { RegistrationWizard } from "@/components/site/registration-wizard";

export const dynamic = "force-dynamic"; // data dari DB/CMS — selalu render server-side terkini

export const metadata = {
  title: "Pendaftaran Anggota",
  description: "Daftar menjadi anggota Ikatan Persaudaraan Haji Indonesia melalui portal digital resmi.",
};

export default function DaftarPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-xs font-bold uppercase tracking-widest text-gold">Keanggotaan Digital</p>
        <h1 className="mt-2 font-serif text-3xl font-bold text-primary md:text-4xl">Pendaftaran Anggota IPHI</h1>
        <p className="mt-3 text-sm leading-relaxed text-warmgray">
          Sederhana dan berbantuan — cocok untuk anggota senior. Butuh bantuan?
          Operator unit organisasi dapat mendaftarkan Anda.
        </p>
        <div className="gold-hr my-6" />
      </div>
      <RegistrationWizard />
    </div>
  );
}
