/**
 * WIZARD PENDAFTARAN 7 TAHAP (Bagian J — Smart Registration Experience):
 * 1 Data dasar → 2 Kontak → 3 Wilayah organisasi → 4 Foto →
 * 5 Pernyataan & privasi → 6 Pemeriksaan → 7 Selesai (submit di langkah 6→7).
 * Progress bar, autosave draf (localStorage), validasi langsung, Bahasa Indonesia.
 */
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Button, Card, Input, Label, Select, Textarea, Alert, FieldError } from "@/components/ui/basic";
import { PhotoCrop } from "@/components/site/photo-crop";
import { CheckCircle2, ChevronLeft, ChevronRight, ShieldCheck, AlertTriangle } from "lucide-react";

interface UnitOpt { id: number; name: string; levelLabel: string; code: string }

const STEPS = ["Data Dasar", "Kontak", "Wilayah Organisasi", "Foto", "Pernyataan", "Pemeriksaan"];

interface FormState {
  fullName: string;
  gender: "" | "L" | "P";
  phone: string;
  email: string;
  address: string;
  orgUnitId: string;
  membershipTypeId: string;
  photo: string | null;
  statementAgreed: boolean;
  privacyConsented: boolean;
  createAccount: boolean;
  password: string;
  password2: string;
}

const EMPTY: FormState = {
  fullName: "", gender: "", phone: "", email: "", address: "",
  orgUnitId: "", membershipTypeId: "1",
  photo: null, statementAgreed: false, privacyConsented: false,
  createAccount: false, password: "", password2: "",
};

const DRAFT_KEY = "siphi_daftar_draft_v1";

