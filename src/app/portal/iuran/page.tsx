/**
 * IURAN ANGGOTA (Tahap 5) — tagihan, status pembayaran, kuitansi.
 * Anggota hanya melihat data miliknya sendiri.
 */
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getSetting } from "@/lib/settings";
import { listMemberInvoices } from "@/features/finance";
import { Card, CardContent, Alert, Badge } from "@/components/ui/basic";
import { formatRupiah, formatDateId } from "@/lib/utils";

export const metadata = { title: "Iuran Saya" };
export const dynamic = "force-dynamic";

export default async function PortalIuranPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const member = getDb()
    .prepare(`SELECT id, member_number, full_name FROM members WHERE user_id = ? AND deleted_at IS NULL ORDER BY id DESC LIMIT 1`)
    .get(user.id) as { id: number; member_number: string; full_name: string } | undefined;

  const invoices = member ? listMemberInvoices(member.id) : [];
  const open = invoices.filter((i) => i.status === "open");
  const openTotal = open.reduce((s, i) => s + i.amount, 0);

  const phone = getSetting("secretariat_phone", "");
  const email = getSetting("secretariat_email", "");
  const address = getSetting("secretariat_address", "");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-bold text-primary">Iuran Saya</h1>
        <p className="mt-1 text-sm text-warmgray">
          {member ? `Nomor anggota ${member.member_number}` : "Anda belum tercatat sebagai anggota."}
        </p>
      </div>

      {invoices.length > 0 && (
        <Alert tone={open.length > 0 ? "warning" : "success"} title={open.length > 0 ? `Terdapat ${open.length} tagihan terbuka` : "Semua tagihan lunas"}>
          {open.length > 0 ? (
            <>
              Total tagihan terbuka <strong>{formatRupiah(openTotal)}</strong>. Lakukan pembayaran melalui transfer ke
              rekening resmi organisasi (informasi dari sekretariat), lalu petugas akan memverifikasi dan menerbitkan kuitansi.
            </>
          ) : (
            <>Terima kasih — tidak ada tunggakan iuran atas nama Anda.</>
          )}
        </Alert>
      )}

      {(phone || email || address) && (
        <Card>
          <CardContent className="pt-5">
            <h2 className="font-bold text-charcoal">Informasi Pembayaran</h2>
            <ul className="mt-2 space-y-1 text-sm text-warmgray">
              {address && <li>Sekretariat: {address}</li>}
              {phone && <li>Telepon/WA: {phone}</li>}
              {email && <li>Email: {email}</li>}
            </ul>
            <p className="mt-2 text-xs text-warmgray">
              Nomor rekening resmi hanya diinformasikan langsung oleh sekretariat pengurus. Status pembayaran Anda
              muncul di halaman ini setelah petugas memverifikasi.
            </p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="pt-5">
          <h2 className="font-bold text-charcoal">Riwayat Tagihan</h2>
          {invoices.length === 0 ? (
            <p className="mt-3 text-sm text-warmgray">
              Belum ada tagihan iuran atas nama Anda. Tagihan akan muncul di sini setelah diterbitkan pengurus.
            </p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-black/5 text-left text-xs uppercase tracking-wide text-warmgray">
                    <th className="py-2 pr-3">No. Tagihan</th>
                    <th className="py-2 pr-3">Jenis Iuran</th>
                    <th className="py-2 pr-3">Periode</th>
                    <th className="py-2 pr-3">Nominal</th>
                    <th className="py-2 pr-3">Jatuh Tempo</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Kuitansi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5">
                  {invoices.map((i) => (
                    <tr key={i.id}>
                      <td className="py-2.5 pr-3 font-mono text-xs">{i.invoiceNumber ?? "-"}</td>
                      <td className="py-2.5 pr-3 font-semibold text-charcoal">{i.duesName ?? "-"}</td>
                      <td className="py-2.5 pr-3">{i.periodLabel ?? "-"}</td>
                      <td className="py-2.5 pr-3 font-semibold text-charcoal">{formatRupiah(i.amount)}</td>
                      <td className="py-2.5 pr-3">{formatDateId(i.dueDate)}</td>
                      <td className="py-2.5 pr-3">
                        <Badge tone={i.status === "paid" ? "green" : i.status === "open" ? "blue" : i.status === "void" ? "gray" : "red"}>
                          {i.status === "paid" ? "Lunas" : i.status === "open" ? "Terbuka" : i.status === "void" ? "Dibatalkan" : "Telat"}
                        </Badge>
                      </td>
                      <td className="py-2.5 font-mono text-xs">
                        {i.receiptNumber ?? "-"}
                        {i.paidAt && <span className="block text-[11px] text-warmgray">{formatDateId(i.paidAt)}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
