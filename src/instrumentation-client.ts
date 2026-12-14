/**
 * Instrumentasi KLIEN (peramban) — Sentry Web SDK.
 * Aktif hanya bila NEXT_PUBLIC_SENTRY_DSN tersedia (disuntik integrasi Vercel).
 */
import * as Sentry from "@sentry/nextjs";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.SENTRY_ENVIRONMENT ?? "production",
    tracesSampleRate: 0.1,
  });
}
