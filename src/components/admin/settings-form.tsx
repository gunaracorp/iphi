"use client";

/**
 * Formulir pengaturan sistem — dikelompokkan agar mudah dipahami pengurus:
 * 1. Data Resmi Organisasi (kontak sekretariat, kebijakan KTA)
 * 2. Keanggotaan & Nomor Nasional
 * 3. Keamanan, Batas Sistem & Integrasi
 * Nilai kosong pada kebijakan = keputusan organisasi BELUM disahkan.
 */
import { useState } from "react";
import { Button, Input, Label, Alert } from "@/components/ui/basic";

interface SettingItem {
  key: string;
  value: string;
  label: string;
  description: string;
}

const GROUPS: Array<{ title: string; hint?: string; keys: string[] }> = [
  {
    title: "1. Data Resmi Organisasi",
    hint: "Ditampilkan di situs publik, kontak, dan kartu KTA.",
    keys: ["org_name_official", "secretariat_address", "secretariat_phone", "secretariat_email", "card_validity_years"],
  },
  {
    title: "2. Keanggotaan & Nomor Nasional",
    keys: ["member_number_format", "registration_number_format", "privacy_policy_version", "duplication_check_threshold"],
  },
  {
    title: "3. Keamanan, Batas Sistem & Integrasi",
    hint: "Penyedia eksternal diisi HANYA setelah kontrak resmi tersedia.",
    keys: ["photo_max_bytes", "verification_rate_per_hour", "site_statistics_public", "otp_provider", "wa_provider", "payment_provider"],
  },
];

export function SettingsForm({ settings }: { settings: SettingItem[] }) {
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries(settings.map((s) => [s.key, s.value]))
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  async function save() {
    setBusy(true);
    setError("");
    setMsg("");
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: values }),
      });
      const d = await res.json();
      if (!res.ok || !d.ok) throw new Error(d.error || "Gagal menyimpan.");
      setMsg("Pengaturan tersimpan dan tercatat di audit log.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setBusy(false);
    }
  }

  const byKey = new Map(settings.map((s) => [s.key, s]));
  const knownKeys = new Set(GROUPS.flatMap((g) => g.keys));
  const others = settings.filter((s) => !knownKeys.has(s.key));

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      {error && <Alert tone="danger">{error}</Alert>}
      {msg && <Alert tone="success">{msg}</Alert>}

      {GROUPS.map((group) => (
        <fieldset key={group.title} className="rounded-2xl border border-black/5 bg-cream/60 p-4">
          <legend className="px-2 text-sm font-bold text-primary">{group.title}</legend>
          {group.hint && <p className="mb-3 text-xs text-warmgray">{group.hint}</p>}
          <div className="grid gap-4 md:grid-cols-2">
            {group.keys
              .filter((k) => byKey.has(k))
              .map((key) => {
                const s = byKey.get(key)!;
                return (
                  <div key={key} className={key === "secretariat_address" ? "md:col-span-2" : ""}>
                    <Label htmlFor={`st-${key}`}>{s.label}</Label>
                    <Input
                      id={`st-${key}`}
                      value={values[key] ?? ""}
                      onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
                      placeholder={key === "card_validity_years" ? "Kosong = belum disahkan" : undefined}
                    />
                    <p className="mt-1 text-[11px] leading-relaxed text-warmgray">{s.description}</p>
                  </div>
                );
              })}
          </div>
        </fieldset>
      ))}

      {others.length > 0 && (
        <fieldset className="rounded-2xl border border-black/5 bg-cream/60 p-4">
          <legend className="px-2 text-sm font-bold text-primary">Pengaturan Lainnya</legend>
          <div className="grid gap-4 md:grid-cols-2">
            {others.map((s) => (
              <div key={s.key}>
                <Label htmlFor={`st-${s.key}`}>{s.label}</Label>
                <Input
                  id={`st-${s.key}`}
                  value={values[s.key] ?? ""}
                  onChange={(e) => setValues((v) => ({ ...v, [s.key]: e.target.value }))}
                />
                <p className="mt-1 text-[11px] leading-relaxed text-warmgray">{s.description}</p>
              </div>
            ))}
          </div>
        </fieldset>
      )}

      <Button type="submit" disabled={busy}>
        {busy ? "Menyimpan..." : "Simpan Pengaturan"}
      </Button>
    </form>
  );
}
