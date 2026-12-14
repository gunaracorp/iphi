/**
 * PENGUJIAN END-TO-END SIPHI — Tahap verifikasi berikutnya:
 * 1) Login super admin → setujui 3 permohonan demo → KTA terbit otomatis (PDF/PNG)
 * 2) CMS: logo resmi, pengaturan data resmi organisasi, kebijakan masa berlaku KTA
 * 3) Tahap 4: pengurus/SK/masa bakti/unit organisasi + RBAC + audit
 * Jalankan: node scripts/e2e-phase4.mjs
 */
import Database from "better-sqlite3";
import { readFileSync } from "node:fs";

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

/** Baca kredensial dev saat ini (ditulis acak oleh seed). */
function readCreds() {
  const txt = readFileSync("docs/INITIAL-CREDENTIALS-DEV.txt", "utf8");
  const out = {};
  const re = /Login\s+:\s+(\S+)\s*\n\s*Password:\s+(\S+)/g;
  let m;
  while ((m = re.exec(txt)) !== null) out[m[1]] = m[2];
  return out;
}
const CREDS = readCreds();

/** Bersihkan data uji sisa run sebelumnya agar pengujian idempoten. */
function cleanupPreviousRun() {
  // Urut aman FK: kosongkan referensi sk_file_id dulu, baru hapus officers & files
  db.prepare("UPDATE organization_officers SET sk_file_id = NULL WHERE sk_file_id IS NOT NULL").run();
  db.prepare("DELETE FROM organization_officers WHERE name LIKE '%(uji%'").run();
  db.prepare("DELETE FROM files WHERE kind = 'document'").run();
  db.prepare("DELETE FROM organizations WHERE code LIKE 'IPHI-UJI-%'").run();
}
cleanupPreviousRun();
const RUN = Date.now().toString(36).slice(-5);


/* ================= 1. ALUR PERMOHONAN → KTA ================= */
console.log("\n== 1. Alur: login super admin → setujui 3 permohonan demo → KTA otomatis ==");
db.prepare("UPDATE system_settings SET value = '' WHERE key = 'card_validity_years'").run(); // simulasi kebijakan belum disahkan
const sa = await login("superadmin@siphi-dev.local", CREDS["superadmin@siphi-dev.local"]);
ok("Login super admin", sa.ok && sa.redirect === "/admin");

const listRes = await jarFetch("/admin/permohonan", {}, sa.jar);
ok("Halaman permohonan terbuka (super admin)", listRes.status === 200);

// Siapkan permohonan demo segar (bila run sebelumnya sudah menyetujui semuanya)
function nextRegNumber() {
  const year = new Date().getFullYear();
  db.prepare("INSERT INTO registration_counters (year, last_seq) VALUES (?, 1) ON CONFLICT(year) DO UPDATE SET last_seq = last_seq + 1").run(year);
  const { last_seq } = db.prepare("SELECT last_seq FROM registration_counters WHERE year = ?").get(year);
  return `REG-${year}-${String(last_seq).padStart(6, "0")}`;
}
const existingPending = db
  .prepare("SELECT count(*) c FROM membership_applications WHERE status IN ('submitted','under_review','need_correction') AND member_id IS NULL")
  .get().c;
if (existingPending < 3) {
  const units = db.prepare("SELECT id FROM organizations WHERE level IN ('ranting','cabang') AND is_active=1 LIMIT 3").all();
  const type = db.prepare("SELECT id FROM membership_types LIMIT 1").get();
  const need = 3 - existingPending;
  for (let i = 0; i < need; i++) {
    const unit = units[i % units.length];
    db.prepare(
      `INSERT INTO membership_applications (uuid, registration_number, user_id, full_name, phone_normalized, email,
        address_text, gender, org_unit_id, membership_type_id, statement_agreed, privacy_consented, status,
        submitted_at, source, created_at)
       VALUES (?, ?, NULL, ?, ?, NULL, ?, ?, ?, ?, 1, 1, 'submitted', datetime('now'), 'operator', datetime('now'))`
    ).run(
      crypto.randomUUID(),
      nextRegNumber(),
      `Calon Demo Ulang ${i + 1} (${RUN})`,
      `62899${RUN}${i}${Math.floor(Math.random() * 90 + 10)}`.slice(0, 13),
      "Alamat uji",
      i % 2 === 0 ? "L" : "P",
      unit.id,
      type.id
    );
  }
}
const pendingIds = db
  .prepare("SELECT id, full_name, status FROM membership_applications WHERE status IN ('submitted','under_review') AND member_id IS NULL ORDER BY id")
  .all();
