/**
 * Logo IPHI — placeholder resmi + dukungan logo resmi organisasi.
 * Per Bagian D Modul 3.E: JANGAN membuat logo IPHI palsu.
 * Placeholder ini jelas-marked dan otomatis digantikan logo resmi
 * setelah pengurus pusat mengunggahnya lewat CMS → Pengaturan.
 */
export function IphiLogo({
  className = "",
  light = false,
  logoUrl = null,
}: {
  className?: string;
  light?: boolean;
  logoUrl?: string | null;
}) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoUrl}
          alt="Logo resmi IPHI"
          width={40}
          height={40}
          className={`h-10 w-10 shrink-0 rounded-full object-cover ${light ? "bg-white/10" : "bg-white ring-1 ring-black/5"}`}
        />
      ) : (
        <span
          aria-hidden
          className={`relative grid h-10 w-10 shrink-0 place-items-center rounded-full ${
            light ? "bg-gold text-primary-deep" : "bg-primary text-gold"
          }`}
        >
          <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6">
            <path
              d="M12 3.2c-3.1 1.9-5.4 5.5-5.4 8.9 0 4 2.4 7.2 5.4 8.7 3-1.5 5.4-4.7 5.4-8.7 0-3.4-2.3-7-5.4-8.9Z"
              stroke="currentColor"
              strokeWidth="1.6"
              fill="none"
            />
            <path d="M12 6.8v10.4M8.6 10.2h6.8" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
          </svg>
        </span>
      )}
      <span className="leading-tight">
        <span className={`block font-serif text-lg font-bold tracking-wide ${light ? "text-white" : "text-primary"}`}>
          IPHI
        </span>
        <span className={`block text-[10px] font-semibold uppercase tracking-widest ${light ? "text-gold-light" : "text-gold"}`}>
          Persaudaraan Haji
        </span>
      </span>
    </span>
  );
}
