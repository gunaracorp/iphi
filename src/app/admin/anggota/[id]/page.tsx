/**
 * DETAIL ANGGOTA + KELOLA KARTU (terbit ulang/cabut/tangguhkan) + pindah unit.
 * Identitas (nomor anggota) TIDAK berubah saat pindah unit.
 */
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getAuthContext, hasPermission } from "@/lib/rbac";
import { getDb } from "@/lib/db";
import { getCardByMemberId } from "@/features/cards";
import { getOrgTree } from "@/features/organization";
import { StatusBadge, Card, CardContent } from "@/components/ui/basic";
import { MemberCardActions } from "@/components/admin/member-card-actions";
import { MemberTransferForm } from "@/components/admin/member-transfer-form";
import { formatDateId, formatDateTimeId } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function MemberDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  const { id } = await params;
  const memberId = Number(id);
  if (!Number.isInteger(memberId)) notFound();

  const db = getDb();
  const member = db
    .prepare(
      `SELECT m.*, t.name AS type_name, o.name AS org_name, u.email AS user_email
        FROM members m
        JOIN membership_types t ON t.id = m.membership_type_id
        JOIN organizations o ON o.id = m.org_unit_id
        LEFT JOIN users u ON u.id = m.user_id
        WHERE m.id = ? AND m.deleted_at IS NULL`
    )
    .get(memberId) as Record<string, unknown> | undefined;
  if (!member) notFound();
  if (ctx.scope !== "all" && !ctx.scope.includes(Number(member.org_unit_id))) notFound();

  const card = getCardByMemberId(memberId);
  const history = db
    .prepare(
      `SELECT h.event_type, h.from_value, h.to_value, h.note, h.created_at FROM membership_history h
        WHERE h.member_id = ? ORDER BY h.created_at DESC LIMIT 20`
    )
    .all(memberId) as Array<Record<string, unknown>>;

  const canIssue = hasPermission(ctx, "card.reissue");
  const canRevoke = hasPermission(ctx, "card.revoke");
  const canSuspend = hasPermission(ctx, "card.suspend");
  const canTransfer = hasPermission(ctx, "member.transfer");
  const canViewPhoto = hasPermission(ctx, "photo.view");
  const units = getOrgTree().filter((u) => u.isActive && u.level !== "pusat");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/admin/anggota" className="text-xs font-semibold text-primary hover:underline">← Daftar anggota</Link>
          <h1 className="mt-1 font-serif text-2xl font-bold text-primary">{String(member.full_name)}</h1>
          <p className="font-mono text-sm text-warmgray">{String(member.member_number ?? "—")}</p>
        </div>
        <StatusBadge status={String(member.status)} kind="member" />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardContent className="pt-5">
              <h2 className="font-bold text-charcoal">Identitas Keanggotaan</h2>
              <dl className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2">
                <F label="Nomor Anggota" value={String(member.member_number ?? "—")} mono />
                <F label="Jenis Keanggotaan" value={String(member.type_name)} />
                <F label="Unit Organisasi" value={String(member.org_name)} />
                <F label="Bergabung" value={formatDateId(member.joined_at ? String(member.joined_at) : null)} />
                <F label="Nomor HP" value={String(member.phone_normalized ?? "—")} mono />
                <F label="Email" value={String(member.email ?? member.user_email ?? "—")} />
                <F label="Alamat" value={String(member.address_text ?? "—")} />
                <F label="Akun Portal" value={member.user_id ? "Ya (terhubung)" : "Tidak"} />
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5">
              <h2 className="font-bold text-charcoal">Riwayat Keanggotaan</h2>
              {history.length === 0 ? (
                <p className="mt-2 text-sm text-warmgray">Belum ada riwayat.</p>
              ) : (
                <ul className="mt-3 divide-y divide-black/5">
                  {history.map((h, i) => (
                    <li key={i} className="flex items-baseline justify-between gap-3 py-2.5 text-sm">
                      <span className="font-semibold text-charcoal">
                        {h.event_type === "created" ? "Pembuatan data" : h.event_type === "pindah_unit" ? "Pindah unit organisasi" : String(h.event_type)}
                        {h.note ? <span className="block text-xs font-normal text-warmgray">{String(h.note)}</span> : null}
                      </span>
                      <span className="shrink-0 text-xs text-warmgray">{formatDateTimeId(String(h.created_at))}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          {Number(member.photo_file_id) > 0 && canViewPhoto && (
            <Card>
              <CardContent className="pt-5 text-center">
                <h2 className="text-left font-bold text-charcoal">Foto</h2>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/files/${Number(member.photo_file_id)}`} alt={`Foto ${String(member.full_name)}`} className="mx-auto mt-3 w-40 rounded-2xl border border-black/10" />
              </CardContent>
            </Card>
          )}

          <Card>
            <CardContent className="pt-5">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-charcoal">KTA</h2>
                {card && <StatusBadge status={card.status} kind="card" />}
              </div>
              {!card ? (
                <p className="mt-2 text-sm text-warmgray">Kartu belum diterbitkan.</p>
              ) : (
                <dl className="mt-3 space-y-2 text-sm">
                  <F label="Nomor Kartu" value={card.cardCode} mono />
                  <F label="Token QR (akhir)" value={card.qrTokenHint ?? "—"} mono />
                  <F label="Diterbitkan" value={formatDateId(card.issuedAt)} />
                  <F label="Berlaku Hingga" value={card.expiresAt ? formatDateId(card.expiresAt) : "Sesuai kebijakan"} />
                </dl>
              )}
              {card && (canIssue || canRevoke || canSuspend) && (
                <MemberCardActions
                  memberId={memberId}
                  cardStatus={card.status}
                  canIssue={canIssue}
                  canRevoke={canRevoke}
                  canSuspend={canSuspend}
                />
              )}
              {card && (
                <p className="mt-3 text-xs text-warmgray">
                  Penerbitan ulang mencabut token lama dan menghasilkan QR baru — nomor anggota tetap.
                </p>
              )}
            </CardContent>
          </Card>

          {canTransfer && (
            <Card>
              <CardContent className="pt-5">
                <h2 className="font-bold text-charcoal">Pindah Unit Organisasi</h2>
                <p className="mt-1 text-xs text-warmgray">
                  Nomor anggota tidak berubah — hanya afiliasi unit yang diperbarui.
                </p>
                <div className="mt-3">
                  <MemberTransferForm memberId={memberId} currentOrgId={Number(member.org_unit_id)} units={units.map((u) => ({ id: u.id, label: `${u.levelLabel} — ${u.name}` }))} />
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function F({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-xs font-bold uppercase tracking-wide text-warmgray">{label}</dt>
      <dd className={`mt-0.5 text-sm font-semibold text-charcoal break-words ${mono ? "font-mono" : ""}`}>{value}</dd>
    </div>
  );
}
