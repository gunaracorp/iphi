/**
 * Util umum: styling helper, format, label bahasa Indonesia.
 */
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat("id-ID").format(n);
}

/** "2026-01-05 13:40:00" → "5 Jan 2026" */
export function formatDateId(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value.replace(" ", "T") + (value.includes("Z") ? "" : "Z"));
  if (Number.isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(d);
}

/** Tanggal + jam WIB */
export function formatDateTimeId(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value.replace(" ", "T") + (value.includes("Z") ? "" : "Z"));
  if (Number.isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(d);
}

/** Samarkan nomor anggota untuk halaman publik: IPHI-2026-000123 → IPHI-•••-•••123 */
export function maskMemberNumber(memberNumber: string | null): string {
  if (!memberNumber) return "—";
  const digits = memberNumber.replace(/\D/g, "");
  const last3 = digits.slice(-3);
  const parts = memberNumber.split("-");
  const prefix = parts[0] ?? "";
  return `${prefix}-•••••-${last3}`;
}

export const APP_STATUS_LABELS: Record<string, string> = {
  draft: "Draf",
  submitted: "Terkirim",
  under_review: "Sedang Diperiksa",
  need_correction: "Perlu Koreksi",
  approved: "Disetujui",
  rejected: "Ditolak",
  card_issued: "KTA Diterbitkan",
};

export const CARD_STATUS_LABELS: Record<string, string> = {
  pending: "Menunggu",
  active: "Aktif",
  suspended: "Ditangguhkan",
  expired: "Kedaluwarsa",
  revoked: "Dicabut",
  replaced: "Diganti",
};

export const ORG_LEVEL_LABELS: Record<string, string> = {
  pusat: "Pengurus Pusat",
  wilayah: "Pengurus Wilayah",
  daerah: "Pengurus Daerah",
  cabang: "Pengurus Cabang",
  ranting: "Pengurus Ranting",
  perwakilan_luar_negeri: "Perwakilan Luar Negeri",
};
