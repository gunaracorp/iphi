/**
 * MODUL KEUANGAN & IURAN (Tahap 5 — Modul 8).
 *
 * Prinsip (mengikuti skema migrasi 004 + kebijakan organisasi):
 * - Konfigurasi iuran aktif HANYA setelah disahkan organisasi (is_active).
 * - Tagihan (invoices) dibuat untuk anggota aktif sesuai scope pengelola;
 *   deduplikasi per (anggota, konfigurasi, periode) agar tidak ganda.
 * - Pembayaran manual (transfer/tunai) dicatat petugas → status
 *   menunggu_verifikasi → diverifikasi berwenang → kuitansi + transaksi kas.
 * - Status kartu TERPISAH dari iuran (tidak auto-suspend karena tunggakan).
 * - Setiap mutasi sensitif menghasilkan jejak audit (dipanggil dari API).
 */
import { getDb, now } from "@/lib/db";

/* ---------- Nomor transaksional ---------- */

function nextNumber(name: "invoice" | "receipt" | "trx", prefix: string): string {
  const db = getDb();
  const year = new Date().getFullYear();
  db.prepare(
    `INSERT INTO number_sequences (name, year, last_seq) VALUES (?, ?, 1)
     ON CONFLICT(name, year) DO UPDATE SET last_seq = last_seq + 1`
  ).run(name, year);
  const row = db.prepare("SELECT last_seq FROM number_sequences WHERE name = ? AND year = ?").get(name, year) as {
    last_seq: number;
  };
  return `${prefix}-${year}-${String(row.last_seq).padStart(6, "0")}`;
}

/* ---------- Konfigurasi iuran ---------- */

export interface DuesConfigInput {
  code: string;
  name: string;
  amount: number;
  period: "tahunan" | "periodik" | "sekali";
  organizationId: number | null;
}

export interface DuesConfigRow {
  id: number;
  code: string;
  name: string;
  amount: number;
  period: string;
  isActive: boolean;
  organizationId: number | null;
  organizationName: string | null;
  openInvoices: number;
  createdAt: string;
}

