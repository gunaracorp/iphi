/**
 * RENDER KTA (Modul 3 — produk utama).
 * Sumber desain tunggal: fungsi SVG → dipakai untuk
 *   - preview web (<img> data-URI, QR bisa dipindai dari layar)
 *   - unduhan PNG (sharp)
 *   - unduhan PDF print-ready (pdf-lib, ukuran kartu ID-1, 2 halaman)
 *
 * Desain: hijau tua islami + emas + putih; elegan modern, tanpa ornamen berlebih.
 * Logo resmi organisasi (setting org_logo_file_id) dipakai bila tersedia;
 * bila belum ada, kembali ke emblem netral + slogan resmi (tanpa logo palsu).
 * Teks dinamis di-escape XML. Data sensitif TIDAK dicetak di QR (token acak saja).
 */
import QRCode from "qrcode";
import bwipjs from "bwip-js";
import sharp from "sharp";
import { PDFDocument } from "pdf-lib";
import type { CardDetail } from "@/features/cards";
import { readPhotoBuffer, readLogoBuffer } from "@/features/files";
import { getSetting } from "@/lib/settings";

const CARD_W = 1050;
const CARD_H = 660;

function esc(s: string | null | undefined): string {
  if (!s) return "";
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Bungkus teks panjang menjadi beberapa baris <text> (karena librsvg tak dukung foreignObject). */
function wrapText(text: string, maxChars: number, x: number, y: number, fontSize: number, maxLines: number): string {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const candidate = cur ? `${cur} ${w}` : w;
    if (candidate.length > maxChars && cur) {
      lines.push(cur);
      cur = w;
      if (lines.length === maxLines) break;
    } else {
      cur = candidate;
    }
  }
  if (lines.length < maxLines && cur) lines.push(cur);
  return lines
    .slice(0, maxLines)
    .map((line, i) => `<text x="${x}" y="${y + i * (fontSize + 6)}" font-family="Arial, sans-serif" font-size="${fontSize}" font-weight="bold" fill="#ffffff">${esc(line)}</text>`)
    .join("\n  ");
}

function fmtDateId(value: string | null): string {
  if (!value) return "—";
  const d = new Date(value.replace(" ", "T") + "Z");
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(d);
}

/** Inisial untuk placeholder foto (dua kata pertama). */
function initials(name: string): string {
  const parts = name.replace(/\b(H|Hj|Haj|Haji)\b\.?/gi, "").trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "IP";
}

/** Pola geometris islami halus (bintang 8) sebagai latar. */
function patternDefs(): string {
  return `
    <pattern id="geo" width="80" height="80" patternUnits="userSpaceOnUse" patternTransform="rotate(0)">
      <g fill="none" stroke="#ffffff" stroke-opacity="0.05" stroke-width="1.2">
        <rect x="20" y="20" width="40" height="40"/>
        <rect x="20" y="20" width="40" height="40" transform="rotate(45 40 40)"/>
        <circle cx="40" cy="40" r="7"/>
      </g>
    </pattern>`;
}

async function qrSvg(text: string, size: number, dark = "#073a28"): Promise<string> {
  let svg = await QRCode.toString(text, {
    type: "svg",
    margin: 0,
    width: size,
    errorCorrectionLevel: "M",
    color: { dark, light: "#ffffff00" },
  });
  svg = svg.replace(/<\?xml[^>]*\?>/, "");
  // Normalisasi ukuran: hapus width/height/viewBox milik library lalu set milik kita
  svg = svg
    .replace(/(<svg[^>]*?)\swidth="[^"]*"/, "$1")
    .replace(/(<svg[^>]*?)\sheight="[^"]*"/, "$1")
    .replace(/<svg /, `<svg width="${size}" height="${size}" `);
  return svg;
}

