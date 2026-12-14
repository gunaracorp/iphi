"use client";

/**
 * Formulir client modul keuangan & iuran (Tahap 5).
 * Komponen kecil per aksi — mengikuti gaya news-form.tsx (fetch + router.refresh).
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Input, Label, Select, Textarea, Alert } from "@/components/ui/basic";
import { formatRupiah } from "@/lib/utils";

/* ---------- Konfigurasi iuran baru ---------- */
export function DuesConfigForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        setBusy(true);
        setError("");
        setMsg("");
        try {
          const res = await fetch("/api/admin/dues", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              code: String(form.get("code") || ""),
              name: String(form.get("name") || ""),
              amount: Number(form.get("amount") || 0),
              period: String(form.get("period") || "tahunan"),
              organization_id: String(form.get("organization_id") || "") || null,
            }),
          });
          const d = await res.json();
          if (!res.ok || !d.ok) throw new Error(d.error || "Gagal menyimpan konfigurasi iuran.");
          setMsg("Jenis iuran tersimpan dengan status NONAKTIF. Aktifkan setelah iuran disahkan pengurus.");
          (e.target as HTMLFormElement).reset();
          router.refresh();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
        } finally {
          setBusy(false);
        }
      }}
    >
      {error && <Alert tone="danger">{error}</Alert>}
      {msg && <Alert tone="success">{msg}</Alert>}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="du-code">Kode *</Label>
          <Input id="du-code" name="code" required placeholder="IURAN-TAHUNAN" maxLength={30} />
        </div>
        <div>
          <Label htmlFor="du-name">Nama iuran *</Label>
          <Input id="du-name" name="name" required placeholder="Iuran Keanggotaan Tahunan" maxLength={100} />
        </div>
        <div>
          <Label htmlFor="du-amount">Nominal (Rp) *</Label>
          <Input id="du-amount" name="amount" type="number" min={0} step={1000} required placeholder="100000" />
        </div>
        <div>
          <Label htmlFor="du-period">Periode</Label>
          <Select id="du-period" name="period" defaultValue="tahunan">
            <option value="tahunan">Tahunan</option>
            <option value="periodik">Periodik</option>
            <option value="sekali">Sekali</option>
          </Select>
        </div>
      </div>
      <p className="text-xs leading-relaxed text-warmgray">
        Iuran baru berstatus <strong>nonaktif</strong> — aktifkan hanya setelah nominal &amp; kebijakan disahkan pengurus.
      </p>
      <Button type="submit" disabled={busy}>{busy ? "Menyimpan..." : "Simpan Jenis Iuran"}</Button>
    </form>
  );
}

/* ---------- Aksi baris konfigurasi iuran (aktif/nonaktif) ---------- */
export function DuesRowActions({ id, isActive }: { id: number; isActive: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const act = async (action: "aktifkan" | "nonaktifkan") => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/dues/${id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const d = await res.json();
      if (!res.ok || !d.ok) throw new Error(d.error || "Gagal memproses aksi.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="inline-flex items-center gap-2">
      {error && <span className="text-xs font-semibold text-red-700">{error}</span>}
      <button
        type="button"
        onClick={() => act(isActive ? "nonaktifkan" : "aktifkan")}
        disabled={busy}
        className={
          isActive
            ? "rounded-lg px-2.5 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"
            : "rounded-lg bg-primary px-2.5 py-1.5 text-xs font-bold text-white hover:bg-primary-dark disabled:opacity-50"
        }
      >
        {busy ? "..." : isActive ? "Nonaktifkan" : "Sahkan & Aktifkan"}
      </button>
    </span>
  );
}

/* ---------- Generator tagihan ---------- */
export function InvoiceGenerator({ dues }: { dues: Array<{ id: number; code: string; name: string; isActive: number }> }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const activeDues = dues.filter((d) => d.isActive === 1);

  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        setBusy(true);
        setError("");
        setMsg("");
        try {
          const res = await fetch("/api/admin/invoices", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              dues_configuration_id: Number(form.get("dues_configuration_id") || 0),
              period_label: String(form.get("period_label") || ""),
              due_date: String(form.get("due_date") || ""),
            }),
          });
          const d = await res.json();
          if (!res.ok || !d.ok) throw new Error(d.error || "Gagal menerbitkan tagihan.");
          setMsg(`Tagihan diterbitkan: ${d.created} baru, ${d.skipped} dilewati (sudah ada). Total Rp ${Number(d.totalAmount).toLocaleString("id-ID")}.`);
          router.refresh();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
        } finally {
          setBusy(false);
        }
      }}
    >
      {error && <Alert tone="danger">{error}</Alert>}
      {msg && <Alert tone="success">{msg}</Alert>}
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <Label htmlFor="ig-dues">Jenis iuran (aktif) *</Label>
          <Select id="ig-dues" name="dues_configuration_id" required defaultValue="">
            <option value="" disabled>
              {activeDues.length === 0 ? "Belum ada iuran disahkan" : "Pilih jenis iuran"}
            </option>
            {activeDues.map((d) => (
              <option key={d.id} value={d.id}>
                {d.code} — {d.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="ig-period">Label periode *</Label>
          <Input id="ig-period" name="period_label" required placeholder="2026" maxLength={40} />
        </div>
        <div>
          <Label htmlFor="ig-due">Jatuh tempo</Label>
          <Input id="ig-due" name="due_date" type="date" />
        </div>
      </div>
      <p className="text-xs leading-relaxed text-warmgray">
        Tagihan dibuat untuk seluruh anggota <strong>aktif</strong> dalam scope Anda. Tagihan ganda (jenis &amp; periode sama) otomatis dilewati.
      </p>
      <Button type="submit" disabled={busy || activeDues.length === 0}>
        {busy ? "Memproses..." : "Terbitkan Tagihan"}
      </Button>
    </form>
  );
}

/* ---------- Catat pembayaran (inline per tagihan) ---------- */
export function PaymentRecordForm({ invoiceId, amount }: { invoiceId: number; amount: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [method, setMethod] = useState("transfer_manual");
  const [error, setError] = useState("");

  return (
    <span className="flex flex-wrap items-center gap-2">
      {error && <span className="text-xs font-semibold text-red-700">{error}</span>}
      <select
        aria-label="Metode pembayaran"
        value={method}
        onChange={(e) => setMethod(e.target.value)}
        className="h-8 rounded-lg border border-black/10 bg-white px-2 text-xs"
      >
        <option value="transfer_manual">Transfer manual</option>
        <option value="tunai">Tunai</option>
        <option value="gateway">Gateway</option>
        <option value="lainnya">Lainnya</option>
      </select>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            const res = await fetch("/api/admin/payments", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ invoice_id: invoiceId, amount, method }),
            });
            const d = await res.json();
            if (!res.ok || !d.ok) throw new Error(d.error || "Gagal mencatat pembayaran.");
            router.refresh();
          } catch (err) {
            setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
          } finally {
            setBusy(false);
          }
        }}
        className="rounded-lg bg-primary px-2.5 py-1.5 text-xs font-bold text-white hover:bg-primary-dark disabled:opacity-50"
      >
        {busy ? "..." : `Catat Bayar ${formatRupiah(amount)}`}
      </button>
    </span>
  );
}

