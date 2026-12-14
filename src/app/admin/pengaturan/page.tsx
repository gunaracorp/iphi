/**
 * PENGATURAN SISTEM — hanya peran dengan permission settings.manage.
 * Dikelompokkan: Data Resmi Organisasi (logo, kontak sekretariat, kebijakan
 * masa berlaku KTA), Keanggotaan & Nomor, Keamanan & Integrasi.
 */
import { redirect } from "next/navigation";
import { getAuthContext, hasPermission } from "@/lib/rbac";
import { getDb } from "@/lib/db";
import { Card, CardContent, CardHeader, CardTitle, Alert } from "@/components/ui/basic";
import { SettingsForm } from "@/components/admin/settings-form";
import { OrgLogoManager } from "@/components/admin/org-logo-manager";
import { getSetting } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pengaturan Sistem" };

const ITEMS: Record<string, { label: string; description: string }> = {
  org_name_official: {
    label: "Nama resmi organisasi",
    description: "Nama lengkap sesuai AD/ART; dipakai pada dokumen dan tampilan publik.",
  },
  secretariat_address: {
    label: "Alamat sekretariat pusat",
    description: "Alamat resmi sekretariat — tampil di halaman kontak dan KTA.",
  },
  secretariat_phone: {
    label: "Telepon resmi sekretariat",
    description: "Nomor telepon resmi — tampil di halaman kontak dan belakang KTA.",
  },
  secretariat_email: {
    label: "Email resmi sekretariat",
    description: "Email resmi — tampil di halaman kontak dan belakang KTA.",
  },
  card_validity_years: {
    label: "Kebijakan masa berlaku KTA (tahun)",
    description:
      "KOSONG = kebijakan masa berlaku BELUM disahkan pengurus — kartu diterbitkan tanpa tanggal akhir. " +
      "Mengisi angka berarti menyetujui kebijakan masa berlaku kartu (PERSETUJUAN PENGURUS DIPERLUKAN).",
  },
  member_number_format: {
    label: "Format nomor anggota nasional",
    description: "Wajib memuat {year} dan {seq:6}. Contoh: IPHI-{year}-{seq:6}",
  },
  registration_number_format: {
    label: "Format nomor registrasi permohonan",
    description: "Contoh: REG-{year}-{seq:6}",
  },
  privacy_policy_version: {
    label: "Versi pemberitahuan privasi",
    description: "Versi kebijakan privasi berlaku (tercatat pada jejak persetujuan).",
  },
  duplication_check_threshold: {
    label: "Ambang kemiripan nama",
    description: "Ambang untuk antrian pemeriksaan manual duplikasi (0.8–0.95).",
  },
  photo_max_bytes: {
    label: "Batas ukuran foto (bytes)",
    description: "2097152 = 2 MB.",
  },
  verification_rate_per_hour: {
    label: "Batas verifikasi QR per IP/jam",
    description: "Proteksi penyalahgunaan halaman verifikasi publik.",
  },
  site_statistics_public: {
    label: "Statistik agregat di beranda",
    description: "1 = tampilkan, 0 = sembunyikan.",
  },
  otp_provider: {
    label: "Penyedia OTP",
    description: "Isi HANYA setelah kontrak resmi tersedia.",
  },
  wa_provider: {
    label: "Penyedia WhatsApp resmi",
    description: "Isi HANYA setelah kontrak resmi tersedia.",
  },
  payment_provider: {
    label: "Penyedia payment gateway",
    description: "Isi HANYA setelah akun & kontrak resmi tersedia.",
  },
};

export default async function AdminPengaturanPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  if (!hasPermission(ctx, "settings.manage")) {
    return <Card><CardContent className="pt-6"><p className="text-sm text-warmgray">Hanya pengurus pusat yang dapat mengubah pengaturan sistem.</p></CardContent></Card>;
  }

  const rows = getDb()
    .prepare("SELECT key, value FROM system_settings ORDER BY key")
    .all() as Array<{ key: string; value: string }>;
  const settings = rows
    .filter((r) => r.key in ITEMS)
    .map((r) => ({
      key: r.key,
      value: r.value,
      label: ITEMS[r.key].label,
      description: ITEMS[r.key].description,
    }));
  const hasLogo = getSetting("org_logo_file_id", "") !== "";

  return (
    <div className="space-y-5">
      <h1 className="font-serif text-2xl font-bold text-primary">Pengaturan Sistem &amp; CMS</h1>

      <Alert tone="warning" title="Perhatian — keputusan organisasi">
        Pengaturan berdampak pada aturan keanggotaan, masa berlaku kartu, dan nomor nasional
        mewakili keputusan organisasi. Pastikan nilai yang diubah sesuai AD/ART dan keputusan
        rapat pengurus yang sah. Setiap perubahan tercatat pada jejak audit.
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle>Logo Resmi Organisasi</CardTitle>
        </CardHeader>
        <CardContent>
          <OrgLogoManager hasLogo={hasLogo} />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-5">
          <SettingsForm settings={settings} />
        </CardContent>
      </Card>
    </div>
  );
}
