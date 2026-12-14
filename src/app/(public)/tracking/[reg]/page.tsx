/**
 * TRACKING PERMOHONAN — nomor registrasi dipublikasikan saat submit.
 * Hanya menampilkan status + catatan umum (tanpa data pribadi sensitif).
 */
import { getApplicationByRegNumber } from "@/features/membership";
import { StatusBadge } from "@/components/ui/basic";
import { formatDateId } from "@/lib/utils";

export const metadata = { title: "Status Permohonan", robots: { index: false } };
export const dynamic = "force-dynamic";

const STEPS = [
  { key: "submitted", label: "Terkirim" },
  { key: "under_review", label: "Diperiksa" },
  { key: "approved", label: "Disetujui" },
  { key: "card_issued", label: "KTA Diterbitkan" },
];

function stepIndex(status: string): number {
  switch (status) {
    case "draft":
    case "submitted":
      return 0;
    case "under_review":
    case "need_correction":
      return 1;
    case "approved":
      return 2;
    case "card_issued":
      return 3;
    default:
      return -1;
  }
}

export default async function TrackingPage({ params }: { params: Promise<{ reg: string }> }) {
  const { reg } = await params;
  const app = getApplicationByRegNumber(decodeURIComponent(reg).toUpperCase());

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <p className="text-xs font-bold uppercase tracking-widest text-gold">Layanan Pendaftaran</p>
      <h1 className="mt-2 font-serif text-3xl font-bold text-primary">Status Permohonan Keanggotaan</h1>
      <div className="gold-hr my-6" />

      {!app ? (
        <div className="premium-card p-6 text-center">
          <p className="text-sm text-warmgray">
            Permohonan dengan nomor <strong>{decodeURIComponent(reg)}</strong> tidak ditemukan.
            Periksa kembali nomor registrasi Anda.
          </p>
        </div>
      ) : (
        <div className="premium-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs text-warmgray">Nomor Registrasi</p>
              <p className="font-mono text-lg font-bold text-charcoal">{app.registrationNumber}</p>
            </div>
            <StatusBadge status={app.status} kind="app" />
          </div>

          {app.status === "rejected" ? (
            <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">
              <strong>Permohonan tidak disetujui.</strong>
              {app.reviewNotes && <p className="mt-2 leading-relaxed">{app.reviewNotes}</p>}
              <p className="mt-3">Silakan hubungi sekretariat unit organisasi Anda untuk informasi lebih lanjut.</p>
            </div>
          ) : app.status === "need_correction" ? (
            <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
              <strong>Permohonan memerlukan koreksi.</strong>
              {app.reviewNotes && <p className="mt-2 leading-relaxed">{app.reviewNotes}</p>}
              <p className="mt-3">
                Silakan datang ke sekretariat unit organisasi atau hubungi operator untuk membantu koreksi data Anda.
              </p>
            </div>
          ) : (
            <ol className="mt-8 space-y-0" aria-label="Progres permohonan">
              {STEPS.map((s, i) => {
                const idx = stepIndex(app.status);
                const done = idx >= i;
                const current = idx === i;
                return (
                  <li key={s.key} className="relative flex gap-4 pb-8 last:pb-0">
                    {i < STEPS.length - 1 && (
                      <span
                        aria-hidden
                        className={`absolute left-[11px] top-7 h-full w-0.5 ${done ? "bg-primary" : "bg-black/10"}`}
                      />
                    )}
                    <span
                      className={`z-10 grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 text-[11px] font-bold ${
                        done ? "border-primary bg-primary text-white" : "border-black/15 bg-white text-warmgray"
                      } ${current ? "ring-4 ring-gold/30" : ""}`}
                    >
                      {done ? "✓" : i + 1}
                    </span>
                    <div>
                      <p className={`text-sm font-bold ${done ? "text-charcoal" : "text-warmgray"}`}>{s.label}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}

          <p className="mt-6 text-xs text-warmgray">
            Dikirim: {formatDateId(app.submittedAt)} — Status terakhir diperbarui mengikuti pemeriksaan pengurus berwenang.
          </p>
        </div>
      )}
    </div>
  );
}
