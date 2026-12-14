/**
 * RBAC — permission matrix + pembatasan scope organisasi (Bagian E).
 *
 * Prinsip:
 * - Otorisasi WAJIB diperiksa di backend (API & server component),
 *   bukan hanya menyembunyikan tombol di frontend.
 * - Scope: role dengan organization_id = X berlaku untuk X dan seluruh
 *   keturunannya di pohon organisasi. organization_id NULL berarti
 *   seluruh sistem (super admin).
 */
import { getDb } from "@/lib/db";
import { getSessionUser, type SessionUser } from "@/lib/auth";

export interface RoleAssignment {
  code: string;
  name: string;
  level: number;
  organizationId: number | null;
}

export interface AuthContext {
  user: SessionUser;
  roles: RoleAssignment[];
  permissions: string[];
  /** "all" = seluruh organisasi; array = daftar unit dalam scope */
  scope: "all" | number[];
}

/** Ambil seluruh unit organisasi turunan dari sebuah unit (termasuk dirinya). */
export function getDescendantOrgIds(orgId: number): number[] {
  const db = getDb();
  const rows = db
    .prepare(
      `WITH RECURSIVE sub(id) AS (
         SELECT id FROM organizations WHERE id = ? AND deleted_at IS NULL
         UNION ALL
         SELECT o.id FROM organizations o JOIN sub s ON o.parent_id = s.id
          WHERE o.deleted_at IS NULL
       ) SELECT id FROM sub`
    )
    .all(orgId) as Array<{ id: number }>;
  return rows.map((r) => Number(r.id));
}

/** Bangun konteks otorisasi lengkap untuk sesi saat ini. */
export async function getAuthContext(): Promise<AuthContext | null> {
  const user = await getSessionUser();
  if (!user) return null;
  return buildAuthContext(user);
}

export function buildAuthContext(user: SessionUser): AuthContext | null {
  const db = getDb();
  const roleRows = db
    .prepare(
      `SELECT r.code, r.name, r.level, ur.organization_id
        FROM user_roles ur JOIN roles r ON r.id = ur.role_id
        WHERE ur.user_id = ?`
    )
    .all(user.id) as Array<{ code: string; name: string; level: number; organization_id: number | null }>;

  if (roleRows.length === 0) {
    return { user, roles: [], permissions: [], scope: [] };
  }

  // Kumpulkan permission dari semua role
  const permRows = db
    .prepare(
      `SELECT DISTINCT p.code FROM role_permissions rp
        JOIN permissions p ON p.id = rp.permission_id
        WHERE rp.role_id IN (SELECT role_id FROM user_roles WHERE user_id = ?)`
    )
    .all(user.id) as Array<{ code: string }>;
  const permissions = permRows.map((p) => p.code);

  // Hitung scope gabungan dari seluruh role
  let scopeAll = false;
  const scopeSet = new Set<number>();
  const roles: RoleAssignment[] = [];
  for (const r of roleRows) {
    roles.push({
      code: r.code,
      name: r.name,
      level: Number(r.level),
      organizationId: r.organization_id === null ? null : Number(r.organization_id),
    });
    if (r.organization_id === null) {
      scopeAll = true;
    } else {
      for (const id of getDescendantOrgIds(Number(r.organization_id))) scopeSet.add(id);
    }
  }

  return {
    user,
    roles,
    permissions,
    scope: scopeAll ? "all" : Array.from(scopeSet),
  };
}

/** Apakah konteks memiliki permission tertentu? */
export function hasPermission(ctx: AuthContext | null, permission: string): boolean {
  if (!ctx) return false;
  return ctx.permissions.includes(permission);
}

/** Apakah konteks boleh mengakses data milik unit organisasi tertentu? */
export function canAccessOrg(ctx: AuthContext | null, orgId: number | null | undefined): boolean {
  if (!ctx) return false;
  if (ctx.scope === "all") return true;
  if (orgId === null || orgId === undefined) return false;
  return ctx.scope.includes(Number(orgId));
}

/** Kondisi SQL untuk membatasi query pada scope organisasi. */
export function scopeSqlCondition(ctx: AuthContext, column: string): { clause: string; params: unknown[] } {
  if (ctx.scope === "all") return { clause: "1=1", params: [] };
  if (ctx.scope.length === 0) return { clause: "1=0", params: [] };
  const placeholders = ctx.scope.map(() => "?").join(",");
  return { clause: `${column} IN (${placeholders})`, params: ctx.scope };
}