export function listDuesConfigs(): DuesConfigRow[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT d.*, o.name AS org_name,
        (SELECT count(*) FROM invoices i WHERE i.dues_configuration_id = d.id AND i.status = 'open') AS open_invoices
       FROM dues_configurations d LEFT JOIN organizations o ON o.id = d.organization_id
       ORDER BY d.is_active DESC, d.code`
    )
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    code: String(r.code),
    name: String(r.name),
    amount: Number(r.amount),
    period: String(r.period),
    isActive: Number(r.is_active) === 1,
    organizationId: r.organization_id === null ? null : Number(r.organization_id),
    organizationName: (r.org_name as string) ?? null,
    openInvoices: Number(r.open_invoices),
    createdAt: String(r.created_at),
  }));
}

export function createDuesConfig(input: DuesConfigInput, actorUserId: number): number {
  const db = getDb();
  const code = input.code.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) {
    throw new Error("Kode iuran 3-30 karakter (huruf besar/angka/tanda hubung).");
  }
  if (input.name.trim().length < 3) throw new Error("Nama iuran minimal 3 karakter.");
  if (!Number.isFinite(input.amount) || input.amount < 0 || !Number.isInteger(input.amount)) {
    throw new Error("Nominal iuran harus bilangan rupiah tanpa desimal.");
  }
  const dup = db.prepare("SELECT 1 FROM dues_configurations WHERE code = ?").get(code);
  if (dup) throw new Error("Kode iuran sudah digunakan.");
  const info = db
    .prepare(
      `INSERT INTO dues_configurations (code, name, amount, period, is_active, organization_id)
       VALUES (?, ?, ?, ?, 0, ?)` // selalu nonaktif awal — aktivasi = pengesahan pengurus
    )
    .run(code, input.name.trim(), input.amount, input.period, input.organizationId);
  void actorUserId;
  return Number(info.lastInsertRowid);
}

export function setDuesConfigActive(id: number, active: boolean): void {
  const db = getDb();
  const row = db.prepare("SELECT is_active FROM dues_configurations WHERE id = ?").get(id) as
    | { is_active: number }
    | undefined;
  if (!row) throw new Error("Konfigurasi iuran tidak ditemukan.");
  if (active && row.is_active === 1) throw new Error("Konfigurasi iuran sudah aktif.");
  db.prepare("UPDATE dues_configurations SET is_active = ? WHERE id = ?").run(active ? 1 : 0, id);
}

export function updateDuesConfig(
  id: number,
  input: Partial<DuesConfigInput> & { id: number }
): void {
  const db = getDb();
  const row = db.prepare("SELECT * FROM dues_configurations WHERE id = ?").get(id) as
    | Record<string, unknown>
    | undefined;
  if (!row) throw new Error("Konfigurasi iuran tidak ditemukan.");
  const name = typeof input.name === "string" && input.name.trim() ? input.name.trim() : String(row.name);
  if (name.length < 3) throw new Error("Nama iuran minimal 3 karakter.");
  const amount =
    input.amount !== undefined && Number.isFinite(Number(input.amount))
      ? Math.max(0, Math.floor(Number(input.amount)))
      : Number(row.amount);
  const period = input.period ?? (String(row.period) as DuesConfigInput["period"]);
  if (!["tahunan", "periodik", "sekali"].includes(period)) throw new Error("Periode iuran tidak dikenal.");
  db.prepare("UPDATE dues_configurations SET name = ?, amount = ?, period = ? WHERE id = ?").run(
    name,
    amount,
    period,
    id
  );
}

/* ---------- Tagihan ---------- */

export interface InvoiceRow {
  id: number;
  uuid: string;
  invoiceNumber: string | null;
  memberId: number;
  memberNumber: string | null;
  memberName: string;
  orgUnitId: number;
  orgUnitName: string;
  duesName: string | null;
  amount: number;
  periodLabel: string | null;
  dueDate: string | null;
  status: "open" | "paid" | "void" | "overdue";
  createdAt: string;
}

export function generateInvoices(opts: {
  duesConfigurationId: number;
  periodLabel: string;
  dueDate: string | null;
  scopeOrgIds: number[] | "all";
  actorUserId: number;
}): { created: number; skipped: number; totalAmount: number } {
  const db = getDb();
  const cfg = db
    .prepare("SELECT * FROM dues_configurations WHERE id = ?")
    .get(opts.duesConfigurationId) as Record<string, unknown> | undefined;
  if (!cfg) throw new Error("Konfigurasi iuran tidak ditemukan.");
  if (Number(cfg.is_active) !== 1) {
    throw new Error("Konfigurasi iuran belum disahkan (nonaktif). Aktifkan lewat menu keuangan terlebih dahulu.");
  }
  const period = opts.periodLabel.trim();
  if (period.length < 1 || period.length > 40) throw new Error("Label periode wajib diisi (mis. 2026 atau 2026-S1).");

  const members = db
    .prepare(
      `SELECT id, user_id, full_name FROM members
        WHERE deleted_at IS NULL AND status = 'aktif'
        ${opts.scopeOrgIds === "all" ? "" : `AND org_unit_id IN (${opts.scopeOrgIds.map(() => "?").join(",")})`}
        ORDER BY id`
    )
    .all(...(opts.scopeOrgIds === "all" ? [] : opts.scopeOrgIds)) as Array<{
    id: number;
    user_id: number | null;
    full_name: string;
  }>;

  const notifStmt = db.prepare(
    `INSERT INTO notifications (user_id, title, body, category, link) VALUES (?, ?, ?, 'iuran', '/portal/iuran')`
  );

  let created = 0;
  let skipped = 0;
  let totalAmount = 0;
  const tx = db.transaction(() => {
    for (const m of members) {
      const exists = db
        .prepare(
          `SELECT 1 FROM invoices
            WHERE member_id = ? AND dues_configuration_id = ? AND period_label = ? AND status != 'void'`
        )
        .get(m.id, opts.duesConfigurationId, period);
      if (exists) {
        skipped++;
        continue;
      }
      const number = nextNumber("invoice", "INV");
      db.prepare(
        `INSERT INTO invoices (uuid, invoice_number, member_id, dues_configuration_id, amount, period_label, due_date, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'open')`
      ).run(
        crypto.randomUUID(),
        number,
        m.id,
        opts.duesConfigurationId,
        Number(cfg.amount),
        period,
        opts.dueDate
      );
      created++;
      totalAmount += Number(cfg.amount);
      if (m.user_id) {
        notifStmt.run(
          m.user_id,
          "Tagihan iuran baru",
          `Tagihan ${String(cfg.name)} periode ${period} sebesar Rp ${Number(cfg.amount).toLocaleString("id-ID")} telah diterbitkan.`
        );
      }
    }
  });
  tx();
  return { created, skipped, totalAmount };
}

export function listInvoices(filter?: { status?: string; search?: string; limit?: number }): InvoiceRow[] {
  const db = getDb();
  const limit = Math.min(Math.max(filter?.limit ?? 40, 1), 200);
  const cond: string[] = [];
  const params: unknown[] = [];
  if (filter?.status && ["open", "paid", "void", "overdue"].includes(filter.status)) {
    cond.push("i.status = ?");
    params.push(filter.status);
  }
  if (filter?.search && filter.search.trim()) {
    cond.push("(i.invoice_number LIKE ? OR m.full_name LIKE ? OR m.member_number LIKE ?)");
    const s = `%${filter.search.trim()}%`;
    params.push(s, s, s);
  }
  const rows = db
    .prepare(
      `SELECT i.*, m.full_name AS member_name, m.member_number, m.org_unit_id, o.name AS org_name,
              d.name AS dues_name
       FROM invoices i
        JOIN members m ON m.id = i.member_id
        JOIN organizations o ON o.id = m.org_unit_id
        LEFT JOIN dues_configurations d ON d.id = i.dues_configuration_id
       ${cond.length ? "WHERE " + cond.join(" AND ") : ""}
       ORDER BY i.id DESC LIMIT ${limit}`
    )
    .all(...params) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    uuid: String(r.uuid),
    invoiceNumber: (r.invoice_number as string) ?? null,
    memberId: Number(r.member_id),
    memberNumber: (r.member_number as string) ?? null,
    memberName: String(r.member_name),
    orgUnitId: Number(r.org_unit_id),
    orgUnitName: String(r.org_name),
    duesName: (r.dues_name as string) ?? null,
    amount: Number(r.amount),
    periodLabel: (r.period_label as string) ?? null,
    dueDate: (r.due_date as string) ?? null,
    status: String(r.status) as InvoiceRow["status"],
    createdAt: String(r.created_at),
  }));
}

export function voidInvoice(invoiceId: number): void {
  const db = getDb();
  const inv = db.prepare("SELECT status FROM invoices WHERE id = ?").get(invoiceId) as
    | { status: string }
    | undefined;
  if (!inv) throw new Error("Tagihan tidak ditemukan.");
  if (inv.status === "paid") throw new Error("Tagihan lunas tidak dapat dibatalkan.");
  db.prepare("UPDATE invoices SET status = 'void', updated_at = ? WHERE id = ?").run(now(), invoiceId);
}

/* ---------- Pembayaran & verifikasi ---------- */

export interface PaymentRow {
  id: number;
  uuid: string;
  invoiceId: number | null;
  invoiceNumber: string | null;
  memberId: number;
  memberName: string;
  memberNumber: string | null;
  amount: number;
  method: string;
  status: string;
  createdAt: string;
  verifiedAt: string | null;
}

export function recordPayment(opts: {
  invoiceId: number;
  amount?: number;
  method: "transfer_manual" | "gateway" | "tunai" | "lainnya";
  actorUserId: number;
}): { paymentId: number; uuid: string } {
  const db = getDb();
  const inv = db
    .prepare(
      `SELECT i.*, m.full_name, m.user_id FROM invoices i JOIN members m ON m.id = i.member_id WHERE i.id = ?`
    )
    .get(opts.invoiceId) as Record<string, unknown> | undefined;
  if (!inv) throw new Error("Tagihan tidak ditemukan.");
  if (inv.status !== "open") throw new Error("Hanya tagihan berstatus terbuka yang dapat dibayar.");
  const amount = opts.amount !== undefined ? Math.floor(Number(opts.amount)) : Number(inv.amount);
  if (!Number.isFinite(amount) || amount <= 0) throw new Error("Nominal pembayaran tidak valid.");
  if (amount !== Number(inv.amount)) {
    throw new Error(
      `Nominal pembayaran harus sama dengan tagihan (Rp ${Number(inv.amount).toLocaleString("id-ID")}).`
    );
  }
  const pending = db
    .prepare(`SELECT 1 FROM payments WHERE invoice_id = ? AND status = 'menunggu_verifikasi'`)
    .get(opts.invoiceId);
  if (pending) throw new Error("Masih ada pembayaran menunggu verifikasi untuk tagihan ini.");
  const uuid = crypto.randomUUID();
  const info = db
    .prepare(
      `INSERT INTO payments (uuid, invoice_id, member_id, amount, method, status, created_at)
       VALUES (?, ?, ?, ?, ?, 'menunggu_verifikasi', ?)`
    )
    .run(uuid, opts.invoiceId, Number(inv.member_id), amount, opts.method, now());
  void opts.actorUserId;
  return { paymentId: Number(info.lastInsertRowid), uuid };
}

export function verifyPayment(opts: {
  paymentId: number;
  approve: boolean;
  reason?: string;
  actorUserId: number;
}): { invoiceNumber: string | null; receiptNumber: string | null } {
  const db = getDb();
  const pay = db
    .prepare(
      `SELECT p.*, i.status AS invoice_status, i.invoice_number, i.dues_configuration_id, m.user_id AS member_user_id
       FROM payments p
        LEFT JOIN invoices i ON i.id = p.invoice_id
        JOIN members m ON m.id = p.member_id
       WHERE p.id = ?`
    )
    .get(opts.paymentId) as Record<string, unknown> | undefined;
  if (!pay) throw new Error("Pembayaran tidak ditemukan.");
  if (pay.status !== "menunggu_verifikasi") throw new Error("Pembayaran sudah diverifikasi/ditolak sebelumnya.");

  if (!opts.approve) {
    const reason = (opts.reason ?? "").trim();
    if (reason.length < 3) throw new Error("Alasan penolakan wajib diisi (min. 3 karakter).");
    const tx = db.transaction(() => {
      db.prepare(`UPDATE payments SET status = 'ditolak', verified_by = ?, verified_at = ?, gateway_ref = ? WHERE id = ?`).run(
        opts.actorUserId,
        now(),
        `ditolak: ${reason.slice(0, 180)}`,
        opts.paymentId
      );
    });
    tx();
    return { invoiceNumber: (pay.invoice_number as string) ?? null, receiptNumber: null };
  }

  let receiptNumber: string | null = null;
  const tx = db.transaction(() => {
    db.prepare(`UPDATE payments SET status = 'terverifikasi', verified_by = ?, verified_at = ? WHERE id = ?`).run(
      opts.actorUserId,
      now(),
      opts.paymentId
    );
    if (pay.invoice_id) {
      db.prepare(`UPDATE invoices SET status = 'paid', updated_at = ? WHERE id = ?`).run(now(), Number(pay.invoice_id));
    }
    // Kuitansi
    receiptNumber = nextNumber("receipt", "RCP");
    db.prepare(`INSERT INTO receipts (payment_id, receipt_number, issued_at, issued_by) VALUES (?, ?, ?, ?)`).run(
      opts.paymentId,
      receiptNumber,
      now(),
      opts.actorUserId
    );
    // Transaksi kas otomatis (penerimaan iuran)
    const cfgName = pay.dues_configuration_id
      ? (db.prepare("SELECT name FROM dues_configurations WHERE id = ?").get(Number(pay.dues_configuration_id)) as
          | { name: string }
          | undefined)?.name
      : undefined;
    const trxNumber = nextNumber("trx", "TRX");
    db.prepare(
      `INSERT INTO financial_transactions (uuid, transaction_number, type, category, amount, note, payment_id, recorded_by, transaction_date)
       VALUES (?, ?, 'penerimaan', ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      trxNumber,
      cfgName ?? "iuran",
      Number(pay.amount),
      `Pembayaran tagihan ${(pay.invoice_number as string) ?? "-"}`,
      opts.paymentId,
      opts.actorUserId,
      now().slice(0, 10)
    );
    // Notifikasi anggota
    if (pay.member_user_id) {
      db.prepare(
        `INSERT INTO notifications (user_id, title, body, category, link) VALUES (?, ?, ?, 'iuran', '/portal/iuran')`
      ).run(
        Number(pay.member_user_id),
        "Pembayaran iuran diverifikasi",
        `Pembayaran Rp ${Number(pay.amount).toLocaleString("id-ID")} telah diverifikasi. Kuitansi ${receiptNumber}.`
      );
    }
  });
  tx();
  return { invoiceNumber: (pay.invoice_number as string) ?? null, receiptNumber };
}

