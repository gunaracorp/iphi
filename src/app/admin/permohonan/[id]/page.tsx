/**
 * DETAIL PERMOHONAN + AKSI WORKFLOW.
 * Aksi: mulai periksa, minta koreksi, tolak, setujui (→ nomor nasional + KTA otomatis).
 * Otorisasi penuh di API; tombol hanya mengirim permintaan.
 */
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getAuthContext, hasPermission } from "@/lib/rbac";
import { getApplicationById, findPotentialDuplicates } from "@/features/membership";
import { getOrgChain } from "@/features/organization";
import { StatusBadge, Card, CardContent, Badge } from "@/components/ui/basic";
import { ApplicationActions } from "@/components/admin/application-actions";
import { formatDateId } from "@/lib/utils";
import { AlertTriangle } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function ApplicationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  const { id } = await params;
  const appId = Number(id);
  if (!Number.isInteger(appId)) notFound();

  const app = getApplicationById(appId);
  if (!app) notFound();
  // Scope check — data di luar kewenangan tidak boleh terlihat
  if (ctx.scope !== "all" && !ctx.scope.includes(app.orgUnitId)) {
    notFound();
  }

  const canReview = hasPermission(ctx, "application.review");
  const canCorrection = hasPermission(ctx, "application.correction");
  const canReject = hasPermission(ctx, "application.reject");
  const canApprove = hasPermission(ctx, "application.approve");
  const canViewPhoto = hasPermission(ctx, "photo.view");

  const dupFlags = ["submitted", "under_review", "need_correction"].includes(app.status)
    ? findPotentialDuplicates(app.fullName, app.phoneNormalized, app.orgUnitId)
    : [];
  const chain = getOrgChain(app.orgUnitId);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/admin/permohonan" className="text-xs font-semibold text-primary hover:underline">← Daftar permohonan</Link>
          <h1 className="mt-1 font-serif text-2xl font-bold text-primary">{app.fullName}</h1>
          <p className="font-mono text-sm text-warmgray">{app.registrationNumber}</p>
        </div>
        <StatusBadge status={app.status} kind="app" />
      </div>

      {dupFlags.length > 0 && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4">
          <p className="flex items-center gap-2 font-bold text-amber-900">
            <AlertTriangle size={16} aria-hidden /> Indikasi duplikasi — PERIKSA MANUAL ({dupFlags.length})
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-6 text-sm text-amber-900">
            {dupFlags.map((d, i) => (
              <li key={i}>
                {d.kind === "telepon" ? "Nomor HP sama dengan:" : `Nama mirip (${Math.round((d.similarity ?? 0) * 100)}%):`}{" "}
                <strong>{d.ref}</strong>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-amber-800">
            Jangan menggabungkan data otomatis — verifikasi ke orang yang bersangkutan.
          </p>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardContent className="pt-5">
            <h2 className="font-bold text-charcoal">Data Pemohon</h2>
            <dl className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2">
              <Field label="Nama Lengkap" value={app.fullName} />
              <Field label="Jenis Kelamin" value={app.gender === "L" ? "Laki-laki" : app.gender === "P" ? "Perempuan" : "—"} />
              <Field label="Nomor HP" value={app.phoneNormalized} mono />
              <Field label="Email" value={app.email ?? "—"} />
              <Field label="Alamat" value={app.addressText ?? "—"} />
              <Field label="Jenis Keanggotaan" value={app.membershipTypeName} />
              <Field label="Sumber Pendaftaran" value={app.source === "mandiri" ? "Mandiri (online)" : app.source === "operator" ? "Oleh operator" : "Kolektif"} />
              <Field label="Dikirim" value={formatDateId(app.submittedAt)} />
            </dl>
            <div className="mt-4 rounded-xl bg-cream px-4 py-3">
              <p className="text-xs font-bold uppercase tracking-wide text-warmgray">Rantai Unit Organisasi</p>
              <p className="mt-1 text-sm font-semibold text-charcoal">
                {chain.map((c) => c.name).join(" → ")}
              </p>
            </div>
            {app.reviewNotes && (
              <div className="mt-4 rounded-xl border border-black/10 bg-white px-4 py-3">
                <p className="text-xs font-bold uppercase tracking-wide text-warmgray">Catatan Pemeriksa</p>
                <p className="mt-1 text-sm text-charcoal">{app.reviewNotes}</p>
              </div>
            )}
            <p className="mt-4 text-xs text-warmgray">
              Pernyataan keanggotaan &amp; persetujuan privasi tercatat dengan jejak waktu pada saat submit.
            </p>
          </CardContent>
        </Card>

        <div className="space-y-5">
          {app.photoFileId && canViewPhoto ? (
            <Card>
              <CardContent className="pt-5 text-center">
                <h2 className="text-left font-bold text-charcoal">Foto Pemohon</h2>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/files/${app.photoFileId}`}
                  alt={`Foto ${app.fullName}`}
                  className="mx-auto mt-3 w-40 rounded-2xl border border-black/10"
                />
                <p className="mt-2 text-[11px] text-warmgray">
                  Akses foto terbatas sesuai kebijakan privasi.
                </p>
              </CardContent>
            </Card>
          ) : app.photoFileId && !canViewPhoto ? (
            <Card><CardContent className="pt-5"><p className="text-sm text-warmgray">Foto ada, namun Anda tidak berwenang melihatnya.</p></CardContent></Card>
          ) : (
            <Card><CardContent className="pt-5"><p className="text-sm text-warmgray">Pemohon belum mengunggah foto.</p></CardContent></Card>
          )}

          <Card>
            <CardContent className="pt-5">
              <h2 className="font-bold text-charcoal">Aksi Workflow</h2>
              {app.status === "card_issued" ? (
                <p className="mt-2 text-sm text-emerald-700">
                  Selesai — KTA telah diterbitkan.{" "}
                  {app.userId && <Link href="/admin/anggota" className="font-semibold underline">Lihat anggota</Link>}
                </p>
              ) : app.status === "rejected" ? (
                <p className="mt-2 text-sm text-warmgray">Permohonan telah ditolak.</p>
              ) : (
                <ApplicationActions
                  appId={app.id}
                  status={app.status}
                  canReview={canReview}
                  canCorrection={canCorrection}
                  canReject={canReject}
                  canApprove={canApprove}
                />
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-xs font-bold uppercase tracking-wide text-warmgray">{label}</dt>
      <dd className={`mt-0.5 text-sm font-semibold text-charcoal break-words ${mono ? "font-mono" : ""}`}>{value}</dd>
    </div>
  );
}

