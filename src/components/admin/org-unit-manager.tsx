"use client";

/**
 * Manajer unit organisasi (Tahap 4, Modul 7):
 * - tambah unit baru di bawah unit induk (pengajuan pembentukan unit)
 * - edit data unit (identitas, kontak, SK pembentukan, masa bakti)
 * - aktivasi / penonaktifan unit (diblok bila ada anak aktif / anggota aktif)
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Input, Label, Select, Textarea, Alert, Badge } from "@/components/ui/basic";

export interface UnitItem {
  id: number;
  code: string;
  name: string;
  level: string;
  levelLabel: string;
  parentId: number | null;
  isActive: boolean;
  address: string | null;
  workArea: string | null;
  phone: string | null;
  email: string | null;
  skNumber: string | null;
  skDate: string | null;
  tenureStart: string | null;
  tenureEnd: string | null;
  memberCount: number;
}

interface Props {
  units: UnitItem[];
  selectedId: number;
  canManage: boolean;
}

export function OrgUnitManager({ units, selectedId, canManage }: Props) {
  const router = useRouter();
  const selected = units.find((u) => u.id === selectedId);
  const [msg, setMsg] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [edit, setEdit] = useState(false);

  const [newForm, setNewForm] = useState({
    parent_id: String(selectedId),
    code: "",
    name: "",
    address: "",
    work_area: "",
    phone: "",
    email: "",
    sk_number: "",
    sk_date: "",
    tenure_start: "",
    tenure_end: "",
  });
  const [editForm, setEditForm] = useState<Record<string, string>>({});

  function loadEditForm(u: UnitItem) {
    setEditForm({
      name: u.name,
      address: u.address ?? "",
      work_area: u.workArea ?? "",
      phone: u.phone ?? "",
      email: u.email ?? "",
      sk_number: u.skNumber ?? "",
      sk_date: u.skDate ?? "",
      tenure_start: u.tenureStart ?? "",
      tenure_end: u.tenureEnd ?? "",
    });
    setEdit(true);
  }

  async function post(url: string, payload: Record<string, unknown>) {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await res.json();
      if (!res.ok || !d.ok) throw new Error(d.error || "Gagal menyimpan.");
      setMsg({ tone: "success", text: "Perubahan tersimpan dan tercatat di jejak audit." });
      router.refresh();
      return true;
    } catch (err) {
      setMsg({ tone: "danger", text: err instanceof Error ? err.message : "Terjadi kesalahan." });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function toggleUnit(u: UnitItem) {
    const verb = u.isActive ? "menonaktifkan" : "mengaktifkan";
    if (!confirm(`Yakin ${verb} unit "${u.name}"?`)) return;
    await post(`/api/admin/organizations/${u.id}/action`, { action: u.isActive ? "nonaktifkan" : "aktifkan" });
  }

  if (!selected) {
    return <p className="text-sm text-warmgray">Pilih unit untuk melihat dan mengelola data.</p>;
  }

  const childLevels: Record<string, string> = {
    pusat: "wilayah", wilayah: "daerah", daerah: "cabang", cabang: "ranting",
  };
  const newLevel = childLevels[selected.level];

  return (
    <div className="space-y-4">
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}

      {/* Ringkasan unit terpilih */}
      <div className="rounded-2xl bg-cream p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={selected.level === "pusat" ? "green" : "gold"}>{selected.levelLabel}</Badge>
          <span className="font-bold text-charcoal">{selected.name}</span>
          <span className="font-mono text-xs text-warmgray">{selected.code}</span>
          {!selected.isActive && <Badge tone="red">Nonaktif</Badge>}
          <span className="ml-auto text-xs font-semibold text-primary">{selected.memberCount} anggota</span>
        </div>
        <dl className="mt-3 grid gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2">
          <div><dt className="inline font-semibold text-charcoal">Alamat: </dt><dd className="inline text-warmgray">{selected.address || "—"}</dd></div>
          <div><dt className="inline font-semibold text-charcoal">Wilayah kerja: </dt><dd className="inline text-warmgray">{selected.workArea || "—"}</dd></div>
          <div><dt className="inline font-semibold text-charcoal">Kontak: </dt><dd className="inline text-warmgray">{[selected.phone, selected.email].filter(Boolean).join(" · ") || "—"}</dd></div>
          <div><dt className="inline font-semibold text-charcoal">SK pembentukan: </dt><dd className="inline text-warmgray">{[selected.skNumber, selected.skDate].filter(Boolean).join(" · ") || "—"}</dd></div>
          <div><dt className="inline font-semibold text-charcoal">Masa bakti: </dt><dd className="inline text-warmgray">{[selected.tenureStart, selected.tenureEnd].filter(Boolean).join(" s.d. ") || "—"}</dd></div>
        </dl>
        {canManage && (
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => (edit ? setEdit(false) : loadEditForm(selected))}>
              {edit ? "Tutup Formulir Edit" : "Edit Data Unit"}
            </Button>
            {selected.level !== "pusat" && (
              <Button size="sm" variant={selected.isActive ? "danger" : "outline"} disabled={busy} onClick={() => toggleUnit(selected)}>
                {selected.isActive ? "Nonaktifkan Unit" : "Aktifkan Unit"}
              </Button>
            )}
            {newLevel && (
              <Button size="sm" variant="gold" onClick={() => setShowNew((v) => !v)}>
                {showNew ? "Tutup Formulir Unit Baru" : `+ Unit Baru (${newLevel})`}
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Formulir unit baru */}
      {canManage && showNew && (
        <form
          className="space-y-3 rounded-2xl border border-emerald-soft bg-white p-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await post("/api/admin/organizations", newForm);
            if (ok) {
              setNewForm({ ...newForm, code: "", name: "", address: "", work_area: "", phone: "", email: "", sk_number: "", sk_date: "", tenure_start: "", tenure_end: "" });
              setShowNew(false);
            }
          }}
        >
          <p className="text-sm font-bold text-charcoal">Pembentukan unit baru — tingkat {newLevel}</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div><Label>Kode unit *</Label><Input value={newForm.code} onChange={(e) => setNewForm({ ...newForm, code: e.target.value })} placeholder="mis. IPHI-JK-02-07" required /></div>
            <div className="sm:col-span-2"><Label>Nama unit *</Label><Input value={newForm.name} onChange={(e) => setNewForm({ ...newForm, name: e.target.value })} placeholder={`Nama ${newLevel}`} required /></div>
            <div><Label>Telepon</Label><Input value={newForm.phone} onChange={(e) => setNewForm({ ...newForm, phone: e.target.value })} /></div>
            <div className="sm:col-span-2"><Label>Alamat sekretariat</Label><Input value={newForm.address} onChange={(e) => setNewForm({ ...newForm, address: e.target.value })} /></div>
            <div><Label>Email resmi</Label><Input type="email" value={newForm.email} onChange={(e) => setNewForm({ ...newForm, email: e.target.value })} /></div>
            <div><Label>Wilayah kerja</Label><Input value={newForm.work_area} onChange={(e) => setNewForm({ ...newForm, work_area: e.target.value })} /></div>
            <div><Label>Nomor SK pembentukan</Label><Input value={newForm.sk_number} onChange={(e) => setNewForm({ ...newForm, sk_number: e.target.value })} /></div>
            <div><Label>Tanggal SK</Label><Input type="date" value={newForm.sk_date} onChange={(e) => setNewForm({ ...newForm, sk_date: e.target.value })} /></div>
            <div><Label>Masa bakti mulai</Label><Input type="date" value={newForm.tenure_start} onChange={(e) => setNewForm({ ...newForm, tenure_start: e.target.value })} /></div>
            <div><Label>Masa bakti akhir</Label><Input type="date" value={newForm.tenure_end} onChange={(e) => setNewForm({ ...newForm, tenure_end: e.target.value })} /></div>
          </div>
          <Button type="submit" disabled={busy}>{busy ? "Menyimpan..." : "Simpan Unit Baru"}</Button>
        </form>
      )}

      {/* Formulir edit unit */}
      {canManage && edit && (
        <form
          className="space-y-3 rounded-2xl border border-emerald-soft bg-white p-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await post(`/api/admin/organizations/${selected.id}/action`, { action: "ubah", ...editForm });
            if (ok) setEdit(false);
          }}
        >
          <p className="text-sm font-bold text-charcoal">Edit data unit — {selected.name}</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2"><Label>Nama unit *</Label><Input value={editForm.name ?? ""} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} required /></div>
            <div><Label>Telepon</Label><Input value={editForm.phone ?? ""} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} /></div>
            <div><Label>Email resmi</Label><Input type="email" value={editForm.email ?? ""} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} /></div>
            <div className="sm:col-span-2"><Label>Alamat sekretariat</Label><Textarea rows={2} value={editForm.address ?? ""} onChange={(e) => setEditForm({ ...editForm, address: e.target.value })} /></div>
            <div><Label>Wilayah kerja</Label><Input value={editForm.work_area ?? ""} onChange={(e) => setEditForm({ ...editForm, work_area: e.target.value })} /></div>
            <div><Label>Nomor SK pembentukan</Label><Input value={editForm.sk_number ?? ""} onChange={(e) => setEditForm({ ...editForm, sk_number: e.target.value })} /></div>
            <div><Label>Tanggal SK</Label><Input type="date" value={editForm.sk_date ?? ""} onChange={(e) => setEditForm({ ...editForm, sk_date: e.target.value })} /></div>
            <div><Label>Masa bakti mulai</Label><Input type="date" value={editForm.tenure_start ?? ""} onChange={(e) => setEditForm({ ...editForm, tenure_start: e.target.value })} /></div>
            <div><Label>Masa bakti akhir</Label><Input type="date" value={editForm.tenure_end ?? ""} onChange={(e) => setEditForm({ ...editForm, tenure_end: e.target.value })} /></div>
          </div>
          <Button type="submit" disabled={busy}>{busy ? "Menyimpan..." : "Simpan Perubahan Unit"}</Button>
        </form>
      )}
    </div>
  );
}