export function listPendingPayments(limit = 30): PaymentRow[] {
  return listPayments("menunggu_verifikasi", limit);
}

export function listPayments(status?: string, limit = 30): PaymentRow[] {
  const db = getDb();
  const cond = status ? "WHERE p.status = ?" : "";
  const params = status ? [status] : [];
  const rows = db
    .prepare(
      `SELECT p.*, i.invoice_number, m.full_name AS member_name, m.member_number
       FROM payments p
        LEFT JOIN invoices i ON i.id = p.invoice_id
        JOIN members m ON m.id = p.member_id
       ${cond}
       ORDER BY p.id DESC LIMIT ?`
    )
    .all(...params, Math.min(Math.max(limit, 1), 100)) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    uuid: String(r.uuid),
    invoiceId: r.invoice_id === null ? null : Number(r.invoice_id),
    invoiceNumber: (r.invoice_number as string) ?? null,
    memberId: Number(r.member_id),
    memberName: String(r.member_name),
    memberNumber: (r.member_number as string) ?? null,
    amount: Number(r.amount),
    method: String(r.method),
    status: String(r.status),
    createdAt: String(r.created_at),
    verifiedAt: (r.verified_at as string) ?? null,
  }));
}

/* ---------- Buku kas (transaksi umum) ---------- */

