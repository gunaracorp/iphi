/**
 * UJI END-TO-END ALUR KEANGGOTAAN SIPHI
 * pendaftaran (dengan foto) → persetujuan admin → KTA otomatis terbit (foto + barcode).
 *
 * Pemakaian:
 *   BASE_URL=http://127.0.0.1:3000 \
 *   ADMIN_EMAIL=superadmin@siphi-dev.local ADMIN_PASSWORD=... \
 *   node scripts/e2e-registration-kta.mjs
 *
 * Kredensial dibaca dari env (jangan pernah di-hardcode). Output: /tmp/e2e-kta-*.{png,pdf}
 */
import sharp from "sharp";
import Database from "better-sqlite3";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error("ADMIN_EMAIL & ADMIN_PASSWORD wajib diisi via env.");
  process.exit(1);
}

const stamp = Date.now().toString().slice(-8);
const EMAIL = `e2e-${stamp}@siphi-dev.local`;
const PHONE = `081299${stamp}`;
const NAME = `Uji End-to-End ${stamp}`;

/** Foto sintetis (potret sederhana) → JPEG → data URL */
async function syntheticPhoto() {
  const svg = `<svg width="480" height="600" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#dce7df"/><stop offset="1" stop-color="#8fb3a0"/></linearGradient></defs>
    <rect width="480" height="600" fill="url(#bg)"/>
    <circle cx="240" cy="230" r="110" fill="#e8c39e"/>
    <rect x="130" y="360" width="220" height="200" rx="70" fill="#1e5c46"/>
    <circle cx="200" cy="210" r="14" fill="#2b2b2b"/><circle cx="280" cy="210" r="14" fill="#2b2b2b"/>
    <path d="M200 265 Q240 300 280 265" stroke="#7a5230" stroke-width="8" fill="none" stroke-linecap="round"/>
    <text x="240" y="580" font-size="28" text-anchor="middle" fill="#334e3f" font-family="sans-serif">FOTO UJI E2E</text>
  </svg>`;
  const jpeg = await sharp(Buffer.from(svg)).jpeg({ quality: 90 }).toBuffer();
  return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
}

const db = new Database(process.env.DATABASE_PATH || "./data/siphi.db");
db.pragma("journal_mode = WAL");
const j = async (r) => {
  const body = await r.json().catch(() => null);
  return { status: r.status, ok: r.ok, body, headers: r.headers };
};

console.log("== 1. Pendaftaran dengan foto ==");
const reg = await j(
  await fetch(`${BASE}/api/register/submit`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: BASE },
    body: JSON.stringify({
      fullName: NAME,
      phone: PHONE,
      email: EMAIL,
      address: "Jl. Uji End-to-End No. 1, Jakarta Timur",
      gender: "L",
      orgUnitId: 1,
      membershipTypeId: 1,
      photoDataUrl: await syntheticPhoto(),
      statementAgreed: true,
      privacyConsented: true,
      createAccount: true,
      password: `E2e-${stamp}-Pass!`,
    }),
  })
);
if (!reg.ok) throw new Error(`Pendaftaran gagal: ${reg.status} ${JSON.stringify(reg.body)}`);
const regNumber = reg.body.data?.registrationNumber ?? reg.body.registrationNumber;
console.log("   nomor registrasi:", regNumber, "| duplicateFlagged:", reg.body.data?.duplicateFlagged);

const app = db
  .prepare("SELECT id, status, photo_file_id FROM membership_applications WHERE registration_number = ?")
  .get(regNumber);
console.log("   id permohonan:", app.id, "| status:", app.status, "| foto tersimpan:", app.photo_file_id !== null);
if (app.photo_file_id == null) throw new Error("Foto tidak tersimpan di permohonan!");

console.log("== 2. Login admin ==");
const login = await j(
  await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: BASE },
    body: JSON.stringify({ identifier: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  })
);
if (!login.ok) throw new Error(`Login gagal: ${login.status}`);
const cookies = login.headers
  .getSetCookie()
  .map((c) => c.split(";")[0])
  .join("; ");
console.log("   login OK; redirect:", login.body.data?.redirect ?? login.body.redirect);

console.log("== 3. Setujui permohonan ==");
const act = await j(
  await fetch(`${BASE}/api/admin/applications/${app.id}/action`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: BASE, cookie: cookies },
    body: JSON.stringify({ action: "setujui", notes: "Uji E2E otomatis: identitas & foto diperiksa." }),
  })
);
if (!act.ok) throw new Error(`Aksi setujui gagal: ${act.status} ${JSON.stringify(act.body)}`);
console.log("   status permohonan:", act.body.data?.status ?? act.body.status);

console.log("== 4. KTA otomatis terbit? ==");
const member = db
  .prepare("SELECT uuid, member_number, photo_file_id, full_name FROM members WHERE user_id = (SELECT id FROM users WHERE email = ?)")
  .get(EMAIL);
if (!member) throw new Error("Anggota tidak ditemukan setelah persetujuan!");
console.log("   nomor anggota:", member.member_number, "| foto anggota:", member.photo_file_id !== null);
const card = db
  .prepare("SELECT uuid FROM membership_cards WHERE member_id = (SELECT id FROM members WHERE uuid = ?)")
  .get(member.uuid);
console.log("   kartu terbit:", card ? `uuid=${card.uuid.slice(0, 8)}... | token QR: ${!!db.prepare("SELECT card_id FROM qr_tokens WHERE card_id = (SELECT id FROM membership_cards WHERE uuid = ?)").get(card.uuid)}` : "TIDAK!");

console.log("== 5. Unduh KTA PNG + PDF ==");
const png = await fetch(`${BASE}/api/kta/png/${member.uuid}`, { headers: { cookie: cookies } });
const pdf = await fetch(`${BASE}/api/kta/pdf/${member.uuid}`, { headers: { cookie: cookies } });
const pngBuf = Buffer.from(await png.arrayBuffer());
const pdfBuf = Buffer.from(await pdf.arrayBuffer());
writeFileSync("/tmp/e2e-kta-front.png", pngBuf);
writeFileSync("/tmp/e2e-kta.pdf", pdfBuf);
console.log(`   PNG: ${png.status} ${png.headers.get("content-type")} ${pngBuf.length}b -> /tmp/e2e-kta-front.png`);
console.log(`   PDF: ${pdf.status} ${pdf.headers.get("content-type")} ${pdfBuf.length}b -> /tmp/e2e-kta.pdf`);

const allOk = png.status === 200 && pngBuf.length > 20_000 && pdf.status === 200 && card;
console.log(allOk ? "\nHASIL: LULUS — daftar→approve→KTA otomatis (foto+QR) bekerja penuh." : "\nHASIL: GAGAL — periksa langkah di atas.");
process.exit(allOk ? 0 : 1);