console.log(`  INFO  permohonan layak setujui: ${pendingIds.length}`);
ok("Terdapat 3 permohonan demo menunggu", pendingIds.length >= 3);

let approvedMembers = [];
for (const app of pendingIds.slice(0, 3)) {
  const res = await jarFetch(`/api/admin/applications/${app.id}/action`, {
    method: "POST",
    body: JSON.stringify({ action: "setujui" }),
  }, sa.jar);
  const d = await res.json().catch(() => ({}));
  ok(`Setujui permohonan #${app.id} (${app.full_name})`, res.ok && d.ok, `nomor: ${d.memberNumber ?? "-"}`);
  if (d.memberNumber) approvedMembers.push({ id: app.id, memberNumber: d.memberNumber });
}
ok("3 permohonan disetujui dan KTA terbit otomatis", approvedMembers.length === 3);

// Verifikasi kartu + token QR + riwayat penerbitan di DB
const cardRows = db
  .prepare(
    `SELECT c.card_code, c.status, c.expires_at, m.member_number, m.uuid AS member_uuid
     FROM membership_cards c JOIN members m ON m.id = c.member_id
     WHERE m.member_number IN (${approvedMembers.map(() => "?").join(",")})`
  )
  .all(...approvedMembers.map((m) => m.memberNumber));
ok("Kartu KTA aktif untuk 3 anggota baru", cardRows.length === 3 && cardRows.every((c) => c.status === "active"), cardRows.map((c) => c.card_code).join(", "));
ok("Kartu tanpa tanggal akhir (kebijakan belum disahkan)", cardRows.every((c) => c.expires_at === null));

for (const c of cardRows) {
  const pdf = await jarFetch(`/api/kta/pdf/${c.member_uuid}`, {}, sa.jar);
  const buf = Buffer.from(await pdf.arrayBuffer());
  ok(`KTA PDF terunduh (${c.member_number})`, pdf.status === 200 && buf.length > 2000 && buf.slice(0, 5).toString() === "%PDF-", `${buf.length} bytes`);
  const png = await jarFetch(`/api/kta/png/${c.member_uuid}`, {}, sa.jar);
  const pbuf = Buffer.from(await png.arrayBuffer());
  ok(`KTA PNG terunduh (${c.member_number})`, png.status === 200 && pbuf.length > 2000, `${pbuf.length} bytes`);
}

// Portal anggota demo: KTA terbit otomatis terlihat di portal (akun demo H. Muhammad Rizaldi)
{
  const dm = await login("anggota.demo@siphi-dev.local", CREDS["anggota.demo@siphi-dev.local"]);
  ok("Login anggota demo", dm.ok && dm.redirect === "/portal");
  const ktaPage = await jarFetch("/portal/kta", {}, dm.jar);
  const html = await ktaPage.text();
  ok("Portal KTA anggota demo terbuka", ktaPage.status === 200);
  const cardDemo = db
    .prepare("SELECT c.card_code AS card_code, c.status AS status FROM membership_cards c JOIN members m ON m.id = c.member_id JOIN users u ON u.id = m.user_id WHERE u.email = 'anggota.demo@siphi-dev.local' ORDER BY c.id DESC LIMIT 1")
    .get();
  // Kartu dirender sebagai SVG data-URI (bukan teks HTML) — cek representasinya
  ok("Kartu KTA dirender di portal (SVG data-URI)", html.includes("data:image/svg+xml") && html.includes("Kartu Tanda Anggota"), `kartu: ${cardDemo?.card_code}`);
  const pdfDemo = await jarFetch(`/api/kta/pdf/${db.prepare("SELECT m.uuid AS uuid FROM members m JOIN users u ON u.id=m.user_id WHERE u.email='anggota.demo@siphi-dev.local'").get().uuid}`, {}, dm.jar);
  const pdfBuf = Buffer.from(await pdfDemo.arrayBuffer());
  ok("PDF KTA anggota demo terunduh dari portal", pdfDemo.status === 200 && pdfBuf.slice(0, 5).toString() === "%PDF-", `${pdfBuf.length} bytes`);
  ok("QR token aktif tersedia untuk kartu demo", db.prepare("SELECT count(*) c FROM qr_tokens WHERE card_id = (SELECT c.id FROM membership_cards c JOIN members m ON m.id=c.member_id JOIN users u ON u.id=m.user_id WHERE u.email='anggota.demo@siphi-dev.local' ORDER BY c.id DESC LIMIT 1) AND status='active'").get().c === 1);
}

