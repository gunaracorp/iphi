/**
 * PENGUJIAN END-TO-END SIPHI — TAHAP 5: KEUANGAN/IURAN + KEGIATAN & QR CHECK-IN
 * 1) Keuangan: konfigurasi iuran (disahkan) → tagihan → pembayaran → verifikasi
 *    → kuitansi + kas otomatis → penolakan → transaksi manual → portal iuran
 * 2) Kegiatan: buat → publik agenda → pendaftaran anggota → QR check-in
 *    (token kriptografis) & manual (nomor anggota) → walk-in → kuota → status
 * 3) RBAC & audit
 * Jalankan: node scripts/e2e-phase5.mjs   (server dev :3000 harus hidup)
 */
import Database from "better-sqlite3";
import { readFileSync } from "node:fs";
import { decryptFromStorage } from "../src/lib/security.ts";
import "./lib/env-loader.mjs";

const BASE = "http://127.0.0.1:3000";
const db = new Database("data/siphi.db");
db.pragma("journal_mode = WAL");

let pass = 0, fail = 0;
function ok(name, cond, extra = "") {
  if (cond) { pass++; console.log(`  PASS  ${name}${extra ? " — " + extra : ""}`); }
  else { fail++; console.log(`  FAIL  ${name}${extra ? " — " + extra : ""}`); }
}

function jarFetch(url, opts = {}, jar) {
  const headers = { ...(opts.headers || {}) };
  if (jar?.cookie) headers.cookie = jar.cookie;
  if (opts.body && !headers["content-type"] && !(opts.body instanceof FormData)) {
    headers["content-type"] = "application/json";
  }
  return fetch(BASE + url, { ...opts, headers, redirect: "manual" }).then(async (res) => {
    const setc = res.headers.getSetCookie?.() ?? [];
    for (const c of setc) {
      const [pair] = c.split(";");
      const [k, v] = pair.split("=");
      if (jar) jar.cookie = `${k}=${v}`;
    }
    return res;
  });
}

async function login(identifier, password) {
  const jar = {};
  const res = await jarFetch("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ identifier, password }),
  }, jar);
  const d = await res.json().catch(() => ({}));
  return { jar, ok: res.ok && d.ok, redirect: d.redirect };
}

function readCreds() {
  const txt = readFileSync("docs/INITIAL-CREDENTIALS-DEV.txt", "utf8");
  const out = {};
  const re = /Login\s+:\s+(\S+)\s*\n\s*Password:\s+(\S+)/g;
  let m;
  while ((m = re.exec(txt)) !== null) out[m[1]] = m[2];
  return out;
}
const CREDS = readCreds();
const RUN = Date.now().toString(36).slice(-5).toUpperCase(); // kode iuran di-uppercase server

/* Bersihkan data uji sisa run sebelumnya (urutan aman FK) */
function cleanupPreviousRun() {
  const ujiCfg = "SELECT id FROM dues_configurations WHERE code LIKE 'IURAN-UJI-%'";
  db.exec(`
    DELETE FROM receipts WHERE payment_id IN (SELECT p.id FROM payments p WHERE p.invoice_id IN (SELECT id FROM invoices WHERE dues_configuration_id IN (${ujiCfg})));
    DELETE FROM financial_transactions WHERE payment_id IN (SELECT p.id FROM payments p WHERE p.invoice_id IN (SELECT id FROM invoices WHERE dues_configuration_id IN (${ujiCfg})));
    DELETE FROM financial_transactions WHERE category LIKE 'Kategori Uji%';
    DELETE FROM payments WHERE invoice_id IN (SELECT id FROM invoices WHERE dues_configuration_id IN (${ujiCfg}));
    DELETE FROM invoices WHERE dues_configuration_id IN (${ujiCfg});
    DELETE FROM dues_configurations WHERE code LIKE 'IURAN-UJI-%';
    DELETE FROM event_attendance WHERE event_id IN (SELECT id FROM events WHERE title LIKE '%(uji-%');
    DELETE FROM event_registrations WHERE event_id IN (SELECT id FROM events WHERE title LIKE '%(uji-%');
    DELETE FROM events WHERE title LIKE '%(uji-%';
  `);
}
cleanupPreviousRun();

/* Login SEKALI per pengguna dan pakai ulang sesi — rate limit login
   10 percobaan/10 menit/IP (proteksi brute force) tidak boleh terpicu. */
