"use client";

/**
 * Manajer pengurus (Tahap 4, Modul 7):
 * - tambah / ubah pengurus (jabatan, urutan, kontak, SK, masa bakti)
 * - tautkan ke anggota terdaftar di unit yang sama
 * - nonaktifkan (akhir masa bakti — riwayat tersimpan) / aktifkan kembali
 * - unggah & unduh dokumen SK (PDF/JPG/PNG, privat)
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button, Input, Label, Select, Alert, Badge } from "@/components/ui/basic";
import { formatDateId } from "@/lib/utils";

export interface OfficerItem {
  id: number;
  name: string;
  position: string;
  positionOrder: number;
  phone: string | null;
  skNumber: string | null;
  skDate: string | null;
  skFileId: number | null;
  memberId: number | null;
  memberNumber: string | null;
  isActive: boolean;
  startDate: string | null;
  endDate: string | null;
  note: string | null;
}

export interface MemberOption {
  id: number;
  memberNumber: string | null;
  fullName: string;
}

const POSITIONS = [
  "Ketua", "Wakil Ketua", "Sekretaris", "Wakil Sekretaris", "Bendahara", "Wakil Bendahara",
  "Koordinator Bidang", "Pengurus", "Penasihat", "Pembina",
];

interface Props {
  unitId: number;
  officers: OfficerItem[];
  memberOptions: MemberOption[];
  canManage: boolean;
}

export function OfficerManager({ unitId, officers, memberOptions, canManage }: Props) {
  const router = useRouter();
  const active = officers.filter((o) => o.isActive);
  const history = officers.filter((o) => !o.isActive);
  const [msg, setMsg] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});

  function loadForm(o?: OfficerItem) {
    setEditingId(o?.id ?? null);
    setForm({
      member_id: o?.memberId ? String(o.memberId) : "",
      name: o?.name ?? "",
      position: o?.position ?? "",
      position_order: String(o?.positionOrder ?? 100),
      phone: o?.phone ?? "",
      sk_number: o?.skNumber ?? "",
      sk_date: o?.skDate ?? "",
      start_date: o?.startDate ?? "",
      end_date: o?.endDate ?? "",
      note: o?.note ?? "",
    });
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

  async function uploadSk(officerId: number, file: File) {
    setBusy(true);
    setMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/admin/officers/${officerId}/sk`, { method: "POST", body: fd });
      const d = await res.json();
      if (!res.ok || !d.ok) throw new Error(d.error || "Gagal mengunggah.");
      setMsg({ tone: "success", text: "Dokumen SK berhasil diunggah (tersimpan privat)." });
      router.refresh();
    } catch (err) {
      setMsg({ tone: "danger", text: err instanceof Error ? err.message : "Terjadi kesalahan." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}

      {/* Daftar pengurus aktif */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead>
            <tr className="border-b border-black/10 text-xs uppercase tracking-wide text-warmgray">
              <th className="py-2 pr-3">Urut</th>
              <th className="py-2 pr-3">Jabatan</th>
              <th className="py-2 pr-3">Nama</th>
              <th className="py-2 pr-3">Kontak / Anggota</th>
              <th className="py-2 pr-3">SK &amp; Masa Bakti</th>
              <th className="py-2 pr-3">Dokumen SK</th>
              {canManage && <th className="py-2">Aksi</th>}
            </tr>
          </thead>
          <tbody>
            {active.length === 0 && (
              <tr><td colSpan={6 + (canManage ? 1 : 0)} className="py-4 text-warmgray">Belum ada pengurus aktif di unit ini.</td></tr>
            )}
            {active.map((o) => (
              <tr key={o.id} className="border-b border-black/5 align-top">
                <td className="py-2.5 pr-3 font-mono text-xs">{o.positionOrder}</td>
                <td className="py-2.5 pr-3 font-semibold text-charcoal">{o.position}</td>
                <td className="py-2.5 pr-3 font-semibold text-charcoal">{o.name}</td>
                <td className="py-2.5 pr-3 text-xs text-warmgray">
                  {o.phone || "—"}
                  {o.memberId && (
                    <><br /><Link href={`/admin/anggota/${o.memberId}`} className="font-mono text-primary underline underline-offset-2">Anggota {o.memberNumber ?? o.memberId}</Link></>
                  )}
                </td>
                <td className="py-2.5 pr-3 text-xs text-warmgray">
                  {o.skNumber ? `SK ${o.skNumber}` : "SK: —"}{o.skDate ? ` · ${o.skDate}` : ""}
                  <br />Masa bakti: {o.startDate ?? "—"} s.d. {o.endDate ?? "berlaku"}
                </td>
                <td className="py-2.5 pr-3 text-xs">
                  {o.skFileId ? (
                    <Link href={`/api/admin/officers/${o.id}/sk`} target="_blank" className="font-semibold text-primary underline underline-offset-2">Lihat SK</Link>
                  ) : (
                    <span className="text-warmgray">Belum ada</span>
                  )}
                </td>
                {canManage && (
                  <td className="py-2.5 space-y-1.5">
                    <div className="flex flex-wrap gap-1.5">
                      <Button size="sm" variant="outline" onClick={() => (editingId === o.id ? (setEditingId(null), setForm({})) : loadForm(o))}>
                        {editingId === o.id ? "Batal" : "Ubah"}
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={busy}
                        onClick={() => {
                          if (confirm(`Nonaktifkan ${o.position} ${o.name}? Riwayat tetap tersimpan.`)) {
                            post(`/api/admin/officers/${o.id}/action`, { action: "nonaktifkan" });
                          }
                        }}
                      >
                        Nonaktifkan
                      </Button>
                    </div>
                    <label className="block">
                      <span className="sr-only">Unggah dokumen SK</span>
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        className="block w-full max-w-[210px] text-[11px] text-warmgray file:mr-2 file:rounded-lg file:border-0 file:bg-emerald-soft file:px-2 file:py-1.5 file:text-xs file:font-bold file:text-primary"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f && confirm(`Unggah "${f.name}" sebagai dokumen SK ${o.name}?`)) uploadSk(o.id, f);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Formulir tambah/ubah pengurus */}
      {canManage && (
        <form
          className="space-y-3 rounded-2xl border border-emerald-soft bg-white p-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = editingId
              ? await post(`/api/admin/officers/${editingId}/action`, { action: "ubah", organization_id: unitId, ...form })
              : await post("/api/admin/officers", { organization_id: unitId, ...form });
            if (ok) { setEditingId(null); setForm({}); }
          }}
        >
          <p className="text-sm font-bold text-charcoal">{editingId ? "Ubah data pengurus" : "Tambah pengurus baru"}</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <Label>Jabatan *</Label>
              <Input list="position-list" value={form.position ?? ""} onChange={(e) => setForm({ ...form, position: e.target.value })} placeholder="mis. Ketua" required />
              <datalist id="position-list">{POSITIONS.map((p) => <option key={p} value={p} />)}</datalist>
            </div>
            <div><Label>Nama lengkap &amp; gelar *</Label><Input value={form.name ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="mis. H. Ahmad Syafii, S.E." required /></div>
            <div>
              <Label>Tautkan anggota</Label>
              <Select value={form.member_id ?? ""} onChange={(e) => setForm({ ...form, member_id: e.target.value })}>
                <option value="">— Tidak ditautkan —</option>
                {memberOptions.map((m) => (
                  <option key={m.id} value={m.id}>{m.fullName} ({m.memberNumber ?? "tanpa nomor"})</option>
                ))}
              </Select>
            </div>
            <div><Label>Nomor telepon</Label><Input value={form.phone ?? ""} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            <div><Label>Urutan tampil</Label><Input type="number" min={1} max={999} value={form.position_order ?? "100"} onChange={(e) => setForm({ ...form, position_order: e.target.value })} /></div>
            <div><Label>Nomor SK pengangkatan</Label><Input value={form.sk_number ?? ""} onChange={(e) => setForm({ ...form, sk_number: e.target.value })} /></div>
            <div><Label>Tanggal SK</Label><Input type="date" value={form.sk_date ?? ""} onChange={(e) => setForm({ ...form, sk_date: e.target.value })} /></div>
            <div><Label>Masa bakti mulai</Label><Input type="date" value={form.start_date ?? ""} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></div>
            <div><Label>Masa bakti akhir</Label><Input type="date" value={form.end_date ?? ""} onChange={(e) => setForm({ ...form, end_date: e.target.value })} /></div>
            <div className="sm:col-span-2 lg:col-span-4"><Label>Catatan kepengurusan</Label><Input value={form.note ?? ""} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="mis. Jabatan lama: Koordinator Bidang Kemanusiaan" /></div>
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={busy}>{busy ? "Menyimpan..." : editingId ? "Simpan Perubahan" : "Tambah Pengurus"}</Button>
            {editingId && <Button type="button" variant="outline" onClick={() => { setEditingId(null); setForm({}); }}>Batal</Button>}
          </div>
        </form>
      )}

      {/* Riwayat kepengurusan */}
      {history.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-bold text-charcoal">Riwayat kepengurusan ({history.length})</h3>
          <ul className="space-y-2">
            {history.map((o) => (
              <li key={o.id} className="rounded-xl bg-black/[0.03] px-3.5 py-2.5 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="gray">Riwayat</Badge>
                  <span className="font-semibold text-charcoal/80">{o.position} — {o.name}</span>
                  <span className="text-xs text-warmgray">
                    {formatDateId(o.startDate)} s.d. {formatDateId(o.endDate)}
                    {o.skNumber ? ` · SK ${o.skNumber}` : ""}
                  </span>
                </div>
                {o.note && <p className="mt-1 text-xs text-warmgray">{o.note}</p>}
                {canManage && (
                  <div className="mt-1.5 flex gap-1.5">
                    <Button size="sm" variant="ghost" disabled={busy} onClick={() => post(`/api/admin/officers/${o.id}/action`, { action: "aktifkan" })}>
                      Aktifkan kembali
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      onClick={() => { if (confirm(`Hapus permanen riwayat ${o.name}? Hanya untuk data salah input.`)) post(`/api/admin/officers/${o.id}/action`, { action: "hapus" }); }}
                    >
                      Hapus permanen
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