/* ================= 2. CMS & PENGATURAN ================= */
console.log("\n== 2. CMS & Pengaturan: logo resmi, data resmi organisasi, kebijakan KTA ==");
const logoBytes = await import("sharp").then((m) =>
  m.default({ create: { width: 120, height: 120, channels: 4, background: { r: 10, g: 90, b: 60, alpha: 1 } } }).png().toBuffer()
);
{
  const fd = new FormData();
  fd.append("file", new Blob([logoBytes], { type: "image/png" }), "logo-iphi-resmi.png");
  const logoRes = await jarFetch("/api/admin/organization/logo", { method: "POST", body: fd }, sa.jar);
  const logoData = await logoRes.json().catch(() => ({}));
  ok("Unggah logo resmi (CMS)", logoRes.ok && logoData.ok, `fileId: ${logoData.fileId}`);

  const pubLogo = await fetch(BASE + "/api/public/logo");
  ok("Logo publik tersaji (/api/public/logo)", pubLogo.status === 200 && pubLogo.headers.get("content-type") === "image/png");

  const home = await fetch(BASE + "/");
  const homeHtml = await home.text();
  ok("Beranda memakai logo resmi (bukan placeholder)", homeHtml.includes("/api/public/logo"));

  const settingsRes = await jarFetch("/api/admin/settings", {
    method: "POST",
    body: JSON.stringify({
      settings: {
        org_name_official: "Ikatan Persaudaraan Haji Indonesia (Demo Dev)",
        secretariat_address: "Jl. Contoh Sekretariat No. 1, Jakarta Pusat (data dev)",
        secretariat_phone: "021-1234567",
        secretariat_email: "sekretariat@siphi-dev.local",
        card_validity_years: "5",
      },
    }),
  }, sa.jar);
  ok("Simpan data resmi organisasi + kebijakan masa berlaku KTA", settingsRes.ok && (await settingsRes.json()).ok);

  const kontak = await fetch(BASE + "/kontak");
  const kontakHtml = await kontak.text();
  ok("Kontak publik menampilkan data sekretariat baru", kontakHtml.includes("Contoh Sekretariat No. 1"));

  // Kartu berikutnya harus mengikuti kebijakan 5 tahun: setujui permohonan need_correction
  const corr = db.prepare("SELECT id FROM membership_applications WHERE status='need_correction' AND member_id IS NULL LIMIT 1").get();
  if (corr) {
    await jarFetch(`/api/admin/applications/${corr.id}/action`, { method: "POST", body: JSON.stringify({ action: "mulai_periksa" }) }, sa.jar);
    const appr = await jarFetch(`/api/admin/applications/${corr.id}/action`, { method: "POST", body: JSON.stringify({ action: "setujui" }) }, sa.jar);
    const ad = await appr.json().catch(() => ({}));
    ok("Setujui permohonan ke-4 (setelah kebijakan KTA 5 tahun)", appr.ok && ad.ok, `nomor: ${ad.memberNumber ?? "-"}`);
    const exp = db
      .prepare("SELECT c.expires_at FROM membership_cards c JOIN members m ON m.id=c.member_id WHERE m.member_number = ?")
      .get(ad.memberNumber ?? "");
    ok("Kartu baru mengikuti kebijakan masa berlaku (expires_at terisi)", Boolean(exp?.expires_at), `expires: ${exp?.expires_at ?? "-"}`);
  }
}

/* ================= 3. TAHAP 4: PENGURUS / SK / MASA BAKTI ================= */
console.log("\n== 3. Tahap 4: manajemen pengurus/SK/masa bakti/unit ==");
const orgs = db
  .prepare(
    `SELECT id, code, name, level FROM organizations WHERE is_active=1 AND deleted_at IS NULL
     ORDER BY CASE level WHEN 'pusat' THEN 1 WHEN 'wilayah' THEN 2 WHEN 'daerah' THEN 3 WHEN 'cabang' THEN 4 ELSE 5 END, code`
  )
  .all();
const cabang = orgs.find((o) => o.level === "cabang");
const ranting = orgs.find((o) => o.level === "ranting");
const daerah = orgs.find((o) => o.level === "daerah");
ok("Unit demo tersedia", Boolean(cabang && ranting && daerah));