const sa = await login("superadmin@siphi-dev.local", CREDS["superadmin@siphi-dev.local"]);
const dm = await login("anggota.demo@siphi-dev.local", CREDS["anggota.demo@siphi-dev.local"]);
const op = await login("operator.pusat@siphi-dev.local", CREDS["operator.pusat@siphi-dev.local"]);

const activeMemberCount = db
  .prepare("SELECT count(*) c FROM members WHERE deleted_at IS NULL AND status = 'aktif'")
  .get().c;
ok("Terdapat anggota aktif untuk pengujian", activeMemberCount >= 6, `${activeMemberCount} anggota aktif`);
ok("Login super admin", sa.ok && sa.redirect === "/admin");
ok("Login anggota demo", dm.ok && dm.redirect === "/portal");
ok("Login operator pusat", op.ok);

/* ================= 1. KEUANGAN & IURAN ================= */
console.log("\n== 1. Keuangan: konfigurasi → pengesahan → tagihan → pembayaran → verifikasi ==");

let duesId = null;
{
  const res = await jarFetch("/api/admin/dues", {
    method: "POST",
    body: JSON.stringify({
      code: `IURAN-UJI-${RUN}`,
      name: "Iuran Uji Tahap 5",
      amount: 250000,
      period: "tahunan",
      organization_id: "",
    }),
  }, sa.jar);
  const d = await res.json().catch(() => ({}));
  duesId = d.duesId;
  ok("Buat konfigurasi iuran baru", res.ok && d.ok, `id: ${duesId}`);
  const row = db.prepare("SELECT is_active FROM dues_configurations WHERE id = ?").get(duesId);
  ok("Iuran baru NONAKTIF (belum disahkan pengurus)", row?.is_active === 0);
}

{
  // Tagihan atas iuran yang belum disahkan harus ditolak
  const res = await jarFetch("/api/admin/invoices", {
    method: "POST",
    body: JSON.stringify({ dues_configuration_id: duesId, period_label: `2026-UJI-${RUN}` }),
  }, sa.jar);
  ok("Terbitkan tagihan atas iuran belum disahkan ditolak 400", res.status === 400);
}

{
  const res = await jarFetch(`/api/admin/dues/${duesId}/action`, {
    method: "POST",
    body: JSON.stringify({ action: "aktifkan" }),
  }, sa.jar);
  ok("Sahkan & aktifkan iuran (keputusan pengurus)", res.ok && (await res.json()).ok);
}

let gen1 = null;
{
  const res = await jarFetch("/api/admin/invoices", {
    method: "POST",
    body: JSON.stringify({
      dues_configuration_id: duesId,
      period_label: `2026-UJI-${RUN}`,
      due_date: "2026-12-31",
    }),
  }, sa.jar);
  gen1 = await res.json().catch(() => ({}));
  ok("Terbitkan tagihan massal untuk anggota aktif", res.ok && gen1.ok, `${gen1.created} dibuat, ${gen1.skipped} dilewati`);
  ok("Jumlah tagihan = anggota aktif dalam scope", gen1.created === activeMemberCount, `dibuat ${gen1.created} vs ${activeMemberCount}`);

  const inv = db.prepare(
    `SELECT invoice_number FROM invoices WHERE dues_configuration_id = ? ORDER BY id LIMIT 1`
  ).get(duesId);
  ok("Nomor tagihan transaksional INV-YYYY-NNNNNN", /^INV-\d{4}-\d{6}$/.test(inv?.invoice_number ?? ""), inv?.invoice_number);

  const res2 = await jarFetch("/api/admin/invoices", {
    method: "POST",
    body: JSON.stringify({ dues_configuration_id: duesId, period_label: `2026-UJI-${RUN}` }),
  }, sa.jar);
  const gen2 = await res2.json().catch(() => ({}));
  ok("Terbit ulang periode sama: semua dilewati (tanpa duplikasi)", res2.ok && gen2.created === 0 && gen2.skipped === gen1.created, `skipped ${gen2.skipped} dari ${gen1.created}`);
}

