/**
 * PROFIL ANGGOTA — data milik sendiri + pengajuan koreksi + ganti password.
 */
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getCardByMemberId } from "@/features/cards";
import { Card, CardContent, StatusBadge, Alert } from "@/components/ui/basic";
import { ChangePasswordForm } from "@/components/site/change-password-form";
import { formatDateId } from "@/lib/utils";

export const metadata = { title: "Profil Saya" };
export const dynamic = "force-dynamic";

export default async function PortalProfilPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const db = getDb();

  const member = db
    .prepare(
      `SELECT m.*, t.name AS type_name, o.name AS org_name FROM members m
        JOIN membership_types t ON t.id = m.membership_type_id
        JOIN organizations o ON o.id = m.org_unit_id
        WHERE m.user_id = ? AND m.deleted_at IS NULL ORDER BY m.id DESC LIMIT 1`
    )
    .get(user.id) as Record<string, unknown> | undefined;
  const card = member ? getCardByMemberId(Number(member.id)) : null;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="font-serif text-2xl font-bold text-primary">Profil Saya</h1>

      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <CardContent className="pt-5">
            <h2 className="font-bold text-charcoal">Identitas Keanggotaan</h2>
            {member ? (
              <dl className="mt-3 space-y-2.5 text-sm">
                <Field label="Nama Lengkap" value={String(member.full_name)} />
                <Field label="Nomor Anggota" value={String(member.member_number ?? "—")} mono />
                <Field label="Jenis Keanggotaan" value={String(member.type_name)} />
                <Field label="Unit Organisasi" value={String(member.org_name)} />
                <Field label="Status" value={""} badge={String(member.status)} />
                <Field label="Bergabung" value={formatDateId(member.joined_at ? String(member.joined_at) : null)} />
                {card && <Field label="Status Kartu" value={""} badge={card.status} kind="card" />}
              </dl>
            ) : (
              <p className="mt-3 text-sm text-warmgray">Belum ada data keanggotaan.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <h2 className="font-bold text-charcoal">Kontak</h2>
            <dl className="mt-3 space-y-2.5 text-sm">
              <Field label="Email" value={user.email ?? (member?.email ? String(member.email) : "—")} />
              <Field label="Nomor HP" value={member?.phone_normalized ? String(member.phone_normalized) : "—"} />
              <Field label="Alamat" value={member?.address_text ? String(member.address_text) : "—"} />
            </dl>
            <div className="mt-4">
              <Alert tone="info" title="Perubahan data">
                Untuk mengubah data identitas (nama/unit organisasi), ajukan melalui helpdesk
                di halaman <a className="font-semibold underline" href="/kontak">Kontak &amp; Bantuan</a>.
                Identitas anggota tidak berubah saat pindah wilayah — hanya afiliasi unit yang diperbarui.
              </Alert>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="pt-5">
          <h2 className="font-bold text-charcoal">Keamanan Akun</h2>
          <p className="mt-1 text-sm text-warmgray">Ganti password secara berkala untuk menjaga keamanan akun Anda.</p>
          <div className="mt-4 max-w-md">
            <ChangePasswordForm />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Field({ label, value, mono, badge, kind }: { label: string; value: string; mono?: boolean; badge?: string; kind?: "app" | "card" | "member" }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-black/5 pb-2 last:border-0">
      <dt className="text-warmgray">{label}</dt>
      <dd className={`text-right font-semibold text-charcoal ${mono ? "font-mono" : ""}`}>
        {badge ? <StatusBadge status={badge} kind={kind ?? "member"} /> : value}
      </dd>
    </div>
  );
}