/* ---------- Verifikasi pembayaran ---------- */
export function PaymentVerifyActions({ id }: { id: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  const act = async (action: "verifikasi" | "tolak", withReason?: string) => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/payments/${id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason: withReason }),
      });
      const d = await res.json();
      if (!res.ok || !d.ok) throw new Error(d.error || "Gagal memproses verifikasi.");
      setRejecting(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setBusy(false);
    }
  };

  if (rejecting) {
    return (
      <span className="inline-flex items-center gap-2">
        <Input
          aria-label="Alasan penolakan"
          placeholder="Alasan penolakan"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="h-8 w-44 text-xs"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => act("tolak", reason)}
          className="rounded-lg bg-red-700 px-2.5 py-1.5 text-xs font-bold text-white disabled:opacity-50"
        >
          Kirim
        </button>
        <button type="button" onClick={() => setRejecting(false)} className="text-xs font-semibold text-warmgray">
          Batal
        </button>
        {error && <span className="text-xs font-semibold text-red-700">{error}</span>}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-2">
      {error && <span className="text-xs font-semibold text-red-700">{error}</span>}
      <button
        type="button"
        disabled={busy}
        onClick={() => act("verifikasi")}
        className="rounded-lg bg-primary px-2.5 py-1.5 text-xs font-bold text-white hover:bg-primary-dark disabled:opacity-50"
      >
        Verifikasi
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => setRejecting(true)}
        className="rounded-lg px-2.5 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"
      >
        Tolak
      </button>
    </span>
  );
}

/* ---------- Buku kas: transaksi manual ---------- */
export function TransactionForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        setBusy(true);
        setError("");
        setMsg("");
        try {
          const res = await fetch("/api/admin/transactions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              type: String(form.get("type") || "pengeluaran"),
              category: String(form.get("category") || ""),
              amount: Number(form.get("amount") || 0),
              note: String(form.get("note") || ""),
              transaction_date: String(form.get("transaction_date") || ""),
              organization_id: "",
            }),
          });
          const d = await res.json();
          if (!res.ok || !d.ok) throw new Error(d.error || "Gagal menyimpan transaksi.");
          setMsg(`Transaksi tersimpan: ${d.transactionNumber}`);
          (e.target as HTMLFormElement).reset();
          router.refresh();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
        } finally {
          setBusy(false);
        }
      }}
    >
      {error && <Alert tone="danger">{error}</Alert>}
      {msg && <Alert tone="success">{msg}</Alert>}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="tx-type">Jenis</Label>
          <Select id="tx-type" name="type" defaultValue="pengeluaran">
            <option value="pengeluaran">Pengeluaran</option>
            <option value="penerimaan">Penerimaan (non-iuran)</option>
          </Select>
        </div>
        <div>
          <Label htmlFor="tx-cat">Kategori *</Label>
          <Input id="tx-cat" name="category" required placeholder="Operasional sekretariat" maxLength={60} />
        </div>
        <div>
          <Label htmlFor="tx-amount">Nominal (Rp) *</Label>
          <Input id="tx-amount" name="amount" type="number" min={1} step={1000} required />
        </div>
        <div>
          <Label htmlFor="tx-date">Tanggal *</Label>
          <Input id="tx-date" name="transaction_date" type="date" required />
        </div>
      </div>
      <div>
        <Label htmlFor="tx-note">Keterangan</Label>
        <Textarea id="tx-note" name="note" rows={2} maxLength={300} />
      </div>
      <Button type="submit" disabled={busy}>{busy ? "Menyimpan..." : "Catat Transaksi"}</Button>
    </form>
  );
}