// Tagihan anggota demo (punya akun portal) — pembayaran + verifikasi
let demoInvoice = null;
{
  demoInvoice = db.prepare(
    `SELECT i.id, i.amount, i.invoice_number FROM invoices i
      JOIN members m ON m.id = i.member_id
      JOIN users u ON u.id = m.user_id
     WHERE u.email = 'anggota.demo@siphi-dev.local' AND i.dues_configuration_id = ? AND i.status = 'open'`
  ).get(duesId);
  ok("Tagihan anggota demo tersedia", Boolean(demoInvoice), demoInvoice?.invoice_number);

  const notif = db.prepare(
    `SELECT count(*) c FROM notifications WHERE user_id = (SELECT id FROM users WHERE email = 'anggota.demo@siphi-dev.local') AND category = 'iuran' AND title = 'Tagihan iuran baru'`
  ).get().c;
  ok("Notifikasi tagihan masuk ke portal anggota", notif >= 1);

  // Nominal tidak sesuai ditolak
  const bad = await jarFetch("/api/admin/payments", {
    method: "POST",
    body: JSON.stringify({ invoice_id: demoInvoice.id, amount: 1000, method: "tunai" }),
  }, sa.jar);
  ok("Pembayaran nominal tidak sesuai ditolak", bad.status === 400);

  const res = await jarFetch("/api/admin/payments", {
    method: "POST",
    body: JSON.stringify({ invoice_id: demoInvoice.id, method: "transfer_manual" }),
  }, sa.jar);
  const d = await res.json().catch(() => ({}));
  ok("Catat pembayaran (menunggu verifikasi)", res.ok && d.ok, d.uuid);

  const dup = await jarFetch("/api/admin/payments", {
    method: "POST",
    body: JSON.stringify({ invoice_id: demoInvoice.id, method: "tunai" }),
  }, sa.jar);
  ok("Pembayaran ganda saat masih menunggu verifikasi ditolak", dup.status === 400);

  const payId = db.prepare(`SELECT id FROM payments WHERE uuid = ?`).get(d.uuid).id;
  const ver = await jarFetch(`/api/admin/payments/${payId}/action`, {
    method: "POST",
    body: JSON.stringify({ action: "verifikasi" }),
  }, sa.jar);
  const vd = await ver.json().catch(() => ({}));
  ok("Verifikasi pembayaran → lunas", ver.ok && vd.ok, `kuitansi: ${vd.receiptNumber}`);

  const invRow = db.prepare("SELECT status FROM invoices WHERE id = ?").get(demoInvoice.id);
  ok("Tagihan menjadi lunas", invRow?.status === "paid");
  const payRow = db.prepare("SELECT status, verified_at FROM payments WHERE id = ?").get(payId);
  ok("Pembayaran terverifikasi", payRow?.status === "terverifikasi" && Boolean(payRow.verified_at));
  const rcp = db.prepare("SELECT receipt_number FROM receipts WHERE payment_id = ?").get(payId);
  ok("Kuitansi diterbitkan (RCP-YYYY-NNNNNN)", /^RCP-\d{4}-\d{6}$/.test(rcp?.receipt_number ?? ""), rcp?.receipt_number);
  const trx = db.prepare(
    `SELECT transaction_number, type, amount, payment_id FROM financial_transactions WHERE payment_id = ?`
  ).get(payId);
  ok("Transaksi kas penerimaan otomatis (TRX-YYYY-NNNNNN)", /^TRX-\d{4}-\d{6}$/.test(trx?.transaction_number ?? "") && trx?.type === "penerimaan" && trx?.amount === demoInvoice.amount, trx?.transaction_number);
}

// Alur penolakan pada tagihan anggota lain
{
  const other = db.prepare(
    `SELECT i.id FROM invoices i WHERE i.dues_configuration_id = ? AND i.status = 'open' AND i.id != ? LIMIT 1`
  ).get(duesId, demoInvoice.id);
  const res = await jarFetch("/api/admin/payments", {
    method: "POST",
    body: JSON.stringify({ invoice_id: other.id, method: "tunai" }),
  }, sa.jar);
  const d = await res.json().catch(() => ({}));
  ok("Catat pembayaran kedua (untuk alur tolak)", res.ok && d.ok);
  const payId = db.prepare(`SELECT id FROM payments WHERE uuid = ?`).get(d.uuid).id;
  const rej = await jarFetch(`/api/admin/payments/${payId}/action`, {
    method: "POST",
    body: JSON.stringify({ action: "tolak", reason: "Bukti transfer tidak jelas (uji)" }),
  }, sa.jar);
  ok("Pembayaran ditolak dengan alasan", rej.ok && (await rej.json()).ok);
  const row = db.prepare("SELECT status FROM payments WHERE id = ?").get(payId);
  ok("Status pembayaran menjadi ditolak", row?.status === "ditolak");
  const invRow = db.prepare("SELECT status FROM invoices WHERE id = ?").get(other.id);
  ok("Tagihan tetap terbuka setelah penolakan", invRow?.status === "open");
}

