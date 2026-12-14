/**
 * KONTAK + FORM BANTUAN → membuat tiket support_tickets nyata di database.
 */
import { getDb } from "@/lib/db";
import { getSetting } from "@/lib/settings";
import { ContactForm } from "@/components/site/contact-form";
import { MapPin, Phone, Mail, Clock } from "lucide-react";

export const metadata = { title: "Kontak & Bantuan" };
export const dynamic = "force-dynamic";

export default function KontakPage() {
  const address = getSetting("secretariat_address", "Sekretariat IPHI — alamat resmi menyusul dari pengurus pusat");
  const phone = getSetting("secretariat_phone", "");
  const email = getSetting("secretariat_email", "");

  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <p className="text-xs font-bold uppercase tracking-widest text-gold">Bantuan</p>
      <h1 className="mt-2 font-serif text-3xl font-bold text-primary md:text-4xl">Kontak Sekretariat</h1>
      <div className="gold-hr my-6" />

      <div className="grid gap-8 md:grid-cols-5">
        <div className="space-y-4 md:col-span-2">
          <div className="premium-card p-5">
            <div className="flex items-start gap-3">
              <MapPin size={20} className="mt-0.5 shrink-0 text-primary" aria-hidden />
              <div>
                <h2 className="font-bold text-charcoal">Alamat</h2>
                <p className="mt-1 text-sm leading-relaxed text-warmgray">{address}</p>
              </div>
            </div>
          </div>
          <div className="premium-card p-5">
            <div className="flex items-start gap-3">
              <Phone size={20} className="mt-0.5 shrink-0 text-primary" aria-hidden />
              <div>
                <h2 className="font-bold text-charcoal">Telepon / WhatsApp</h2>
                <p className="mt-1 text-sm text-warmgray">{phone || "Akan diumumkan oleh pengurus pusat"}</p>
              </div>
            </div>
          </div>
          <div className="premium-card p-5">
            <div className="flex items-start gap-3">
              <Mail size={20} className="mt-0.5 shrink-0 text-primary" aria-hidden />
              <div>
                <h2 className="font-bold text-charcoal">Email</h2>
                <p className="mt-1 text-sm text-warmgray">{email || "Akan diumumkan oleh pengurus pusat"}</p>
              </div>
            </div>
          </div>
          <div className="premium-card p-5">
            <div className="flex items-start gap-3">
              <Clock size={20} className="mt-0.5 shrink-0 text-primary" aria-hidden />
              <div>
                <h2 className="font-bold text-charcoal">Jam Layanan</h2>
                <p className="mt-1 text-sm text-warmgray">Senin–Jumat, 09.00–16.00 WIB</p>
              </div>
            </div>
          </div>
        </div>

        <div className="md:col-span-3">
          <div className="premium-card p-6">
            <h2 className="font-bold text-charcoal">Ajukan Pertanyaan / Bantuan</h2>
            <p className="mt-1 text-sm text-warmgray">
              Tiket Anda akan ditangani helpdesk organisasi. Cantumkan nomor HP aktif agar dapat dihubungi.
            </p>
            <div className="mt-4">
              <ContactForm />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