// 3a. Tambah pengurus
let officerId = null;
{
  const res = await jarFetch("/api/admin/officers", {
    method: "POST",
    body: JSON.stringify({
      organization_id: ranting.id,
      name: `H. Ahmad Syafii, S.E. (uji-${RUN})`,
      position: "Ketua",
      position_order: 1,
      phone: "081200000001",
      sk_number: "SK/UJI/001/2026",
      sk_date: "2026-01-15",
      start_date: "2026-01-15",
      note: "Data pengujian Tahap 4",
    }),
  }, sa.jar);
  const d = await res.json().catch(() => ({}));
  officerId = d.officerId;
  ok("Tambah pengurus (jabatan, SK, masa bakti)", res.ok && d.ok, `id: ${officerId}`);
}

// 3b. Unggah dokumen SK
const skPdf = Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(1200, 65), Buffer.from("\n%%EOF")]);
{
  const f = new FormData();
  f.append("file", new Blob([skPdf], { type: "application/pdf" }), "sk-pengangkatan.pdf");
  const res = await jarFetch(`/api/admin/officers/${officerId}/sk`, { method: "POST", body: f }, sa.jar);
  const d = await res.json().catch(() => ({}));
  ok("Unggah dokumen SK (PDF, privat)", res.ok && d.ok, `fileId: ${d.fileId}`);

  const dl = await jarFetch(`/api/admin/officers/${officerId}/sk`, {}, sa.jar);
  const buf = Buffer.from(await dl.arrayBuffer());
  ok("Unduh dokumen SK (berwenang)", dl.status === 200 && buf.slice(0, 5).toString() === "%PDF-");
}

// 3c. Ubah data pengurus
{
  const res = await jarFetch(`/api/admin/officers/${officerId}/action`, {
    method: "POST",
    body: JSON.stringify({
      action: "ubah", organization_id: ranting.id, name: `H. Ahmad Syafii, S.E. (uji-${RUN})`, position: "Ketua",
      position_order: 2, phone: "081200000001", sk_number: "SK/UJI/001/2026", sk_date: "2026-01-15",
      start_date: "2026-01-15", note: "Ubah urutan tampil",
    }),
  }, sa.jar);
  ok("Ubah data pengurus", res.ok && (await res.json()).ok);
}

// 3d. Halaman admin pengurus + publik pengurus menampilkan data
{
  const page = await jarFetch(`/admin/pengurus?unit=${ranting.id}`, {}, sa.jar);
  const html = await page.text();
  ok("Halaman admin /admin/pengurus terbuka", page.status === 200 && html.includes("Pengurus &amp; SK"));
  ok("Pengurus baru tampil di admin", html.includes("Ahmad Syafii"));
  ok("Dokumen SK tersedia di admin", html.includes("Lihat SK"));

  const pub = await fetch(BASE + "/pengurus");
  const pubHtml = await pub.text();
  ok("Halaman publik /pengurus terbuka", pub.status === 200);
  ok("Pengurus tampil di publik dengan SK", pubHtml.includes("Ahmad Syafii") && pubHtml.includes("SK/UJI/001/2026"));
}

// 3e. Nonaktifkan → riwayat; aktifkan kembali
{
  const off = await jarFetch(`/api/admin/officers/${officerId}/action`, { method: "POST", body: JSON.stringify({ action: "nonaktifkan" }) }, sa.jar);
  ok("Nonaktifkan pengurus (akhir masa bakti)", off.ok && (await off.json()).ok);
  const row = db.prepare("SELECT is_active, end_date FROM organization_officers WHERE id = ?").get(officerId);
  ok("Riwayat tersimpan (is_active=0 + end_date)", row?.is_active === 0 && Boolean(row?.end_date));

  const pub = await fetch(BASE + "/pengurus");
  ok("Pengurus nonaktif tidak tampil di publik", !(await pub.text()).includes("Ahmad Syafii"));

  const on = await jarFetch(`/api/admin/officers/${officerId}/action`, { method: "POST", body: JSON.stringify({ action: "aktifkan" }) }, sa.jar);
  ok("Aktifkan kembali pengurus", on.ok && (await on.json()).ok);
}

// 3f. Unit organisasi: tambah unit baru di bawah daerah
let newUnitId = null;
{
  const res = await jarFetch("/api/admin/organizations", {
    method: "POST",
    body: JSON.stringify({ parent_id: daerah.id, code: `IPHI-UJI-${RUN}`, name: "Cabang Uji Coba (Dev)", address: "Jl. Uji No. 2", work_area: "Kec. Uji" }),
  }, sa.jar);
  const d = await res.json().catch(() => ({}));
  newUnitId = d.orgId;
  ok("Pembentukan unit baru (cabang di bawah daerah)", res.ok && d.ok, `id: ${newUnitId}`);

  const lvl = db.prepare("SELECT level FROM organizations WHERE id = ?").get(newUnitId);
  ok("Tingkat unit baru otomatis mengikuti induk (cabang)", lvl?.level === "cabang");

  const wrong = await jarFetch("/api/admin/organizations", {
    method: "POST",
    body: JSON.stringify({ parent_id: daerah.id, code: `IPHI-UJI-${RUN}R`, name: "Salah Tingkat", level: "wilayah" }),
  }, sa.jar);
  ok("Validasi tingkat hierarki (wilayah di bawah daerah ditolak)", wrong.status === 400);
}

