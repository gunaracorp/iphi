"use client";

/**
 * Panel check-in kegiatan (Tahap 5): pindai QR KTA via kamera (BarcodeDetector,
 * progressive enhancement) atau input manual (token QR / nomor anggota).
 * Setiap hasil check-in langsung tampil; kehadiran tercatat di server.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Input, Label, Alert } from "@/components/ui/basic";
import { ScanLine, Keyboard, Camera, CameraOff } from "lucide-react";

interface CheckInResponse {
  ok: boolean;
  error?: string;
  memberName?: string;
  memberNumber?: string | null;
  walkIn?: boolean;
}

export function EventCheckIn({ eventUuid, canManage }: { eventUuid: string; canManage: boolean }) {
  const router = useRouter();
  const [mode, setMode] = useState<"scan" | "manual">(canManage ? "manual" : "manual");
  const [scanning, setScanning] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [busy, setBusy] = useState(false);
  const [value, setValue] = useState("");
  const [log, setLog] = useState<Array<{ ok: boolean; text: string; at: string }>>([]);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const loopRef = useRef<number | null>(null);
  const busyRef = useRef(false);

  const stopCamera = useCallback(() => {
    if (loopRef.current !== null) {
      window.clearInterval(loopRef.current);
      loopRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setScanning(false);
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  const submit = useCallback(
    async (payload: { qr_token?: string; member_number?: string }) => {
      setBusy(true);
      try {
        const res = await fetch(`/api/admin/events/${eventUuid}/checkin`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const d = (await res.json()) as CheckInResponse;
        const at = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
        if (!res.ok || !d.ok) {
          setLog((l) => [{ ok: false, text: d.error ?? "Check-in gagal.", at }, ...l].slice(0, 8));
        } else {
          const tag = d.walkIn ? "WALK-IN" : "TERDAFTAR";
          setLog((l) =>
            [
              { ok: true, text: `${d.memberName} (${d.memberNumber ?? "-"}) — ${tag} · check-in ${d.memberNumber ? "" : ""}berhasil`, at },
              ...l,
            ].slice(0, 8)
          );
          router.refresh();
        }
      } catch {
        setLog((l) => [{ ok: false, text: "Kesalahan jaringan saat check-in.", at: new Date().toISOString() }, ...l].slice(0, 8));
      } finally {
        setBusy(false);
      }
    },
    [eventUuid, router]
  );

  const startCamera = useCallback(async () => {
    setCameraError("");
    const Detector = (
      window as unknown as {
        BarcodeDetector?: new (opts?: { formats?: string[] }) => {
          detect: (source: CanvasImageSource) => Promise<Array<{ rawValue: string }>>;
        };
      }
    ).BarcodeDetector;
    if (!Detector) {
      setCameraError("Browser tidak mendukung pemindaian QR bawaan. Gunakan input manual atau aplikasi pemindai perangkat.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Kamera tidak tersedia di perangkat/peramban ini.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setScanning(true);
      const detector = new Detector({ formats: ["qr_code"] });
      loopRef.current = window.setInterval(async () => {
        if (!videoRef.current || busyRef.current || !streamRef.current) return;
        try {
          const codes = await detector.detect(videoRef.current);
          if (codes.length > 0) {
            const raw = codes[0].rawValue;
            busyRef.current = true;
            stopCamera();
            await submit({ qr_token: raw });
            busyRef.current = false;
          }
        } catch {
          /* frame gagal dibaca — lanjut frame berikutnya */
        }
      }, 350);
    } catch {
      setCameraError("Izin kamera ditolak. Gunakan input manual.");
      stopCamera();
    }
  }, [stopCamera, submit]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = value.trim();
    if (!v) return;
    // Nomor anggota (IPHI-...) → jalur manual; selain itu dianggap token QR
    const payload = /^IPHI-/i.test(v) ? { member_number: v } : { qr_token: v };
    submit(payload);
    setValue("");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Mode check-in">
        <ModeButton active={mode === "manual"} onClick={() => setMode("manual")} icon={Keyboard} label="Input Manual" />
        <ModeButton active={mode === "scan"} onClick={() => setMode("scan")} icon={ScanLine} label="Pindai QR Kamera" />
      </div>

      {mode === "manual" && (
        <form onSubmit={handleManualSubmit} className="space-y-3">
          <div>
            <Label htmlFor="ci-value">Token QR KTA atau nomor anggota</Label>
            <Input
              id="ci-value"
              placeholder="Tempel token QR hasil pemindai perangkat, atau ketik IPHI-2026-000123"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              disabled={busy || !canManage}
              autoComplete="off"
            />
          </div>
          <p className="text-xs leading-relaxed text-warmgray">
            Pemindai QR perangkat (USB/kamera ponsel) mengetik token ke kolom ini — tekan Enter untuk check-in.
            Bisa juga ketik nomor anggota langsung. Anggota belum terdaftar otomatis masuk sebagai <strong>walk-in</strong> (bila kuota tersedia).
          </p>
          <Button type="submit" disabled={busy || !canManage}>
            {busy ? "Memproses..." : "Check-in"}
          </Button>
        </form>
      )}

      {mode === "scan" && (
        <div className="space-y-3">
          {!canManage && <Alert tone="warning">Anda tidak memiliki izin check-in.</Alert>}
          <div className="overflow-hidden rounded-2xl border border-black/10 bg-black/90">
            <video ref={videoRef} playsInline muted className="aspect-video w-full object-cover" aria-label="Kamera pemindai QR" />
          </div>
          <div className="flex flex-wrap gap-2">
            {!scanning ? (
              <Button type="button" onClick={startCamera} disabled={!canManage}>
                <Camera size={16} aria-hidden /> Mulai Pindai
              </Button>
            ) : (
              <Button type="button" variant="danger" onClick={stopCamera}>
                <CameraOff size={16} aria-hidden /> Hentikan
              </Button>
            )}
            <Button type="button" variant="outline" onClick={() => setMode("manual")}>
              Ganti ke input manual
            </Button>
          </div>
          {cameraError && <Alert tone="warning">{cameraError}</Alert>}
          <p className="text-xs text-warmgray">
            Minta anggota menampilkan KTA Digital di portal mereka; arahkan QR ke kamera. Check-in otomatis berhenti setelah satu QR terbaca.
          </p>
        </div>
      )}

      {/* Log hasil */}
      <div>
        <Label>Hasil check-in</Label>
        {log.length === 0 ? (
          <p className="text-sm text-warmgray">Belum ada check-in pada sesi ini.</p>
        ) : (
          <ul className="space-y-2">
            {log.map((l, i) => (
              <li
                key={i}
                className={`rounded-xl px-4 py-2.5 text-sm font-semibold ${l.ok ? "bg-emerald-soft text-primary" : "bg-red-50 text-red-700"}`}
              >
                {l.ok ? "✓ " : "✕ "}
                {l.text}
                <span className="ml-2 text-xs font-normal text-warmgray">{l.at}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function ModeButton({
  active,
  onClick,
  icon: Icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: typeof ScanLine;
  label: string;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
        active ? "bg-primary text-white shadow-card" : "bg-black/5 text-charcoal/70 hover:bg-emerald-soft hover:text-primary"
      }`}
    >
      <Icon size={16} aria-hidden /> {label}
    </button>
  );
}
