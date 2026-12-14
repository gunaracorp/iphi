/**
 * Komponen UI dasar — gaya shadcn/ui tanpa dependensi CLI.
 * Server-safe (tanpa hooks) agar bisa dipakai di server & client component.
 */
import { cn } from "@/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes, HTMLAttributes, InputHTMLAttributes, LabelHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes, ReactNode } from "react";

/* ---------- Button ---------- */
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold",
  {
    variants: {
      variant: {
        primary: "bg-primary text-white shadow-card hover:bg-primary-dark active:scale-[0.98]",
        gold: "bg-gold text-primary-deep shadow-card hover:bg-gold-light active:scale-[0.98]",
        outline: "border border-primary/25 bg-white text-primary hover:bg-emerald-soft",
        ghost: "text-primary hover:bg-emerald-soft",
        danger: "bg-red-700 text-white shadow-card hover:bg-red-800 active:scale-[0.98]",
        link: "text-primary underline underline-offset-4 hover:text-primary-light",
      },
      size: {
        sm: "h-9 px-3 text-sm",
        md: "h-11 px-5 text-sm",
        lg: "h-12 px-6 text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  }
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  children?: ReactNode;
}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

/* ---------- Card ---------- */
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("premium-card", className)} {...props} />;
}
export function CardHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-6 pt-5 pb-2", className)} {...props} />;
}
export function CardTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn("text-base font-bold text-charcoal", className)} {...props} />;
}
export function CardContent({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-6 pb-6", className)} {...props} />;
}

/* ---------- Input / Label / Textarea / Select ---------- */
export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-11 w-full rounded-xl border border-black/10 bg-white px-3.5 text-sm text-charcoal placeholder:text-warmgray/70 transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 disabled:bg-black/5",
        className
      )}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "w-full rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-sm text-charcoal placeholder:text-warmgray/70 transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15",
        className
      )}
      {...props}
    />
  );
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "h-11 w-full rounded-xl border border-black/10 bg-white px-3.5 text-sm text-charcoal transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Label({ className, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("mb-1.5 block text-sm font-semibold text-charcoal", className)} {...props} />;
}

export function FieldError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">
      {message}
    </p>
  );
}

/* ---------- Badge ---------- */
const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold",
  {
    variants: {
      tone: {
        green: "bg-emerald-soft text-primary",
        gold: "bg-gold-soft text-[#7a6410]",
        gray: "bg-black/5 text-warmgray",
        red: "bg-red-50 text-red-700",
        amber: "bg-amber-50 text-amber-700",
        blue: "bg-sky-50 text-sky-700",
      },
    },
    defaultVariants: { tone: "gray" },
  }
);

export function Badge({
  className,
  tone,
  ...props
}: HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}

/* ---------- Alert ---------- */
export function Alert({
  tone = "info",
  title,
  children,
}: {
  tone?: "info" | "success" | "warning" | "danger";
  title?: string;
  children?: ReactNode;
}) {
  const tones = {
    info: "border-sky-200 bg-sky-50 text-sky-900",
    success: "border-emerald-200 bg-emerald-soft text-primary-dark",
    warning: "border-amber-200 bg-amber-50 text-amber-900",
    danger: "border-red-200 bg-red-50 text-red-900",
  } as const;
  return (
    <div className={cn("rounded-xl border px-4 py-3 text-sm", tones[tone])} role="status">
      {title && <p className="font-bold">{title}</p>}
      {children && <div className={cn("mt-0.5 leading-relaxed", title && "text-[13px]")}>{children}</div>}
    </div>
  );
}

/* ---------- Status keanggotaan/kartu ---------- */
export function StatusBadge({ status, kind }: { status: string; kind: "app" | "card" | "member" }) {
  const mapApp: Record<string, [string, "gray" | "blue" | "amber" | "green" | "red"]> = {
    draft: ["Draf", "gray"],
    submitted: ["Terkirim", "blue"],
    under_review: ["Sedang Diperiksa", "amber"],
    need_correction: ["Perlu Koreksi", "amber"],
    approved: ["Disetujui", "green"],
    rejected: ["Ditolak", "red"],
    card_issued: ["KTA Diterbitkan", "green"],
  };
  const mapCard: Record<string, [string, "gray" | "green" | "amber" | "red"]> = {
    pending: ["Menunggu", "gray"],
    active: ["Aktif", "green"],
    suspended: ["Ditangguhkan", "amber"],
    expired: ["Kedaluwarsa", "gray"],
    revoked: ["Dicabut", "red"],
    replaced: ["Diganti", "gray"],
  };
  const mapMember: Record<string, [string, "green" | "gray" | "red" | "amber"]> = {
    aktif: ["Aktif", "green"],
    nonaktif: ["Nonaktif", "gray"],
    menunggu: ["Menunggu", "amber"],
    ditolak: ["Ditolak", "red"],
  };
  const map = kind === "app" ? mapApp : kind === "card" ? mapCard : mapMember;
  const [label, tone] = map[status] ?? [status, "gray"];
  return <Badge tone={tone as "gray"}>{label}</Badge>;
}