/* ================= 4. RBAC & KEAMANAN ================= */
console.log("\n== 4. RBAC & keamanan ==");
{
  const op = await login("operator.pusat@siphi-dev.local", CREDS["operator.pusat@siphi-dev.local"]);
  ok("Login operator pusat", op.ok);
  const res = await jarFetch("/api/admin/officers", {
    method: "POST",
    body: JSON.stringify({ organization_id: ranting.id, name: "Tidak Berwenang", position: "Ketua" }),
  }, op.jar);
  ok("Operator (tanpa org.manage) ditolak 403", res.status === 403);

  const opPage = await jarFetch("/admin/pengurus", {}, op.jar);
  const opHtml = await opPage.text();
  ok("Halaman pengurus untuk operator: lihat tanpa formulir ubah", opPage.status === 200 && !opHtml.includes("Tambah pengurus baru"));
}

{
  const ad = await login("admin.jaksel@siphi-dev.local", CREDS["admin.jaksel@siphi-dev.local"]);
  ok("Login admin daerah Jaksel", ad.ok);
  const jaksel = db.prepare("SELECT id FROM organizations WHERE name LIKE '%Jakarta Selatan%' OR code LIKE '%JK-02%' LIMIT 1").get()
    ?? db.prepare("SELECT id FROM organizations WHERE level='daerah' ORDER BY id LIMIT 1").get();
  const scopeIds = db
    .prepare(
      `WITH RECURSIVE sub(id) AS (SELECT id FROM organizations WHERE id = ?
       UNION ALL SELECT o.id FROM organizations o JOIN sub s ON o.parent_id = s.id WHERE o.deleted_at IS NULL)
       SELECT id FROM sub`
    )
    .all(jaksel.id)
    .map((r) => r.id);
  const outside = orgs.find((o) => !scopeIds.includes(o.id));
  const res = await jarFetch("/api/admin/officers", {
    method: "POST",
    body: JSON.stringify({ organization_id: outside.id, name: "Luar Scope", position: "Sekretaris" }),
  }, ad.jar);
  ok("Admin daerah ditolak di luar scope 403", res.status === 403);
}

{
  const res = await fetch(BASE + "/api/admin/officers", {
    method: "POST",
    headers: { "content-type": "application/json", cookie: sa.jar.cookie, origin: "https://evil.example.com" },
    body: JSON.stringify({ organization_id: ranting.id, name: "CSRF", position: "Ketua" }),
  });
  ok("Origin palsu ditolak (anti-CSRF)", res.status === 403);
}

/* ================= 5. AUDIT ================= */
console.log("\n== 5. Jejak audit ==");
{
  const audits = db
    .prepare("SELECT action FROM audit_logs WHERE action LIKE 'org.%' OR action LIKE 'settings.%' OR action LIKE 'membership.%'")
    .all()
    .map((r) => r.action);
  const actions = new Set(audits);
  ok("Audit: pembuatan pengurus tercatat", actions.has("org.officer_create"));
  ok("Audit: unggah SK tercatat", actions.has("org.officer_sk_upload"));
  ok("Audit: pembentukan unit tercatat", actions.has("org.unit_create"));
  ok("Audit: logo & pengaturan tercatat", actions.has("settings.logo_update") && actions.has("settings.update"));
  ok("Audit: persetujuan permohonan tercatat", [...actions].some((a) => a.startsWith("membership.setujui")));
}

/* ================= 6. HALAMAN PUBLIK & ADMIN ================= */
console.log("\n== 6. Halaman & build health ==");
{
  for (const [path, must] of [
    ["/", "IPHI"],
    ["/pengurus", "Pengurus"],
    ["/kontak", "Sekretariat"],
  ]) {
    const withSession = path.startsWith("/admin");
    const res = await jarFetch(path, {}, withSession ? sa.jar : undefined);
    const html = await res.text();
    ok(`GET ${path} → 200 & konten inti`, res.status === 200 && html.includes(must));
  }
}

console.log(`\n========== HASIL: ${pass} PASS, ${fail} FAIL ==========`);
process.exit(fail === 0 ? 0 : 1);