// Transaksi kas manual (pengeluaran)
{
  const res = await jarFetch("/api/admin/transactions", {
    method: "POST",
    body: JSON.stringify({
      type: "pengeluaran",
      category: `Kategori Uji ${RUN}`,
      amount: 75000,
      note: "Pengeluaran uji Tahap 5",
      transaction_date: new Date().toISOString().slice(0, 10),
      organization_id: "",
    }),
  }, sa.jar);
  const d = await res.json().catch(() => ({}));
  ok("Catat pengeluaran kas manual", res.ok && d.ok, d.transactionNumber);
  ok("Nomor transaksi TRX-YYYY-NNNNNN", /^TRX-\d{4}-\d{6}$/.test(d.transactionNumber ?? ""));
}

// Halaman admin keuangan + RBAC
{
  const page = await jarFetch("/admin/keuangan", {}, sa.jar);
  const html = await page.text();
  ok("Halaman /admin/keuangan terbuka", page.status === 200 && html.includes("Keuangan"));
  const hasDues = html.includes(`IURAN-UJI-${RUN}`);
  const hasInv = html.includes("INV-");
  ok("Menampilkan jenis iuran & tagihan", hasDues && hasInv);
}

/* ================= 2. KEGIATAN & QR CHECK-IN ================= */
console.log("\n== 2. Kegiatan: buat → publik → daftar → QR check-in → kuota ==");
let evUuid = null;
const EVENT_TITLE = `Musyawarah Kerja Uji Tahap 5 (uji-${RUN})`;
{
  const wilayah = db.prepare("SELECT id FROM organizations WHERE level='wilayah' AND is_active=1 LIMIT 1").get();
  const res = await jarFetch("/api/admin/events", {
    method: "POST",
    body: JSON.stringify({
      title: EVENT_TITLE,
      description: "Kegiatan uji end-to-end modul kegiatan & QR check-in.",
      location: "Auditorium Uji",
      start_at: "2026-12-20T08:00",
      end_at: "2026-12-20T15:00",
      quota: 2,
      organization_id: wilayah.id,
      is_published: true,
    }),
  }, sa.jar);
  const d = await res.json().catch(() => ({}));
  evUuid = d.uuid;
  ok("Buat kegiatan (kuota 2, terbuka, publik)", res.ok && d.ok, evUuid);

  const pub = await fetch(BASE + "/agenda");
  const pubHtml = await pub.text();
  ok("Kegiatan tampil di agenda publik", pub.status === 200 && pubHtml.includes(EVENT_TITLE));

  const detail = await jarFetch(`/admin/kegiatan/${evUuid}`, {}, sa.jar);
  const html = await detail.text();
  ok("Halaman detail kegiatan terbuka", detail.status === 200 && html.includes("Check-in Peserta"));
}

// Portal: anggota demo mendaftar
{
  const res = await jarFetch("/api/portal/events/register", {
    method: "POST",
    body: JSON.stringify({ event_uuid: evUuid }),
  }, dm.jar);
  ok("Anggota mendaftar kegiatan dari portal", res.ok && (await res.json()).ok);

  const dup = await jarFetch("/api/portal/events/register", {
    method: "POST",
    body: JSON.stringify({ event_uuid: evUuid }),
  }, dm.jar);
  ok("Pendaftaran ganda ditolak 409", dup.status === 409);

  const portalPage = await jarFetch("/portal/kegiatan", {}, dm.jar);
  const html = await portalPage.text();
  ok("Portal kegiatan menampilkan kegiatan & status terdaftar", portalPage.status === 200 && html.includes(EVENT_TITLE) && html.includes("Sudah terdaftar"));
}

