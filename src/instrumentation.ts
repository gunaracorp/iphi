/**
 * Instrumentasi SERVER — Next.js memanggil register() sekali saat boot runtime.
 *
 * Tanpa DSN (dev/demo tanpa akun Sentry) init dilewati: nol overhead.
 * Saat deploy Vercel dengan integrasi marketplace Sentry, env berikut disuntik
 * otomatis: NEXT_PUBLIC_SENTRY_DSN, SENTRY_ORG, SENTRY_PROJECT, SENTRY_AUTH_TOKEN.
 */
export async function register() {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN || process.env.SENTRY_DSN;
  if (!dsn) return;

  const environment = process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV;
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const Sentry = await import("@sentry/nextjs");
    Sentry.init({
      dsn,
      environment,
      tracesSampleRate: 0.1,
    });
  }
  if (process.env.NEXT_RUNTIME === "edge") {
    const Sentry = await import("@sentry/nextjs");
    Sentry.init({
      dsn,
      environment,
      tracesSampleRate: 0.1,
    });
  }
}

/** Tangkap error dari Server Actions ke Sentry (jika terkonfigurasi). */
export async function onRequestError(
  error: unknown,
  request: { path: string; method: string; headers: Record<string, string | undefined> },
  context: { routerKind: string; routePath: string; routeType: string }
): Promise<void> {
  const Sentry = await import("@sentry/nextjs");
  Sentry.captureRequestError(error, request, context);
}
