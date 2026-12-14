/**
 * HALAMAN VERIFIKASI QR (Bagian D Modul 4) — target tautan QR pada KTA.
 * Layout minimal, TANPA header/footer agar cepat & fokus.
 * Hanya menampilkan informasi minimum — tanpa NIK/alamat/email/HP/tanggal lahir.
 */
import Link from "next/link";
import { verifyCardToken } from "@/features/verification";
import { getClientIpFromHeaders } from "@/lib/ip";
import { IphiLogo } from "@/components/site/logo";
import { formatDateId } from "@/lib/utils";
import { CheckCircle2, XCircle, MinusCircle, HelpCircle } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Verifikasi KTA", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function VerifyTokenPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const ip = await getClientIpFromHeaders();
  // Rate limit + verifikasi kriptografis (hash lookup)
  const result = verifyCardToken(decodeURIComponent(token), ip);

  const tone = {
    valid: "border-emerald-300 bg-emerald-soft text-primary-dark",
    tidak_aktif: "border-amber-300 bg-amber-50 text-amber-900",
    dicabut: "border-red-300 bg-red-50 text-red-900",
    tidak_ditemukan: "border-red-300 bg-red-50 text-red-900",
    rate_limited: "border-amber-300 bg-amber-50 text-amber-900",
  } as const;

  const Icon =
    result.status === "valid" ? CheckCircle2 : result.status === "tidak_aktif" ? MinusCircle : result.status === "rate_limited" ? HelpCircle : XCircle;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-primary-deep px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <IphiLogo light className="justify-center" />
          <p className="mt-3 text-xs font-semibold uppercase tracking-widest text-gold-light">
            Verifikasi Kartu Tanda Anggota
          </p>
        </div>

        <div className={`rounded-3xl border bg-white p-7 text-center shadow-lift ${""}`}>
          <div className={`mx-auto grid h-16 w-16 place-items-center rounded-full border ${tone[result.status]}`}>
            <Icon size={30} aria-hidden />
          </div>
          <p className={`mt-4 font-serif text-xl font-bold ${tone[result.status].split(" ")[2]}`}>
            {result.message.split(" — ")[0]}
          </p>
          <p className="mt-2 text-sm text-warmgray">{result.message.split(" — ").slice(1).join(" — ")}</p>

          {result.card && (
            <div className="mt-6 space-y-2.5 rounded-2xl bg-cream p-5 text-left">
              <Row label="Nama Anggota" value={result.card.memberName} />
              <Row label="Nomor Anggota" value={result.card.memberNumberMasked} />
              <Row label="Jenis Keanggotaan" value={result.card.membershipType} />
              <Row label="Unit Organisasi" value={result.card.orgUnitName} />
              <Row label="Status Kartu" value={result.card.cardStatusLabel} />
              <Row label="Diterbitkan" value={formatDateId(result.card.issuedAt)} />
              {result.card.expiresAt && <Row label="Berlaku Hingga" value={formatDateId(result.card.expiresAt)} />}
            </div>
          )}

          <p className="mt-6 text-[11px] leading-relaxed text-warmgray">
            Halaman ini hanya menampilkan informasi minimum untuk menjaga privasi anggota.
            Data pribadi lengkap tidak pernah ditampilkan melalui verifikasi publik.
          </p>
        </div>

        <p className="mt-6 text-center text-xs text-white/60">
          © {new Date().getFullYear()} Ikatan Persaudaraan Haji Indonesia —{" "}
          <Link href="/" className="underline hover:text-gold-light">
            Situs resmi
          </Link>
        </p>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-sm">
      <span className="shrink-0 text-warmgray">{label}</span>
      <span className="text-right font-semibold text-charcoal">{value}</span>
    </div>
  );
}
