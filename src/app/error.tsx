"use client";

/**
 * Halaman error runtime — tanpa detail internal (Bagian H.25).
 */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="grid min-h-screen place-items-center bg-cream px-4">
      <div className="premium-card max-w-md p-8 text-center">
        <p className="font-serif text-5xl font-bold text-primary">Ups</p>
        <h1 className="mt-3 font-serif text-lg font-bold text-charcoal">Terjadi Kendala Sementara</h1>
        <p className="mt-2 text-sm leading-relaxed text-warmgray">
          Maaf, terjadi kesalahan pada sistem. Tim teknis telah menerima catatan kejadian.
          Silakan coba lagi.
        </p>
        <button
          onClick={reset}
          className="mt-5 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white hover:bg-primary-dark"
        >
          Coba Lagi
        </button>
      </div>
    </div>
  );
}
