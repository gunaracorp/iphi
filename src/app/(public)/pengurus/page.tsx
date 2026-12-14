/**
 * PENGURUS & STRUKTUR ORGANISASI (publik — Modul 1 #5-6).
 * Menampilkan pohon unit organisasi aktif + susunan pengurus aktif,
 * masa bakti, dan nomor SK. Dokumen SK TIDAK dipublikasikan (internal).
 */
import Link from "next/link";
import { getPublicOrgStructure, type PublicOrgUnit } from "@/features/organization";
import { getSetting } from "@/lib/settings";
import { formatDateId } from "@/lib/utils";
import { Users, FileText, CalendarRange } from "lucide-react";

export const metadata = {
  title: "Pengurus & Struktur Organisasi",
  description: "Susunan pengurus pusat dan daerah Ikatan Persaudaraan Haji Indonesia.",
};
export const dynamic = "force-dynamic";

const LEVEL_STYLE: Record<string, string> = {
  pusat: "bg-primary text-white",
  wilayah: "bg-gold-soft text-[#7a6410]",
  daerah: "bg-emerald-soft text-primary",
  cabang: "bg-emerald-soft text-primary",
  ranting: "bg-black/5 text-charcoal/70",
};

function OfficerList({ unit }: { unit: PublicOrgUnit }) {
  if (unit.officers.length === 0) return null;
  return (
    <ul className="mt-3 space-y-1.5">
      {unit.officers.map((o, i) => (
        <li key={i} className="flex flex-wrap items-baseline gap-x-2 text-sm">
          <span className="font-semibold text-charcoal">{o.position}:</span>
          <span className="text-charcoal/80">{o.name}</span>
          {o.skNumber && (
            <span className="inline-flex items-center gap-1 text-[11px] text-warmgray">
              <FileText size={12} aria-hidden /> SK {o.skNumber}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

function UnitView({ unit, depth = 0 }: { unit: PublicOrgUnit; depth?: number }) {
  return (
    <li>
      <div className={`rounded-2xl bg-white/80 px-4 py-3 shadow-card ${depth > 0 ? "border-l-4 border-emerald-soft" : ""}`}>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-lg px-2 py-1 text-[10px] font-bold uppercase tracking-wide ${LEVEL_STYLE[unit.level] ?? "bg-black/5"}`}>
            {unit.levelLabel}
          </span>
          <span className="font-bold text-charcoal">{unit.name}</span>
          <span className="font-mono text-[11px] text-warmgray">{unit.code}</span>
        </div>
        {(unit.skNumber || unit.tenureStart) && (
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 text-[11px] text-warmgray">
            {unit.skNumber && <span>SK pembentukan: {unit.skNumber}{unit.skDate ? ` (${formatDateId(unit.skDate)})` : ""}</span>}
            {unit.tenureStart && (
              <span className="inline-flex items-center gap-1">
                <CalendarRange size={12} aria-hidden />
                Masa bakti {formatDateId(unit.tenureStart)} s.d. {unit.tenureEnd ? formatDateId(unit.tenureEnd) : "sekarang"}
              </span>
            )}
          </p>
        )}
        <OfficerList unit={unit} />
      </div>
      {unit.children.length > 0 && (
        <ul className="mt-2 space-y-2 border-l-2 border-emerald-soft pl-4">
          {unit.children.map((c) => (
            <UnitView key={c.id} unit={c} depth={depth + 1} />
          ))}
        </ul>
      )}
    </li>
  );
}

export default function PengurusPage() {
  const structure = getPublicOrgStructure();
  const orgName = getSetting("org_name_official", "") || "Ikatan Persaudaraan Haji Indonesia";
  const totalOfficers = countOfficers(structure);
  const totalUnits = countUnits(structure);

  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <p className="text-xs font-bold uppercase tracking-widest text-gold">Organisasi</p>
      <h1 className="mt-2 font-serif text-3xl font-bold text-primary md:text-4xl">Pengurus &amp; Struktur Organisasi</h1>
      <p className="mt-4 max-w-3xl leading-relaxed text-warmgray">
        Susunan pengurus {orgName} dari pengurus pusat hingga ranting, lengkap dengan nomor SK
        pengangkatan dan masa bakti sesuai keputusan organisasi. Data diperbarui langsung oleh
        pengurus berwenang melalui sistem.
      </p>
      <div className="gold-hr my-6" />

      {structure.length === 0 ? (
        <p className="text-sm text-warmgray">Struktur organisasi belum dipublikasikan.</p>
      ) : (
        <>
          <p className="mb-4 flex items-center gap-2 text-sm text-warmgray">
            <Users size={16} aria-hidden />
            {totalUnits} unit organisasi aktif · {totalOfficers} pengurus terdata
          </p>
          <ul className="space-y-3">
            {structure.map((u) => (
              <UnitView key={u.id} unit={u} />
            ))}
          </ul>
        </>
      )}

      <div className="premium-card mt-8 p-5">
        <h2 className="font-bold text-charcoal">Butuh menghubungi pengurus?</h2>
        <p className="mt-1 text-sm leading-relaxed text-warmgray">
          Kontak resmi sekretariat tersedia pada halaman{" "}
          <Link href="/kontak" className="font-semibold text-primary underline underline-offset-2">Kontak &amp; Bantuan</Link>.
          Nomor telepon dan email resmi diumumkan oleh pengurus pusat.
        </p>
      </div>
    </div>
  );
}

function countOfficers(units: PublicOrgUnit[]): number {
  return units.reduce((sum, u) => sum + u.officers.length + countOfficers(u.children), 0);
}
function countUnits(units: PublicOrgUnit[]): number {
  return units.reduce((sum, u) => sum + 1 + countUnits(u.children), 0);
}