// Check-in QR: token KTA anggota demo (terdaftar)
let demoQrToken = null;
{
  const enc = db.prepare(
    `SELECT q.token_encrypted FROM qr_tokens q
      JOIN membership_cards c ON c.id = q.card_id
      JOIN members m ON m.id = c.member_id
      JOIN users u ON u.id = m.user_id
     WHERE u.email = 'anggota.demo@siphi-dev.local' AND q.status = 'active' AND c.status = 'active'
     ORDER BY q.id DESC LIMIT 1`
  ).get();
  demoQrToken = decryptFromStorage(enc?.token_encrypted ?? "");
  ok("Token QR KTA anggota demo terdekripsi (server berwenang)", Boolean(demoQrToken) && demoQrToken.length >= 40);

  const res = await jarFetch(`/api/admin/events/${evUuid}/checkin`, {
    method: "POST",
    body: JSON.stringify({ qr_token: demoQrToken }),
  }, sa.jar);
  const d = await res.json().catch(() => ({}));
  ok("Check-in via QR KTA (terdaftar)", res.ok && d.ok, `${d.memberName} · walk-in: ${d.walkIn}`);
  ok("Bukan walk-in (sudah terdaftar)", d.walkIn === false);

  const att = db.prepare(`SELECT method FROM event_attendance WHERE event_id = (SELECT id FROM events WHERE uuid = ?)`).all(evUuid);
  ok("Metode kehadiran QR tercatat", att.some((a) => a.method === "qr"));

  const again = await jarFetch(`/api/admin/events/${evUuid}/checkin`, {
    method: "POST",
    body: JSON.stringify({ qr_token: demoQrToken }),
  }, sa.jar);
  ok("Check-in ganda ditolak (sudah hadir)", again.status === 409);
}

// Walk-in via QR anggota lain (tidak terdaftar) — kuota masih 1 sisa
let walkInMemberNumber = null;
{
  const row = db.prepare(
    `SELECT m.member_number, m.id FROM members m
      JOIN membership_cards c ON c.member_id = m.id
      JOIN qr_tokens q ON q.card_id = c.id
     WHERE q.status = 'active' AND c.status = 'active' AND m.deleted_at IS NULL
       AND m.user_id IS NULL
     GROUP BY m.id LIMIT 1`
  ).get();
  walkInMemberNumber = row?.member_number;
  const enc = db.prepare(
    `SELECT q.token_encrypted FROM qr_tokens q
      JOIN membership_cards c ON c.id = q.card_id
      JOIN members m ON m.id = c.member_id
     WHERE m.member_number = ? AND q.status = 'active' AND c.status = 'active'
     ORDER BY q.id DESC LIMIT 1`
  ).get(walkInMemberNumber);
  const token = decryptFromStorage(enc?.token_encrypted ?? "");

  const res = await jarFetch(`/api/admin/events/${evUuid}/checkin`, {
    method: "POST",
    body: JSON.stringify({ qr_token: token }),
  }, sa.jar);
  const d = await res.json().catch(() => ({}));
  ok("Walk-in via QR otomatis didaftarkan", res.ok && d.ok && d.walkIn === true, `${d.memberName}`);

  // Kuota 2 sudah penuh — peserta ketiga harus ditolak
  const third = db.prepare(
    `SELECT member_number FROM members WHERE deleted_at IS NULL AND status='aktif' AND member_number NOT IN (?, (SELECT m2.member_number FROM members m2 JOIN users u2 ON u2.id = m2.user_id WHERE u2.email='anggota.demo@siphi-dev.local')) LIMIT 1`
  ).get(walkInMemberNumber);
  const res3 = await jarFetch(`/api/admin/events/${evUuid}/checkin`, {
    method: "POST",
    body: JSON.stringify({ member_number: third.member_number }),
  }, sa.jar);
  ok("Check-in melebihi kuota ditolak", res3.status === 409);
}

// QR tidak valid ditolak
{
  const res = await jarFetch(`/api/admin/events/${evUuid}/checkin`, {
    method: "POST",
    body: JSON.stringify({ qr_token: "token-palsu-tidak-terdaftar" }),
  }, sa.jar);
  ok("QR tidak dikenali ditolak", res.status === 409);
}

// Status kegiatan: tutup → check-in ditolak → selesai
{
  const tutup = await jarFetch(`/api/admin/events/${evUuid}/action`, {
    method: "POST",
    body: JSON.stringify({ action: "tutup" }),
  }, sa.jar);
  ok("Tutup pendaftaran kegiatan", tutup.ok && (await tutup.json()).ok);

  const tryCheckIn = await jarFetch(`/api/admin/events/${evUuid}/checkin`, {
    method: "POST",
    body: JSON.stringify({ member_number: walkInMemberNumber }),
  }, sa.jar);
  ok("Check-in setelah kegiatan ditutup ditolak", tryCheckIn.status === 409);

  const selesai = await jarFetch(`/api/admin/events/${evUuid}/action`, {
    method: "POST",
    body: JSON.stringify({ action: "selesai" }),
  }, sa.jar);
  ok("Tandai kegiatan selesai", selesai.ok && (await selesai.json()).ok);
  const row = db.prepare("SELECT status FROM events WHERE uuid = ?").get(evUuid);
  ok("Status kegiatan done", row?.status === "done");
}