async function barcodeDataUrl(text: string): Promise<string | null> {
  try {
    const png = (await bwipjs.toBuffer({
      bcid: "code128",
      text,
      height: 12,
      includetext: false,
      barcolor: "#1e2a25",
      backgroundcolor: "ffffff",
    })) as Buffer;
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
}

/** Logo resmi organisasi sebagai data-URI PNG (fallback emblem bila kosong). */
async function logoDataUrl(): Promise<string | null> {
  const id = Number(getSetting("org_logo_file_id", "")) || null;
  if (!id) return null;
  const logo = readLogoBuffer(id);
  if (!logo) return null;
  try {
    const buf = await sharp(logo.buffer)
      .resize(160, 160, { fit: "inside", withoutEnlargement: true })
      .png()
      .toBuffer();
    return `data:image/png;base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

async function photoDataUrl(fileId: number | null): Promise<string | null> {
  if (!fileId) return null;
  const photo = readPhotoBuffer(fileId);
  if (!photo) return null;
  try {
    const buf = await sharp(photo.buffer).resize(420, 520, { fit: "cover" }).jpeg({ quality: 88 }).toBuffer();
    return `data:image/jpeg;base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

export interface CardRenderOptions {
  verifyBaseUrl?: string;
}

/** SVG sisi depan KTA. */
export async function buildCardFrontSvg(card: CardDetail, opts: CardRenderOptions = {}): Promise<string> {
  const m = card.member;
  const qr = card.status === "active" && card.qrToken ? await qrSvg(card.qrToken, 150) : null;
  const photo = await photoDataUrl(m.photoFileId);
  const logo = await logoDataUrl();
  const base = opts.verifyBaseUrl || process.env.APP_URL || "https://iphi.id";
  const verifyUrl = card.qrToken ? `${base}/verify/${card.qrToken}` : "";

  const unitLine = m.orgChain.slice(1).map((c) => c.name).join(" • ") || m.orgUnitName;
  const officialName = getSetting("org_name_official", "") || "Ikatan Persaudaraan Haji Indonesia";
  const orgTitle = officialName.replace(/\s*\([^)]*\)\s*$/, "").toUpperCase();

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_W}" height="${CARD_H}" viewBox="0 0 ${CARD_W} ${CARD_H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0d5c3f"/>
      <stop offset="0.55" stop-color="#0b5138"/>
      <stop offset="1" stop-color="#052b1e"/>
    </linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#e6cd7a"/>
      <stop offset="0.5" stop-color="#c6a327"/>
      <stop offset="1" stop-color="#a98a1c"/>
    </linearGradient>
    <clipPath id="photoClip"><rect x="64" y="176" width="240" height="300" rx="18"/></clipPath>
    ${patternDefs()}
  </defs>

  <rect width="${CARD_W}" height="${CARD_H}" rx="36" fill="url(#bg)"/>
  <rect width="${CARD_W}" height="${CARD_H}" rx="36" fill="url(#geo)"/>
  <rect x="6" y="6" width="${CARD_W - 12}" height="${CARD_H - 12}" rx="32" fill="none" stroke="#c6a327" stroke-opacity="0.55" stroke-width="2.5"/>

  <!-- Header: band atas -->
  <path d="M0 36 A36 36 0 0 1 36 0 H ${CARD_W - 36} A36 36 0 0 1 ${CARD_W} 36 V58 H 0 Z" fill="#04241a"/>
  <text x="70" y="38" font-family="Arial, sans-serif" font-size="14" fill="#ffffff" fill-opacity="0.85" letter-spacing="4">SIPHI — DIGITAL MEMBERSHIP</text>
  <text x="${CARD_W - 70}" y="40" text-anchor="end" font-family="Arial, sans-serif" font-size="22" font-weight="bold" fill="#e6cd7a" letter-spacing="5">KARTU TANDA ANGGOTA</text>

  <!-- Logo + nama organisasi -->
  ${
    logo
      ? `<image x="70" y="70" width="84" height="84" preserveAspectRatio="xMidYMid meet" href="${logo}"/>`
      : `<circle cx="112" cy="112" r="38" fill="none" stroke="#c6a327" stroke-width="3"/>
         <path d="M112 84c-12 7-20 20-20 33 0 16 8 28 20 33 12-5 20-17 20-33 0-13-8-26-20-33Z" fill="none" stroke="#c6a327" stroke-width="2.2"/>
         <path d="M112 93v48M100 105h24" stroke="#c6a327" stroke-width="2" stroke-linecap="round"/>`
  }
  <text x="172" y="106" font-family="Georgia, serif" font-size="27" font-weight="bold" fill="#ffffff" letter-spacing="1">${esc(orgTitle)}</text>
  <text x="173" y="134" font-family="Arial, sans-serif" font-size="13" fill="#e6cd7a" letter-spacing="5">ALUMNI HAJI — BERDIRI 22 MARET 1990 — JAKARTA</text>
  <rect x="64" y="152" width="700" height="2" fill="url(#gold)"/>

  <!-- Foto -->
  <rect x="58" y="170" width="252" height="312" rx="22" fill="#ffffff" fill-opacity="0.12" stroke="#c6a327" stroke-opacity="0.7" stroke-width="2"/>
  ${
    photo
      ? `<image x="64" y="176" width="240" height="300" clip-path="url(#photoClip)" preserveAspectRatio="xMidYMid slice" href="${photo}"/>`
      : `<rect x="64" y="176" width="240" height="300" clip-path="url(#photoClip)" fill="#0a4a33"/>
         <text x="184" y="340" text-anchor="middle" font-family="Georgia, serif" font-size="72" fill="#c6a327" fill-opacity="0.85">${esc(initials(m.fullName))}</text>
         <text x="184" y="380" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" fill="#ffffff" fill-opacity="0.6">FOTO ANGGOTA</text>`
  }

  <!-- Data anggota -->
  <text x="348" y="212" font-family="Arial, sans-serif" font-size="15" fill="#e6cd7a" letter-spacing="3">NAMA LENGKAP</text>
  ${wrapText(m.fullName.toUpperCase(), 24, 348, 246, 30, 2)}
  <text x="348" y="308" font-family="Arial, sans-serif" font-size="15" fill="#e6cd7a" letter-spacing="3">NOMOR ANGGOTA</text>
  <text x="348" y="340" font-family="'Courier New', monospace" font-size="30" font-weight="bold" fill="#ffffff" letter-spacing="2">${esc(m.memberNumber ?? "MENUNGGU PENOMORAN")}</text>

  <text x="348" y="386" font-family="Arial, sans-serif" font-size="15" fill="#e6cd7a" letter-spacing="3">JENIS KEANGGOTAAN</text>
  <text x="348" y="412" font-family="Arial, sans-serif" font-size="22" font-weight="bold" fill="#ffffff">${esc(m.membershipTypeName.toUpperCase())}</text>

  <text x="348" y="458" font-family="Arial, sans-serif" font-size="15" fill="#e6cd7a" letter-spacing="3">UNIT ORGANISASI</text>
  ${wrapText(unitLine, 44, 348, 486, 18, 3) /* dibungkus manual: librsvg tidak mendukung foreignObject */}

  <!-- QR -->
  <rect x="812" y="168" width="186" height="186" rx="16" fill="#ffffff"/>
  ${qr ? `<g transform="translate(830,186)">${qr}</g>` : `<text x="905" y="265" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" fill="#073a28">QR MENUNGGU</text>`}
  <text x="905" y="382" text-anchor="middle" font-family="Arial, sans-serif" font-size="12" fill="#e6cd7a" letter-spacing="1">PINDAI UNTUK VERIFIKASI</text>

  <!-- Strip bawah -->
  <rect x="0" y="612" width="${CARD_W}" height="48" rx="0" fill="#052b1e"/>
  <rect x="0" y="610" width="${CARD_W}" height="2" fill="url(#gold)"/>
  <text x="70" y="643" font-family="Arial, sans-serif" font-size="15" fill="#ffffff" fill-opacity="0.85" letter-spacing="1">Verifikasi: ${esc(base.replace(/^https?:\/\//, ""))}/verifikasi</text>
  <text x="${CARD_W - 70}" y="643" text-anchor="end" font-family="Arial, sans-serif" font-size="15" fill="#e6cd7a" font-weight="bold" letter-spacing="2">SATU IDENTITAS • SATU DATA • SATU PERSAUDARAAN</text>
</svg>`;
}

/** SVG sisi belakang KTA. */
export async function buildCardBackSvg(card: CardDetail, opts: CardRenderOptions = {}): Promise<string> {
  const m = card.member;
  const barcode = await barcodeDataUrl(m.memberNumber ?? "");
  const base = opts.verifyBaseUrl || process.env.APP_URL || "https://iphi.id";
  const kontak = getSetting("secretariat_phone", "") || "Kontak resmi menyusul dari pengurus pusat";
  const email = getSetting("secretariat_email", "") || "";
  const noKartu = card.cardCode;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_W}" height="${CARD_H}" viewBox="0 0 ${CARD_W} ${CARD_H}">
  <defs>
    <linearGradient id="bg2" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#052b1e"/>
      <stop offset="1" stop-color="#0b5138"/>
    </linearGradient>
    ${patternDefs()}
    <linearGradient id="gold2" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#c6a327"/>
      <stop offset="1" stop-color="#e6cd7a"/>
    </linearGradient>
  </defs>
  <rect width="${CARD_W}" height="${CARD_H}" rx="36" fill="url(#bg2)"/>
  <rect width="${CARD_W}" height="${CARD_H}" rx="36" fill="url(#geo)"/>
  <rect x="6" y="6" width="${CARD_W - 12}" height="${CARD_H - 12}" rx="32" fill="none" stroke="#c6a327" stroke-opacity="0.55" stroke-width="2.5"/>

  <!-- Slogan -->
  <text x="${CARD_W / 2}" y="92" text-anchor="middle" font-family="Georgia, serif" font-size="40" font-weight="bold" fill="#e6cd7a" letter-spacing="2">HAJI MABRUR SEPANJANG HAYAT</text>
  <rect x="${CARD_W / 2 - 220}" y="112" width="440" height="2" fill="url(#gold2)"/>

  <!-- Instruksi verifikasi -->
  <text x="70" y="180" font-family="Arial, sans-serif" font-size="17" font-weight="bold" fill="#ffffff" letter-spacing="3">CARA VERIFIKASI KEASLIAN KARTU</text>
  <g font-family="Arial, sans-serif" font-size="17" fill="#ffffff" fill-opacity="0.9">
    <text x="70" y="222">1. Pindai QR pada sisi depan kartu.</text>
    <text x="70" y="254">2. Pastikan alamat situs: ${esc(base.replace(/^https?:\/\//, ""))}</text>
    <text x="70" y="286">3. Status keaslian kartu tampil seketika.</text>
  </g>

  <!-- Info kartu -->
  <text x="70" y="352" font-family="Arial, sans-serif" font-size="14" fill="#e6cd7a" letter-spacing="3">NOMOR KARTU</text>
  <text x="70" y="380" font-family="'Courier New', monospace" font-size="24" font-weight="bold" fill="#ffffff">${esc(noKartu)}</text>
  <text x="560" y="352" font-family="Arial, sans-serif" font-size="14" fill="#e6cd7a" letter-spacing="3">DITERBITKAN</text>
  <text x="560" y="380" font-family="Arial, sans-serif" font-size="21" font-weight="bold" fill="#ffffff">${fmtDateId(card.issuedAt)}</text>
  <text x="820" y="352" font-family="Arial, sans-serif" font-size="14" fill="#e6cd7a" letter-spacing="3">BERLAKU HINGGA</text>
  ${card.expiresAt
    ? wrapText(fmtDateId(card.expiresAt), 16, 820, 380, 19, 2)
    : `<text x="820" y="380" font-family="Arial, sans-serif" font-size="15" font-weight="bold" fill="#ffffff">Sesuai kebijakan</text><text x="820" y="400" font-family="Arial, sans-serif" font-size="15" font-weight="bold" fill="#ffffff">organisasi</text>`}

  <!-- Barcode -->
  <rect x="70" y="420" width="560" height="132" rx="14" fill="#ffffff"/>
  ${
    barcode
      ? `<image x="100" y="430" width="500" height="92" preserveAspectRatio="xMidYMid meet" href="${barcode}"/>`
      : `<text x="350" y="485" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" fill="#073a28">Barcode menunggu nomor anggota</text>`
  }
  <text x="350" y="542" text-anchor="middle" font-family="'Courier New', monospace" font-size="17" font-weight="bold" fill="#1e2a25" letter-spacing="4">${esc(m.memberNumber ?? "")}</text>

  <!-- Kontak + tanda tangan -->
  <text x="700" y="452" font-family="Arial, sans-serif" font-size="15" font-weight="bold" fill="#ffffff" letter-spacing="2">KONTAK RESMI</text>
  <text x="700" y="482" font-family="Arial, sans-serif" font-size="16" fill="#ffffff" fill-opacity="0.9">${esc(kontak)}</text>
  ${email ? `<text x="700" y="510" font-family="Arial, sans-serif" font-size="16" fill="#ffffff" fill-opacity="0.9">${esc(email)}</text>` : ""}

  <rect x="700" y="530" width="280" height="2" fill="#ffffff" fill-opacity="0.5"/>
  <text x="840" y="556" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" fill="#ffffff" fill-opacity="0.75">PEJABAT BERWENANG</text>
  <text x="840" y="578" text-anchor="middle" font-family="Arial, sans-serif" font-size="12" fill="#e6cd7a" fill-opacity="0.9">Tanda tangan elektronik mengikuti keputusan organisasi</text>

  <rect x="0" y="612" width="${CARD_W}" height="48" fill="#041f16"/>
  <rect x="0" y="610" width="${CARD_W}" height="2" fill="url(#gold2)"/>
  <text x="70" y="643" font-family="Arial, sans-serif" font-size="14" fill="#ffffff" fill-opacity="0.75" letter-spacing="2">Kartu ini properti IPHI — tidak dapat dipindahtangankan</text>
  <text x="${CARD_W - 70}" y="643" text-anchor="end" font-family="Arial, sans-serif" font-size="14" fill="#e6cd7a">Kode kartu: ${esc(noKartu)}</text>
</svg>`;
}

/** SVG → PNG (untuk unduhan gambar & penyusunan PDF). */
export async function renderCardPng(svg: string): Promise<Buffer> {
  return sharp(Buffer.from(svg)).png().toBuffer();
}

/** PDF print-ready: 2 halaman ukuran kartu ID-1 (3.375in x 2.125in). */
export async function renderCardPdf(card: CardDetail): Promise<Buffer> {
  const opts: CardRenderOptions = {};
  const frontSvg = await buildCardFrontSvg(card, opts);
  const backSvg = await buildCardBackSvg(card, opts);
  const frontPng = await renderCardPng(frontSvg);
  const backPng = await renderCardPng(backSvg);

  const pdf = await PDFDocument.create();
  const pageW = 243.75; // 3.375 inch
  const pageH = 153; // 2.125 inch
  const front = await pdf.embedPng(frontPng);
  const back = await pdf.embedPng(backPng);

  const p1 = pdf.addPage([pageW, pageH]);
  p1.drawImage(front, { x: 0, y: 0, width: pageW, height: pageH });
  const p2 = pdf.addPage([pageW, pageH]);
  p2.drawImage(back, { x: 0, y: 0, width: pageW, height: pageH });

  pdf.setTitle(`KTA ${card.member.memberNumber ?? card.cardCode} — IPHI`);
  pdf.setProducer("SIPHI — IPHI Digital Ecosystem");
  pdf.setCreator("SIPHI");
  const bytes = await pdf.save();
  return Buffer.from(bytes);
}
