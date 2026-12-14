/**
 * KEUANGAN & IURAN (Tahap 5) — konfigurasi iuran, tagihan, pembayaran,
 * verifikasi, buku kas. Lihat = finance.view; kelola = finance.manage.
 */
import { redirect } from "next/navigation";
import { getAuthContext, hasPermission } from "@/lib/rbac";
import { Card, CardContent, Badge } from "@/components/ui/basic";
import {
  listDuesConfigs,
  listInvoices,
  listPayments,
  listTransactions,
  financeSummary,
} from "@/features/finance";
import {
  DuesConfigForm,
  DuesRowActions,
  InvoiceGenerator,
  PaymentRecordForm,
  PaymentVerifyActions,
  TransactionForm,
} from "@/components/admin/finance-forms";
import { formatRupiah, formatDateId, formatDateTimeId } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Keuangan & Iuran" };

const METHOD_LABELS: Record<string, string> = {
  transfer_manual: "Transfer manual",
  gateway: "Gateway",
  tunai: "Tunai",
  lainnya: "Lainnya",
};

export default async function AdminKeuanganPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  const canView = hasPermission(ctx, "finance.view");
  const canManage = hasPermission(ctx, "finance.manage");
  if (!canView) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-sm text-warmgray">Anda tidak memiliki izin melihat modul keuangan.</p>
        </CardContent>
      </Card>
    );
  }

  const summary = financeSummary();
  const dues = listDuesConfigs();
  const invoices = listInvoices({ limit: 30 });
  const pendingPayments = listPayments("menunggu_verifikasi", 20);
  const transactions = listTransactions(20);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-bold text-primary">Keuangan &amp; Iuran</h1>
        <p className="mt-1 text-sm text-warmgray">
          Kelola jenis iuran, tagihan anggota, verifikasi pembayaran, dan buku kas.
        </p>
      </div>

      {/* Ringkasan */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label="Penerimaan Terverifikasi" value={formatRupiah(summary.verifiedIncome)} tone="green" />
        <SummaryCard
          label="Tagihan Terbuka"
          value={`${summary.openInvoiceCount} tagihan`}
          note={formatRupiah(summary.openInvoiceAmount)}
          tone="gold"
        />
        <SummaryCard
          label="Menunggu Verifikasi"
          value={`${summary.pendingPaymentCount} pembayaran`}
          tone={summary.pendingPaymentCount > 0 ? "amber" : "green"}
        />
        <SummaryCard label="Saldo Kas (TRX)" value={formatRupiah(summary.cashBalance)} note={`Pengeluaran ${formatRupiah(summary.expenseTotal)}`} tone="green" />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        {/* Konfigurasi iuran */}
        <Card>
          <CardContent className="pt-5">
            <h2 className="font-bold text-charcoal">Jenis Iuran</h2>
            {canManage && (
              <details className="mt-3 rounded-xl border border-black/5 bg-cream px-4 py-3">
                <summary className="cursor-pointer text-sm font-bold text-primary">Tambah jenis iuran</summary>
                <div className="mt-3">
                  <DuesConfigForm />
                </div>
              </details>
            )}
            <div className="mt-3 overflow-x-auto">
              {dues.length === 0 ? (
                <p className="py-4 text-sm text-warmgray">Belum ada jenis iuran.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-black/5 text-left text-xs uppercase tracking-wide text-warmgray">
                      <th className="py-2 pr-3">Kode</th>
                      <th className="py-2 pr-3">Nama</th>
                      <th className="py-2 pr-3">Nominal</th>
                      <th className="py-2 pr-3">Status</th>
                      {canManage && <th className="py-2">Aksi</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/5">
                    {dues.map((d) => (
                      <tr key={d.id}>
                        <td className="py-2.5 pr-3 font-mono text-xs font-bold text-charcoal">{d.code}</td>
                        <td className="py-2.5 pr-3">
                          <p className="font-semibold text-charcoal">{d.name}</p>
                          <p className="text-xs text-warmgray">
                            {d.period}
                            {d.organizationName ? ` · ${d.organizationName}` : " · Nasional"}
                          </p>
                        </td>
                        <td className="py-2.5 pr-3 font-semibold text-charcoal">{formatRupiah(d.amount)}</td>
                        <td className="py-2.5 pr-3">
                          {d.isActive ? <Badge tone="green">Disahkan</Badge> : <Badge tone="amber">Belum disahkan</Badge>}
                        </td>
                        {canManage && (
                          <td className="py-2.5">
                            <DuesRowActions id={d.id} isActive={d.isActive} />
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Generator tagihan */}
        <Card>
          <CardContent className="pt-5">
            <h2 className="font-bold text-charcoal">Terbitkan Tagihan</h2>
            {canManage ? (
              <div className="mt-3">
                <InvoiceGenerator dues={dues.map((d) => ({ id: d.id, code: d.code, name: d.name, isActive: d.isActive ? 1 : 0 }))} />
              </div>
            ) : (
              <p className="mt-3 text-sm text-warmgray">Anda tidak memiliki izin menerbitkan tagihan.</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Pembayaran menunggu verifikasi */}
      <Card>
        <CardContent className="pt-5">
          <h2 className="font-bold text-charcoal">Pembayaran Menunggu Verifikasi</h2>
          {pendingPayments.length === 0 ? (
            <p className="mt-3 text-sm text-warmgray">Tidak ada pembayaran menunggu verifikasi.</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-black/5 text-left text-xs uppercase tracking-wide text-warmgray">
                    <th className="py-2 pr-3">Tagihan</th>
                    <th className="py-2 pr-3">Anggota</th>
                    <th className="py-2 pr-3">Nominal</th>
                    <th className="py-2 pr-3">Metode</th>
                    <th className="py-2 pr-3">Waktu</th>
                    {canManage && <th className="py-2">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5">
                  {pendingPayments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 pr-3 font-mono text-xs">{p.invoiceNumber ?? "-"}</td>
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold text-charcoal">{p.memberName}</p>
                        <p className="font-mono text-xs text-warmgray">{p.memberNumber ?? "-"}</p>
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-charcoal">{formatRupiah(p.amount)}</td>
                      <td className="py-2.5 pr-3">{METHOD_LABELS[p.method] ?? p.method}</td>
                      <td className="py-2.5 pr-3 text-xs text-warmgray">{formatDateTimeId(p.createdAt)}</td>
                      {canManage && (
                        <td className="py-2.5">
                          <PaymentVerifyActions id={p.id} />
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-3 text-xs leading-relaxed text-warmgray">
            Verifikasi menerbitkan kuitansi (RCP), melunasi tagihan, dan mencatat penerimaan otomatis di buku kas.
          </p>
        </CardContent>
      </Card>

      {/* Daftar tagihan */}
      <Card>
        <CardContent className="pt-5">
          <h2 className="font-bold text-charcoal">Tagihan Terakhir</h2>
          {invoices.length === 0 ? (
            <p className="mt-3 text-sm text-warmgray">Belum ada tagihan.</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-black/5 text-left text-xs uppercase tracking-wide text-warmgray">
                    <th className="py-2 pr-3">No. Tagihan</th>
                    <th className="py-2 pr-3">Anggota</th>
                    <th className="py-2 pr-3">Iuran</th>
                    <th className="py-2 pr-3">Nominal</th>
                    <th className="py-2 pr-3">Periode</th>
                    <th className="py-2 pr-3">Tempo</th>
                    <th className="py-2 pr-3">Status</th>
                    {canManage && <th className="py-2">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5">
                  {invoices.map((i) => (
                    <tr key={i.id}>
                      <td className="py-2.5 pr-3 font-mono text-xs">{i.invoiceNumber ?? "-"}</td>
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold text-charcoal">{i.memberName}</p>
                        <p className="font-mono text-xs text-warmgray">{i.memberNumber ?? "-"} · {i.orgUnitName}</p>
                      </td>
                      <td className="py-2.5 pr-3">{i.duesName ?? "-"}</td>
                      <td className="py-2.5 pr-3 font-semibold text-charcoal">{formatRupiah(i.amount)}</td>
                      <td className="py-2.5 pr-3">{i.periodLabel ?? "-"}</td>
                      <td className="py-2.5 pr-3">{formatDateId(i.dueDate)}</td>
                      <td className="py-2.5 pr-3">
                        <Badge tone={i.status === "paid" ? "green" : i.status === "open" ? "blue" : i.status === "void" ? "gray" : "red"}>
                          {i.status === "paid" ? "Lunas" : i.status === "open" ? "Terbuka" : i.status === "void" ? "Batal" : "Telat"}
                        </Badge>
                      </td>
                      {canManage && (
                        <td className="py-2.5">
                          {i.status === "open" && <PaymentRecordForm invoiceId={i.id} amount={i.amount} />}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Buku kas */}
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardContent className="pt-5">
            <h2 className="font-bold text-charcoal">Buku Kas — Transaksi Terakhir</h2>
            {transactions.length === 0 ? (
              <p className="mt-3 text-sm text-warmgray">Belum ada transaksi.</p>
            ) : (
              <ul className="mt-3 divide-y divide-black/5">
                {transactions.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-charcoal">
                        <span className="font-mono text-xs text-warmgray">{t.transactionNumber}</span> · {t.category}
                      </p>
                      <p className="text-xs text-warmgray">
                        {t.note ?? "-"} · {formatDateId(t.transactionDate)}
                      </p>
                    </div>
                    <span className={`shrink-0 text-sm font-bold ${t.type === "penerimaan" ? "text-primary" : "text-red-700"}`}>
                      {t.type === "penerimaan" ? "+" : "−"}{formatRupiah(t.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <h2 className="font-bold text-charcoal">Catat Transaksi Kas</h2>
            {canManage ? (
              <div className="mt-3">
                <TransactionForm />
              </div>
            ) : (
              <p className="mt-3 text-sm text-warmgray">Anda tidak memiliki izin mencatat transaksi.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function SummaryCard({ label, value, note, tone }: { label: string; value: string; note?: string; tone: "green" | "gold" | "amber" }) {
  const tones = {
    green: "bg-emerald-soft text-primary",
    gold: "bg-gold-soft text-[#7a6410]",
    amber: "bg-amber-50 text-amber-700",
  } as const;
  return (
    <div className="premium-card flex items-center gap-4 p-5">
      <span className={`h-3 w-3 shrink-0 rounded-full ${tones[tone]}`} aria-hidden />
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-warmgray">{label}</p>
        <p className="font-serif text-xl font-bold text-charcoal">{value}</p>
        {note && <p className="truncate text-xs text-warmgray">{note}</p>}
      </div>
    </div>
  );
}
