/**
 * STRUKTUR ORGANISASI — pohon hierarki unit + pengurus (read MVP).
 * Pengelolaan unit (tambah/edit) dikembangkan pada Tahap 4 sesuai roadmap.
 */
import { redirect } from "next/navigation";
import { getAuthContext, hasPermission } from "@/lib/rbac";
import { getOrgTree, getOfficers } from "@/features/organization";
import { getDb } from "@/lib/db";
import { Card, CardContent, Badge } from "@/components/ui/basic";
import { formatNumber } from "@/lib/utils";
import { Network } from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = { title: "Struktur Organisasi" };

interface TreeNode {
  id: number;
  code: string;
  name: string;
  levelLabel: string;
  level: string;
  isActive: boolean;
  memberCount: number;
  children: TreeNode[];
}

function buildTree(rows: Awaited<ReturnType<typeof getOrgTree>>): TreeNode[] {
  const map = new Map<number, TreeNode>();
  for (const r of rows) {
    map.set(r.id, {
      id: r.id, code: r.code, name: r.name, levelLabel: r.levelLabel, level: r.level,
      isActive: r.isActive, memberCount: r.memberCount, children: [],
    });
  }
  const roots: TreeNode[] = [];
  for (const r of rows) {
    const node = map.get(r.id)!;
    if (r.parentId && map.has(r.parentId)) map.get(r.parentId)!.children.push(node);
    else roots.push(node);
  }
  return roots;
}

function TreeView({ nodes, depth = 0 }: { nodes: TreeNode[]; depth?: number }) {
  return (
    <ul className={depth === 0 ? "space-y-3" : "mt-2 space-y-2 border-l-2 border-emerald-soft pl-4"}>
      {nodes.map((n) => (
        <li key={n.id}>
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white/70 px-3.5 py-2.5 shadow-card">
            <span className={`rounded-lg px-2 py-1 text-[10px] font-bold uppercase tracking-wide ${n.level === "pusat" ? "bg-primary text-white" : n.level === "wilayah" ? "bg-gold-soft text-[#7a6410]" : "bg-emerald-soft text-primary"}`}>
              {n.levelLabel}
            </span>
            <span className="font-semibold text-charcoal">{n.name}</span>
            <span className="font-mono text-[11px] text-warmgray">{n.code}</span>
            {!n.isActive && <Badge tone="red">Nonaktif</Badge>}
            <span className="ml-auto text-xs font-bold text-primary">{formatNumber(n.memberCount)} anggota</span>
          </div>
          <Officers orgId={n.id} />
          {n.children.length > 0 && <TreeView nodes={n.children} depth={depth + 1} />}
        </li>
      ))}
    </ul>
  );
}

function Officers({ orgId }: { orgId: number }) {
  const officers = getOfficers(orgId);
  if (officers.length === 0) return null;
  return (
    <p className="mt-1.5 pl-3 text-xs text-warmgray">
      Pengurus: {officers.map((o) => `${String(o.position)} ${String(o.name)}`).join(", ")}
    </p>
  );
}

export default async function AdminOrganisasiPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  if (!hasPermission(ctx, "org.view")) {
    return <Card><CardContent className="pt-6"><p className="text-sm text-warmgray">Anda tidak memiliki izin melihat struktur organisasi.</p></CardContent></Card>;
  }

  const rows = getOrgTree();
  const tree = buildTree(rows);
  const officerCount = (getDb().prepare("SELECT count(*) c FROM organization_officers WHERE is_active = 1").get() as { c: number }).c;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif text-2xl font-bold text-primary">Struktur Organisasi</h1>
        <p className="text-xs text-warmgray">{rows.length} unit aktif · {officerCount} pengurus terdata</p>
      </div>

      <Card>
        <CardContent className="pt-5">
          <p className="flex items-center gap-2 text-sm text-warmgray">
            <Network size={16} aria-hidden />
            Hierarki: Pengurus Pusat → Wilayah (Provinsi) → Daerah (Kab/Kota) → Cabang (Kecamatan) → Ranting (Desa/Kelurahan).
            Nomenklatur &amp; masa bakti mengikuti AD/ART dan dapat dikonfigurasi pengurus pusat.
          </p>
          <div className="mt-5 rounded-2xl bg-cream p-5">
            <TreeView nodes={tree} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-5">
          <h2 className="font-bold text-charcoal">Catatan Pengembangan (Tahap 4)</h2>
          <p className="mt-2 text-sm leading-relaxed text-warmgray">
            Modul manajemen organisasi penuh (tambah/edit unit, SK pengangkatan, masa bakti,
            riwayat pergantian pengurus, dan pengajuan pembentukan unit baru) dikembangkan pada
            Tahap 4 sesuai roadmap. Struktur saat ini dikelola melalui seed/admin pusat dengan
            data yang dapat diverifikasi.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
