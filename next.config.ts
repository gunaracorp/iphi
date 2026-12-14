import type { NextConfig } from "next";

/**
 * Konfigurasi Next.js — SIPHI / IPHI Digital Ecosystem
 *
 * Catatan keamanan (Tahap 8 Hardening akan menambah CSP ketat dengan nonce):
 * - Header dasar sudah diset di sini.
 * - File upload & foto anggota disajikan lewat route /api/files/[id] dengan
 *   otorisasi backend, BUKAN folder public/ statis.
 */
const nextConfig: NextConfig = {
  // Output standalone untuk self-host (Docker / ZCode Sites): .next/standalone
  // berisi server.js + node_modules hasil trace, siap dijalankan `node server.js`.
  output: "standalone",
  poweredByHeader: false,
  reactStrictMode: true,
  serverExternalPackages: ["better-sqlite3", "sharp"],
  // Izinkan akses sumber daya dev (font/HMR/RSC) dari host gateway preview
  // dan akses lokal 127.0.0.1 — diperlukan agar hidrasi berjalan di preview.
  allowedDevOrigins: ["127.0.0.1", "localhost", "*.space-z.ai"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
