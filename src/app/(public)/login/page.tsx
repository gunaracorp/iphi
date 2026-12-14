/**
 * LOGIN — untuk anggota dan pengurus (satu pintu).
 * Dilindungi rate limit per IP + penguncian akun bertahap.
 */
import { LoginForm } from "@/components/site/login-form";
import { IphiLogo } from "@/components/site/logo";

export const dynamic = "force-dynamic"; // data dari DB/CMS — selalu render server-side terkini

export const metadata = { title: "Masuk", robots: { index: false, follow: false } };

export default function LoginPage() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-primary-deep px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <IphiLogo light className="justify-center" />
          <h1 className="mt-4 font-serif text-2xl font-bold text-white">Masuk ke Akun Anda</h1>
          <p className="mt-1.5 text-sm text-white/70">Portal Anggota &amp; Pengurus IPHI</p>
        </div>
        <div className="rounded-3xl bg-white p-7 shadow-lift">
          <LoginForm />
        </div>
        <p className="mt-6 text-center text-xs leading-relaxed text-white/60">
          Belum punya akun?{" "}
          <a href="/daftar" className="font-semibold text-gold-light underline">
            Daftar menjadi anggota
          </a>
          <br />
          Lupa password? Hubungi sekretariat unit organisasi Anda.
        </p>
      </div>
    </div>
  );
}