export function RegistrationWizard() {
  const [step, setStep] = useState(0);
  const [units, setUnits] = useState<UnitOpt[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [dupFlagged, setDupFlagged] = useState<boolean | null>(null);
  const [result, setResult] = useState<{ registrationNumber: string; trackingUrl: string; accountCreated: boolean } | null>(null);
  const [form, setForm] = useState<FormState>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem(DRAFT_KEY);
        if (saved) return { ...EMPTY, ...JSON.parse(saved), photo: null } as FormState;
      } catch { /* abaikan draf rusak */ }
    }
    return EMPTY;
  });

  // Autosave draf (tanpa foto/password)
  useEffect(() => {
    const { photo, password, password2, ...safe } = form;
    void photo; void password; void password2;
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(safe)); } catch { /* penuh */ }
  }, [form]);

  // Muat unit organisasi + jenis keanggotaan default
  useEffect(() => {
    fetch("/api/register/org-units")
      .then((r) => r.json())
      .then((d) => { if (d.ok) setUnits(d.units); })
      .catch(() => setUnits([]));
  }, []);

  const set = <K extends keyof FormState>(key: K, val: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: val }));
    setErrors((e) => ({ ...e, [key]: "" }));
  };

  const validateStep = (s: number): boolean => {
    const e: Record<string, string> = {};
    if (s === 0) {
      if (form.fullName.trim().length < 3) e.fullName = "Nama lengkap minimal 3 karakter.";
      if (form.fullName.trim().length > 100) e.fullName = "Nama lengkap maksimal 100 karakter.";
      if (!form.gender) e.gender = "Pilih jenis kelamin.";
    }
    if (s === 1) {
      const phone = form.phone.replace(/[^0-9]/g, "");
      if (!/^0\d{8,13}$/.test(phone)) e.phone = "Nomor HP harus format 08xxxxxxxxxx (9-14 digit).";
      if (form.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email)) e.email = "Email tidak valid.";
    }
    if (s === 2) {
      if (!form.orgUnitId) e.orgUnitId = "Pilih unit organisasi terdekat Anda.";
    }
    if (s === 4) {
      if (!form.statementAgreed) e.statementAgreed = "Pernyataan wajib disetujui.";
      if (!form.privacyConsented) e.privacyConsented = "Persetujuan privasi wajib diberikan.";
      if (form.createAccount) {
        if (form.password.length < 8) e.password = "Password minimal 8 karakter.";
        if (form.password !== form.password2) e.password2 = "Konfirmasi password tidak sama.";
        if (!form.email && !form.phone) e.email = "Email atau nomor HP diperlukan untuk akun.";
      }
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const checkDuplicate = useCallback(async () => {
    setDupFlagged(null);
    try {
      const res = await fetch("/api/register/check-duplicate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName: form.fullName, phone: form.phone, orgUnitId: Number(form.orgUnitId) }),
      });
      const d = await res.json();
      if (d.ok) setDupFlagged(Boolean(d.possibleDuplicate));
    } catch { setDupFlagged(null); }
  }, [form.fullName, form.phone, form.orgUnitId]);

  const submit = async () => {
    setSubmitting(true);
    setSubmitError("");
    try {
      const res = await fetch("/api/register/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: form.fullName.trim(),
          phone: form.phone,
          email: form.email || "",
          address: form.address || "",
          gender: form.gender,
          orgUnitId: Number(form.orgUnitId),
          membershipTypeId: Number(form.membershipTypeId),
          photoDataUrl: form.photo ?? undefined,
          statementAgreed: true,
          privacyConsented: true,
          createAccount: form.createAccount,
          password: form.createAccount ? form.password : undefined,
        }),
      });
      const d = await res.json();
      if (!res.ok || !d.ok) throw new Error(d.error || "Pengiriman gagal.");
      setResult({ registrationNumber: d.registrationNumber, trackingUrl: d.trackingUrl, accountCreated: d.accountCreated });
      try { localStorage.removeItem(DRAFT_KEY); } catch { /* abaikan */ }
      setStep(6);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setSubmitting(false);
    }
  };

  const next = () => {
    if (!validateStep(step)) return;
    if (step === 5) { submit(); return; }
    setStep((s) => Math.min(s + 1, 5));
    window.scrollTo({ top: 0 });
  };
  const back = () => { setStep((s) => Math.max(s - 1, 0)); window.scrollTo({ top: 0 }); };

  const selectedUnit = useMemo(() => units.find((u) => String(u.id) === form.orgUnitId), [units, form.orgUnitId]);

  /* ---------- Layar sukses ---------- */
  if (result) {
    return (
      <Card className="mx-auto max-w-2xl p-8 text-center">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-soft text-primary">
          <CheckCircle2 size={34} aria-hidden />
        </span>
        <h2 className="mt-4 font-serif text-2xl font-bold text-primary">Permohonan Terkirim</h2>
        <p className="mt-2 text-sm text-warmgray">
          Permohonan keanggotaan Anda telah diterima dan akan diperiksa oleh pengurus berwenang
          sesuai alur organisasi.
        </p>
        <div className="mt-6 rounded-2xl bg-cream p-5">
          <p className="text-xs uppercase tracking-widest text-warmgray">Nomor Registrasi Anda</p>
          <p className="mt-1 font-mono text-2xl font-bold text-charcoal">{result.registrationNumber}</p>
          <p className="mt-2 text-xs text-warmgray">Simpan nomor ini untuk memantau status permohonan.</p>
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href={result.trackingUrl} className="rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white hover:bg-primary-dark">
            Pantau Status
          </Link>
          {result.accountCreated && (
            <Link href="/login" className="rounded-xl border border-primary/25 px-5 py-3 text-sm font-semibold text-primary hover:bg-emerald-soft">
              Masuk ke Portal Anggota
            </Link>
          )}
          <Link href="/" className="rounded-xl px-5 py-3 text-sm font-semibold text-warmgray hover:text-primary">
            Kembali ke Beranda
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      {/* Progress */}
      <ol className="mb-8 flex items-center" aria-label="Langkah pendaftaran">
        {STEPS.map((label, i) => (
          <li key={label} className={`flex items-center ${i < STEPS.length - 1 ? "flex-1" : ""}`}>
            <div className="flex flex-col items-center gap-1.5">
              <span
                className={`grid h-8 w-8 place-items-center rounded-full text-xs font-bold ${
                  i < step ? "wizard-step-done" : i === step ? "wizard-step-active" : "bg-black/5 text-warmgray"
                }`}
                aria-current={i === step ? "step" : undefined}
              >
                {i < step ? "✓" : i + 1}
              </span>
              <span className={`hidden text-[11px] font-semibold sm:block ${i === step ? "text-primary" : "text-warmgray"}`}>
                {label}
              </span>
            </div>
            {i < STEPS.length - 1 && <span className={`mx-2 h-0.5 flex-1 ${i < step ? "bg-emerald-brand" : "bg-black/10"}`} aria-hidden />}
          </li>
        ))}
      </ol>

      <Card className="p-6 md:p-8">
        {submitError && <div className="mb-4"><Alert tone="danger">{submitError}</Alert></div>}

        {/* LANGKAH 1: Data dasar */}
        {step === 0 && (
          <div className="space-y-4">
            <h2 className="font-serif text-xl font-bold text-primary">Langkah 1 — Data Dasar</h2>
            <p className="text-sm text-warmgray">Isi sesuai identitas resmi Anda sebagai alumni haji.</p>
            <div>
              <Label htmlFor="fullName">Nama Lengkap *</Label>
              <Input id="fullName" value={form.fullName} onChange={(e) => set("fullName", e.target.value)} placeholder="Sesuai identitas resmi" maxLength={100} autoComplete="name" />
              <FieldError message={errors.fullName} />
            </div>
            <div>
              <Label htmlFor="gender">Jenis Kelamin *</Label>
              <Select id="gender" value={form.gender} onChange={(e) => set("gender", e.target.value as "L" | "P" | "")}>
                <option value="">— Pilih —</option>
                <option value="L">Laki-laki (H.)</option>
                <option value="P">Perempuan (Hj.)</option>
              </Select>
              <FieldError message={errors.gender} />
            </div>
            <div>
              <Label htmlFor="mtype">Jenis Keanggotaan</Label>
              <Select id="mtype" value={form.membershipTypeId} onChange={(e) => set("membershipTypeId", e.target.value)}>
                <option value="1">Anggota Biasa</option>
                <option value="2">Anggota Kehormatan (dengan syarat organisasi)</option>
              </Select>
            </div>
          </div>
        )}

        {/* LANGKAH 2: Kontak */}
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="font-serif text-xl font-bold text-primary">Langkah 2 — Kontak</h2>
            <p className="text-sm text-warmgray">Nomor HP aktif digunakan untuk informasi persetujuan keanggotaan.</p>
            <div>
              <Label htmlFor="phone">Nomor HP Aktif *</Label>
              <Input id="phone" inputMode="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="08xxxxxxxxxx" autoComplete="tel" />
              <FieldError message={errors.phone} />
            </div>
            <div>
              <Label htmlFor="email">Email (opsional)</Label>
              <Input id="email" type="email" value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="nama@email.com" autoComplete="email" />
              <FieldError message={errors.email} />
            </div>
            <div>
              <Label htmlFor="address">Alamat Domisili (opsional)</Label>
              <Textarea id="address" value={form.address} onChange={(e) => set("address", e.target.value)} rows={2} placeholder="Kota/kelurahan domisili saat ini" maxLength={200} />
            </div>
            <p className="text-xs leading-relaxed text-warmgray">
              Kami TIDAK meminta NIK, nomor KK, paspor, atau salinan dokumen kependudukan — sesuai
              prinsip minimisasi data (UU Pelindungan Data Pribadi).
            </p>
          </div>
        )}

        {/* LANGKAH 3: Wilayah */}
        {step === 2 && (
          <div className="space-y-4">
            <h2 className="font-serif text-xl font-bold text-primary">Langkah 3 — Wilayah Organisasi</h2>
            <p className="text-sm text-warmgray">
              Pilih unit organisasi IPHI terdekat (ranting/kelurahan atau cabang/kecamatan).
              Bila unit Anda belum terdaftar, hubungi sekretariat.
            </p>
            <div>
              <Label htmlFor="orgUnit">Unit Organisasi *</Label>
              {units.length === 0 ? (
                <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
                  Daftar unit sedang tidak tersedia — silakan hubungi sekretariat.
                </p>
              ) : (
                <Select id="orgUnit" value={form.orgUnitId} onChange={(e) => set("orgUnitId", e.target.value)}>
                  <option value="">— Pilih unit organisasi —</option>
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>{u.levelLabel} — {u.name}</option>
                  ))}
                </Select>
              )}
              <FieldError message={errors.orgUnitId} />
            </div>
            {selectedUnit && (
              <p className="rounded-xl bg-emerald-soft px-4 py-3 text-sm text-primary-dark">
                Terpilih: <strong>{selectedUnit.name}</strong> ({selectedUnit.code})
              </p>
            )}
          </div>
        )}

        {/* LANGKAH 4: Foto */}
        {step === 3 && (
          <div className="space-y-4">
            <h2 className="font-serif text-xl font-bold text-primary">Langkah 4 — Foto Anggota</h2>
            <p className="text-sm text-warmgray">
              Foto akan tampil pada Kartu Tanda Anggota. Geser untuk mengatur posisi.
              Foto tersimpan aman dan hanya diakses sesuai kebijakan privasi.
            </p>
            <PhotoCrop value={form.photo} onChange={(v) => set("photo", v)} />
            <p className="text-xs text-warmgray">
              Foto TIDAK digunakan untuk pengenalan wajah/biometrik (sesuai kebijakan privasi).
            </p>
          </div>
        )}

        {/* LANGKAH 5: Pernyataan */}
        {step === 4 && (
          <div className="space-y-4">
            <h2 className="font-serif text-xl font-bold text-primary">Langkah 5 — Pernyataan &amp; Persetujuan</h2>
            <label className="flex cursor-pointer gap-3 rounded-2xl border border-black/10 bg-white p-4">
              <input type="checkbox" checked={form.statementAgreed} onChange={(e) => set("statementAgreed", e.target.checked)} className="mt-1 h-4 w-4 accent-[#0b5138]" />
              <span className="text-sm leading-relaxed text-charcoal">
                <strong>Pernyataan kelayakan anggota.</strong> Saya menyatakan saya adalah alumni haji
                Indonesia dan layak menjadi anggota sesuai AD/ART organisasi; data yang saya isi benar
                dan dapat dipertanggungjawabkan.
                <FieldError message={errors.statementAgreed} />
              </span>
            </label>
            <label className="flex cursor-pointer gap-3 rounded-2xl border border-black/10 bg-white p-4">
              <input type="checkbox" checked={form.privacyConsented} onChange={(e) => set("privacyConsented", e.target.checked)} className="mt-1 h-4 w-4 accent-[#0b5138]" />
              <span className="text-sm leading-relaxed text-charcoal">
                <strong>Persetujuan pemberitahuan privasi.</strong> Saya membaca dan menyetujui{" "}
                <Link href="/kebijakan-privasi" className="font-semibold text-primary underline" target="_blank">Kebijakan Privasi</Link>{" "}
                serta <Link href="/ketentuan-penggunaan" className="font-semibold text-primary underline" target="_blank">Ketentuan Penggunaan</Link>.
                <FieldError message={errors.privacyConsented} />
              </span>
            </label>

            <div className="rounded-2xl border border-black/10 bg-cream p-4">
              <label className="flex cursor-pointer items-start gap-3">
                <input type="checkbox" checked={form.createAccount} onChange={(e) => set("createAccount", e.target.checked)} className="mt-1 h-4 w-4 accent-[#0b5138]" />
                <span className="text-sm text-charcoal">
                  <strong>Buat akun portal anggota</strong> — untuk memantau status permohonan, melihat KTA
                  digital, dan mengunduh kartu.
                </span>
              </label>
              {form.createAccount && (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="pw1">Password *</Label>
                    <Input id="pw1" type="password" value={form.password} onChange={(e) => set("password", e.target.value)} autoComplete="new-password" />
                    <FieldError message={errors.password} />
                  </div>
                  <div>
                    <Label htmlFor="pw2">Ulangi Password *</Label>
                    <Input id="pw2" type="password" value={form.password2} onChange={(e) => set("password2", e.target.value)} autoComplete="new-password" />
                    <FieldError message={errors.password2} />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* LANGKAH 6: Pemeriksaan + submit */}
        {step === 5 && (
          <div className="space-y-4">
            <h2 className="font-serif text-xl font-bold text-primary">Langkah 6 — Pemeriksaan Akhir</h2>
            <dl className="divide-y divide-black/5 rounded-2xl border border-black/10 bg-white">
              <Row label="Nama Lengkap" value={form.fullName} />
              <Row label="Jenis Kelamin" value={form.gender === "L" ? "Laki-laki" : form.gender === "P" ? "Perempuan" : "—"} />
              <Row label="Nomor HP" value={form.phone} />
              <Row label="Email" value={form.email || "—"} />
              <Row label="Alamat" value={form.address || "—"} />
              <Row label="Unit Organisasi" value={selectedUnit ? `${selectedUnit.name} (${selectedUnit.code})` : "—"} />
              <Row label="Jenis Keanggotaan" value={form.membershipTypeId === "2" ? "Anggota Kehormatan" : "Anggota Biasa"} />
              <Row label="Foto" value={form.photo ? "Terlampir (terpotong persegi)" : "Tidak ada — dapat ditambahkan kemudian"} />
              <Row label="Akun Portal" value={form.createAccount ? "Ya — dibuat setelah submit" : "Tidak — dapat dibuat kemudian"} />
            </dl>

            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" variant="outline" onClick={checkDuplicate}>
                <ShieldCheck size={16} /> Periksa Indikasi Duplikasi
              </Button>
              {dupFlagged === false && <span className="text-sm font-semibold text-emerald-700">Tidak ada indikasi duplikasi.</span>}
              {dupFlagged === true && (
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-700">
                  <AlertTriangle size={16} aria-hidden /> Terindikasi pernah terdaftar — permohonan tetap dapat dikirim dan akan diperiksa manual oleh operator.
                </span>
              )}
            </div>

            <Alert tone="info">
              Setelah dikirim: operator memverifikasi permohonan, lalu pengurus berwenang menyetujui.
              Bila disetujui, nomor anggota nasional dan KTA digital diterbitkan otomatis.
            </Alert>
          </div>
        )}

        {/* Navigasi */}
        <div className="mt-8 flex items-center justify-between">
          <Button type="button" variant="ghost" onClick={back} disabled={step === 0 || submitting}>
            <ChevronLeft size={16} /> Kembali
          </Button>
          {step < 5 ? (
            <Button type="button" onClick={next} disabled={step === 2 && !form.orgUnitId}>
              Lanjut <ChevronRight size={16} />
            </Button>
          ) : (
            <Button type="button" onClick={next} disabled={submitting}>
              {submitting ? "Mengirim..." : "Kirim Permohonan"}
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 px-4 py-3">
      <dt className="text-sm text-warmgray">{label}</dt>
      <dd className="text-right text-sm font-semibold text-charcoal">{value}</dd>
    </div>
  );
}
