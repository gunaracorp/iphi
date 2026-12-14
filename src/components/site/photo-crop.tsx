/**
 * Komponen crop foto sederhana (drag untuk geser) → JPEG persegi 720px.
 * Kompresi di sisi klien; validasi ulang server-side (magic bytes + sharp).
 */
"use client";

import { useCallback, useRef, useState } from "react";
import { Button } from "@/components/ui/basic";
import { ImagePlus, RefreshCcw } from "lucide-react";

const BOX = 320; // px tampilan

export function PhotoCrop({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (dataUrl: string | null) => void;
}) {
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [error, setError] = useState("");
  const dragRef = useRef<{ startX: number; startY: number; ox: number; oy: number } | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const handleFile = useCallback((file: File) => {
    setError("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Format tidak didukung. Gunakan JPEG, PNG, atau WEBP.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError("Ukuran file maksimal 8 MB sebelum kompresi.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setImgSrc(String(reader.result));
      setOffset({ x: 0, y: 0 });
      setZoom(1);
    };
    reader.readAsDataURL(file);
  }, []);

  const clamp = (val: number, imgSize: number, zoomF: number) => {
    const shown = (BOX / 2) / zoomF;
    const max = Math.max(0, (imgSize * zoomF) / 2 - BOX / 2);
    return Math.min(max, Math.max(-max, val));
  };

  const exportImage = useCallback(() => {
    const img = imgRef.current;
    if (!img) return;
    const canvas = document.createElement("canvas");
    canvas.width = 720;
    canvas.height = 720;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    // Gambar area kotak 320px tampilan → skala ke 720px
    const scale = 720 / BOX;
    const dw = img.naturalWidth * zoom * scale;
    const dh = img.naturalHeight * zoom * scale;
    const dx = 360 - ((img.naturalWidth * zoom) / 2 + offset.x) * scale;
    const dy = 360 - ((img.naturalHeight * zoom) / 2 + offset.y) * scale;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 720, 720);
    ctx.drawImage(img, dx, dy, dw, dh);
    onChange(canvas.toDataURL("image/jpeg", 0.85));
  }, [offset, zoom, onChange]);

  return (
    <div className="space-y-3">
      {!imgSrc && !value && (
        <label
          className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-primary/30 bg-emerald-soft/40 px-6 py-10 text-center transition-colors hover:bg-emerald-soft"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) handleFile(f);
          }}
        >
          <ImagePlus size={32} className="text-primary" aria-hidden />
          <span className="text-sm font-semibold text-primary">Klik untuk memilih foto</span>
          <span className="text-xs text-warmgray">JPEG/PNG/WEBP — hadap depan, wajah jelas, tanpa topi/kacamata gelap</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
            }}
          />
        </label>
      )}

      {(imgSrc || value) && (
        <div className="space-y-3">
          <div
            className="relative mx-auto cursor-move overflow-hidden rounded-2xl border border-black/10"
            style={{ width: BOX, height: BOX, touchAction: "none" }}
            onPointerDown={(e) => {
              (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
              dragRef.current = { startX: e.clientX, startY: e.clientY, ox: offset.x, oy: offset.y };
            }}
            onPointerMove={(e) => {
              if (!dragRef.current || !imgRef.current) return;
              const dx = e.clientX - dragRef.current.startX;
              const dy = e.clientY - dragRef.current.startY;
              const img = imgRef.current;
              const base = Math.max(BOX, Math.max(img.naturalWidth, img.naturalHeight) * zoom * (BOX / Math.min(img.naturalWidth, img.naturalHeight)));
              setOffset({
                x: clamp(dragRef.current.ox + dx, img.naturalWidth, zoom * (BOX / Math.min(img.naturalWidth, img.naturalHeight))),
                y: clamp(dragRef.current.oy + dy, img.naturalHeight, zoom * (BOX / Math.min(img.naturalWidth, img.naturalHeight))),
              });
              void base;
            }}
            onPointerUp={() => {
              dragRef.current = null;
              exportImage();
            }}
            role="application"
            aria-label="Area potong foto — geser untuk mengatur posisi wajah"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={imgRef}
              src={(imgSrc ?? value)!}
              alt="Pratinjau foto"
              draggable={false}
              onLoad={() => exportImage()}
              className="pointer-events-none absolute select-none"
              style={{
                width: "auto",
                height: "auto",
                minWidth: BOX,
                minHeight: BOX,
                maxWidth: "none",
                transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
                left: "50%",
                top: "50%",
              }}
            />
            <div className="pointer-events-none absolute inset-0 border-4 border-white/40" />
          </div>

          <p className="text-center text-xs text-warmgray">Geser foto untuk mengatur posisi wajah di dalam kotak.</p>

          <div className="flex items-center justify-center gap-2">
            <label className="cursor-pointer rounded-xl border border-primary/25 bg-white px-3 py-2 text-xs font-semibold text-primary hover:bg-emerald-soft">
              <RefreshCcw size={14} className="mr-1 inline" aria-hidden /> Ganti foto
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFile(f);
                }}
              />
            </label>
            {value && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  onChange(null);
                  setImgSrc(null);
                }}
              >
                Hapus foto
              </Button>
            )}
          </div>
          {error && <p className="text-center text-xs font-semibold text-red-700">{error}</p>}
        </div>
      )}
    </div>
  );
}