// Kegiatan kedua: batalkan pendaftaran & daftar lagi (portal)
{
  const wilayah = db.prepare("SELECT id FROM organizations WHERE level='wilayah' AND is_active=1 LIMIT 1").get();
  const resCreate = await jarFetch("/api/admin/events", {
    method: "POST",
    body: JSON.stringify({
      title: `Kajian Bulanan Uji Tahap 5 (uji-${RUN})`,
      location: "Masjid Uji",
      start_at: "2026-12-28T09:00",
      quota: "",
      organization_id: wilayah.id,
      is_published: true,
    }),
  }, sa.jar);
  const ev2 = (await resCreate.json().catch(() => ({}))).uuid;

  await jarFetch("/api/portal/events/register", { method: "POST", body: JSON.stringify({ event_uuid: ev2 }) }, dm.jar);
  const cancel = await jarFetch("/api/portal/events/cancel", { method: "POST", body: JSON.stringify({ event_uuid: ev2 }) }, dm.jar);
  ok("Anggota membatalkan pendaftaran", cancel.ok && (await cancel.json()).ok);
  const reg = db.prepare(`SELECT status FROM event_registrations WHERE event_id = (SELECT id FROM events WHERE uuid = ?)`).get(ev2);
  ok("Status pendaftaran dibatalkan di database", reg?.status === "cancelled");
  const re = await jarFetch("/api/portal/events/register", { method: "POST", body: JSON.stringify({ event_uuid: ev2 }) }, dm.jar);
  ok("Daftar kembali setelah batal", re.ok && (await re.json()).ok);
}

/* ================= 3. RBAC, PORTAL & AUDIT ================= */
console.log("\n== 3. RBAC, portal iuran, dan jejak audit ==");
{
  const res = await jarFetch("/api/admin/dues", {
    method: "POST",
    body: JSON.stringify({ code: `IURAN-OP-${RUN}`, name: "Tanpa Izin", amount: 1000, period: "tahunan" }),
  }, op.jar);
  ok("Operator (tanpa finance.manage) ditolak 403", res.status === 403);

  const evRes = await jarFetch("/api/admin/events", {
    method: "POST",
    body: JSON.stringify({ title: "Tanpa Izin Kegiatan", start_at: "2026-12-25T09:00", organization_id: 1 }),
  }, op.jar);
  ok("Operator (tanpa event.manage) ditolak 403 buat kegiatan", evRes.status === 403);

  const finPage = await jarFetch("/admin/keuangan", {}, op.jar);
  const finHtml = await finPage.text();
  ok("Operator melihat pesan izin keuangan", finPage.status === 200 && finHtml.includes("tidak memiliki izin melihat modul keuangan"));
}

{
  const page = await jarFetch("/portal/iuran", {}, dm.jar);
  const html = await page.text();
  ok("Portal iuran anggota terbuka", page.status === 200 && html.includes("Iuran Saya"));
  ok("Portal menampilkan nomor tagihan & status lunas", html.includes("INV-") && html.includes("Lunas"));
  ok("Portal menampilkan kuitansi", html.includes("RCP-"));
}

{
  const audits = db
    .prepare("SELECT action FROM audit_logs WHERE action LIKE 'finance.%' OR action LIKE 'event.%'")
    .all()
    .map((r) => r.action);
  const s = new Set(audits);
  ok("Audit: konfigurasi iuran tercatat", s.has("finance.dues_create") && s.has("finance.dues_aktifkan"));
  ok("Audit: tagihan, pembayaran, verifikasi tercatat", s.has("finance.invoice_generate") && s.has("finance.payment_record") && s.has("finance.payment_verify"));
  ok("Audit: penolakan & transaksi kas tercatat", s.has("finance.payment_reject") && s.has("finance.transaction_create"));
  ok("Audit: kegiatan, check-in, pendaftaran portal tercatat", s.has("event.create") && s.has("event.checkin") && s.has("event.portal_register") && s.has("event.portal_cancel"));
}

console.log(`\n========== HASIL TAHAP 5: ${pass} PASS, ${fail} FAIL ==========`);
process.exit(fail === 0 ? 0 : 1);
