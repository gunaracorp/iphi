/**
 * KTA DIGITAL ANGGOTA — tampil kartu (dua sisi), unduh PDF/PNG, print.
 * QR dirender dari token terenkripsi di server; hanya pemilik yang melihat.
 */
import { redirect } from "next/navigation";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getCardByMemberId } from "@/features/cards";
import { buildCardFrontSvg, buildCardBackSvg } from "@/features/card-render";
import { StatusBadge, Alert, Button } from "@/components/ui/basic";
import { formatDateTimeId } from "@/lib/utils";
import { Download, Printer } from "lucide-react";

export const metadata = { title: "KTA Digital" };
export const dynamic = "force-dynamic";

function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

export default async function PortalKtaPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const db = getDb();
  const member = db
    .prepare("SELECT id FROM members WHERE user_id = ? AND deleted_at IS NULL ORDER BY id DESC LIMIT 1")
    .get(user.id) as { id: number } | undefined;

  if (!member) {
    return (
      <div className="mx-auto max-w-2xl">
        <Alert tone="info" title="Kartu belum tersedia">
          Anda belum memiliki KTA. KTA diterbitkan otomatis setelah permohonan keanggotaan
          disetujui pengurus berwenang.
        </Alert>
        <div className="mt-4 text-center">
          <Link href="/daftar" className="text-sm font-semibold text-primary underline">Daftar sekarang</Link>
        </div>
      </div>
    );
  }

  const card = getCardByMemberId(member.id);
  if (!card) {
    return (
      <div className="mx-auto max-w-2xl">
        <Alert tone="info" title="Kartu belum diterbitkan">
          Permohonan Anda mungkin masih dalam proses. Pantau status melalui dashboard portal.
        </Alert>
      </div>
    );
  }

  const frontSvg = await buildCardFrontSvg(card);
  const backSvg = await buildCardBackSvg(card);
  const memberUuid = card.member.uuid;
  const active = card.status === "active";

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-bold text-primary">KTA Digital</h1>
          <p className="mt-1 text-sm text-warmgray">Kartu Tanda Anggota — dapat dipindai &amp; diverifikasi publik</p>
        </div>
        <StatusBadge status={card.status} kind="card" />
      </div>

      {!active && (
        <Alert tone="warning" title="Kartu tidak aktif">
          Status kartu: {card.status}. Untuk penerbitan ulang atau pengaktifan, hubungi sekretariat
          unit organisasi Anda.
        </Alert>
      )}

      {/* Kartu depan */}
      <section aria-label="Sisi depan kartu">
        <div className="premium-card overflow-hidden p-4 md:p-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={svgToDataUri(frontSvg)} alt="Kartu Tanda Anggota sisi depan" className="w-full rounded-xl" />
        </div>
      </section>

      {/* Kartu belakang */}
      <section aria-label="Sisi belakang kartu">
        <div className="premium-card overflow-hidden p-4 md:p-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={svgToDataUri(backSvg)} alt="Kartu Tanda Anggota sisi belakang" className="w-full rounded-xl" />
        </div>
      </section>

      {/* Unduhan */}
      <div className="no-print premium-card p-5">
        <h2 className="font-bold text-charcoal">Unduh &amp; Cetak</h2>
        <p className="mt-1 text-sm text-warmgray">
          PDF print-ready ukuran kartu ID-1 (depan &amp; belakang). QR tetap dapat dipindai dari layar ponsel.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <a href={`/api/kta/pdf/${memberUuid}`} className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-dark">
            <Download size={16} aria-hidden /> Unduh PDF
          </a>
          <a href={`/api/kta/png/${memberUuid}?side=front`} className="inline-flex h-11 items-center gap-2 rounded-xl border border-primary/25 px-5 text-sm font-semibold text-primary hover:bg-emerald-soft">
            <Download size={16} aria-hidden /> PNG Depan
          </a>
          <a href={`/api/kta/png/${memberUuid}?side=back`} className="inline-flex h-11 items-center gap-2 rounded-xl border border-primary/25 px-5 text-sm font-semibold text-primary hover:bg-emerald-soft">
            <Download size={16} aria-hidden /> PNG Belakang
          </a>
          <Button
            variant="outline"
            onClick={undefined}
            type="button"
            className="cursor-default"
            title="Gunakan Ctrl+P pada halaman ini untuk mencetak"
          >
            <Printer size={16} aria-hidden /> Print (Ctrl+P)
          </Button>
        </div>
      </div>

      {/* Riwayat kartu */}
      <div className="no-print premium-card p-5">
        <h2 className="font-bold text-charcoal">Riwayat Penerbitan Kartu</h2>
        <ul className="mt-3 space-y-2">
          {card.history.map((h, i) => (
            <li key={i} className="flex items-baseline justify-between gap-3 rounded-xl bg-cream px-4 py-2.5 text-sm">
              <span className="font-semibold text-charcoal">{h.action}</span>
              <span className="text-xs text-warmgray">{h.note ?? ""} · {formatDateTimeId(h.createdAt)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-warmgray">
          Bila kartu hilang, admin dapat menerbitkan ulang tanpa mengubah nomor anggota Anda.
        </p>
      </div>
    </div>
  );
}
