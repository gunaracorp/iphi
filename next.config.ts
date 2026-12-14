import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

/**
 * Konfigurasi Next.js — SIPHI / IPHI Digital Ecosystem
 *
 * - output "standalone": self-host (Docker / ZCode Sites) — .next/standalone
 *   berisi server.js + node_modules hasil trace, siap dijalankan `node server.js`.
 * - Sentry: pembungkus withSentryConfig aktif hanya bila env SENTRY_* tersedia
 *   (disuntik otomatis oleh integrasi marketplace Sentry saat deploy Vercel).
 * - File upload & foto anggota disajikan lewat route /api/files/[id] dengan
 *   otorisasi backend, BUKAN folder public/ statis.
 */
const nextConfig: NextConfig = {
  // Output standalone untuk self-host (Docker / ZCode Sites): .next/standalone
  // berisi server.js + node_modules hasil trace, siap dijalankan `node server.js`.
  output: "standalone",
  poweredByHeader: false,
  reactStrictMode: true,
  serverExternalPackages: [
    "better-sqlite3",
    "sharp",
    // Prisma 8 (berbasis kontrak) — murni JS, aman dibundel Turbopack;
    // hanya paket native yang tetap dieksternalkan.
  ],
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

export default withSentryConfig(nextConfig, {
  // Diisi otomatis oleh integrasi Sentry di Vercel; tanpa env ini build
  // berjalan normal tanpa upload source map.
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: true,
});