export interface TransactionRow {
  id: number;
  transactionNumber: string | null;
  type: "penerimaan" | "pengeluaran";
  category: string | null;
  amount: number;
  note: string | null;
  transactionDate: string;
  createdAt: string;
}

export function addTransaction(opts: {
  type: "penerimaan" | "pengeluaran";
  category: string;
  amount: number;
  note: string | null;
  transactionDate: string;
  organizationId: number | null;
  actorUserId: number;
}): { id: number; transactionNumber: string } {
  if (!["penerimaan", "pengeluaran"].includes(opts.type)) throw new Error("Jenis transaksi tidak dikenal.");
  const amount = Math.floor(Number(opts.amount));
  if (!Number.isFinite(amount) || amount <= 0) throw new Error("Nominal transaksi harus lebih dari 0.");
  if (opts.category.trim().length < 3) throw new Error("Kategori transaksi minimal 3 karakter.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(opts.transactionDate)) throw new Error("Tanggal transaksi tidak valid.");
  const number = nextNumber("trx", "TRX");
  const info = getDb()
    .prepare(
      `INSERT INTO financial_transactions (uuid, transaction_number, type, category, amount, organization_id, note, recorded_by, transaction_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      crypto.randomUUID(),
      number,
      opts.type,
      opts.category.trim(),
      amount,
      opts.organizationId,
      opts.note,
      opts.actorUserId,
      opts.transactionDate
    );
  return { id: Number(info.lastInsertRowid), transactionNumber: number };
}

export function listTransactions(limit = 25): TransactionRow[] {
  const rows = getDb()
    .prepare(`SELECT * FROM financial_transactions ORDER BY id DESC LIMIT ?`)
    .all(Math.min(Math.max(limit, 1), 100)) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    transactionNumber: (r.transaction_number as string) ?? null,
    type: String(r.type) as "penerimaan" | "pengeluaran",
    category: (r.category as string) ?? null,
    amount: Number(r.amount),
    note: (r.note as string) ?? null,
    transactionDate: String(r.transaction_date),
    createdAt: String(r.created_at),
  }));
}

/* ---------- Ringkasan ---------- */

export interface FinanceSummary {
  verifiedIncome: number;
  pendingPaymentCount: number;
  openInvoiceCount: number;
  openInvoiceAmount: number;
  paidInvoiceCount: number;
  expenseTotal: number;
  cashBalance: number;
}

export function financeSummary(): FinanceSummary {
  const db = getDb();
  const verifiedIncome = (db
    .prepare(`SELECT coalesce(sum(amount),0) s FROM payments WHERE status = 'terverifikasi'`)
    .get() as { s: number }).s;
  const pendingPaymentCount = (db
    .prepare(`SELECT count(*) c FROM payments WHERE status = 'menunggu_verifikasi'`)
    .get() as { c: number }).c;
  const open = db
    .prepare(`SELECT count(*) c, coalesce(sum(amount),0) s FROM invoices WHERE status = 'open'`)
    .get() as { c: number; s: number };
  const paidInvoiceCount = (db.prepare(`SELECT count(*) c FROM invoices WHERE status = 'paid'`).get() as { c: number }).c;
  const incomeTrx = (db
    .prepare(`SELECT coalesce(sum(amount),0) s FROM financial_transactions WHERE type = 'penerimaan'`)
    .get() as { s: number }).s;
  const expenseTotal = (db
    .prepare(`SELECT coalesce(sum(amount),0) s FROM financial_transactions WHERE type = 'pengeluaran'`)
    .get() as { s: number }).s;
  return {
    verifiedIncome,
    pendingPaymentCount,
    openInvoiceCount: open.c,
    openInvoiceAmount: open.s,
    paidInvoiceCount: paidInvoiceCount,
    expenseTotal,
    cashBalance: incomeTrx - expenseTotal,
  };
}

/* ---------- Tagihan anggota (portal) ---------- */

export interface MemberInvoiceView extends InvoiceRow {
  receiptNumber: string | null;
  paidAt: string | null;
}

export function listMemberInvoices(memberId: number): MemberInvoiceView[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT i.*, d.name AS dues_name, o.name AS org_name, m.member_number, m.full_name AS member_name,
        (SELECT r.receipt_number FROM receipts r JOIN payments p ON p.id = r.payment_id
          WHERE p.invoice_id = i.id AND p.status = 'terverifikasi' ORDER BY r.id DESC LIMIT 1) AS receipt_number,
        (SELECT p.verified_at FROM payments p WHERE p.invoice_id = i.id AND p.status = 'terverifikasi'
          ORDER BY p.id DESC LIMIT 1) AS paid_at
       FROM invoices i
        LEFT JOIN dues_configurations d ON d.id = i.dues_configuration_id
        JOIN members m ON m.id = i.member_id
        JOIN organizations o ON o.id = m.org_unit_id
       WHERE i.member_id = ?
       ORDER BY i.id DESC LIMIT 50`
    )
    .all(memberId) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    uuid: String(r.uuid),
    invoiceNumber: (r.invoice_number as string) ?? null,
    memberId,
    memberNumber: (r.member_number as string) ?? null,
    memberName: String(r.member_name),
    orgUnitId: Number(r.org_unit_id),
    orgUnitName: String(r.org_name),
    duesName: (r.dues_name as string) ?? null,
    amount: Number(r.amount),
    periodLabel: (r.period_label as string) ?? null,
    dueDate: (r.due_date as string) ?? null,
    status: String(r.status) as InvoiceRow["status"],
    createdAt: String(r.created_at),
    receiptNumber: (r.receipt_number as string) ?? null,
    paidAt: (r.paid_at as string) ?? null,
  }));
}
