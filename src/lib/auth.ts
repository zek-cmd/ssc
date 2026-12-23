import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "./prisma";

export type SessionUser = {
  userId: number;
  username: string;
  role: string;
  name: string;
};

const COOKIE = "ssc_token";
const SECRET = () => process.env.AUTH_SECRET || "dev-change-me-in-env";

function sign(payload: string) {
  return createHmac("sha256", SECRET()).update(payload).digest("base64url");
}

export function createToken(user: SessionUser) {
  const body = Buffer.from(
    JSON.stringify({ ...user, exp: Date.now() + 30 * 60 * 1000 })
  ).toString("base64url");
  return `${body}.${sign(body)}`;
}

/** A Secure cookie is dropped by the browser over plain http, which is how the
    app is reached on the local network (http://192.168.x.x:3004). Mark it
    Secure only when the site really is served over https. */
function cookieIsSecure() {
  if (process.env.COOKIE_SECURE === "true") return true;
  if (process.env.COOKIE_SECURE === "false") return false;
  return !!process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://");
}

const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: 30 * 60,
};

export async function setSessionCookie(user: SessionUser) {
  const jar = await cookies();
  jar.set(COOKIE, createToken(user), { ...COOKIE_OPTIONS, secure: cookieIsSecure() });
}

/** The same cookie written onto a response - for route handlers that build a
    NextResponse by hand (redirects, or a fresh guest session). */
export function applySessionCookie(res: NextResponse, user: SessionUser) {
  res.cookies.set(COOKIE, createToken(user), { ...COOKIE_OPTIONS, secure: cookieIsSecure() });
  return res;
}

export async function clearSessionCookie() {
  const jar = await cookies();
  jar.delete(COOKIE);
}

export async function getSessionUser(): Promise<(SessionUser & { exp: number }) | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = sign(body);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString());
    if (!data.exp || data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

/** PHP password_hash() writes $2y$ bcrypt; bcryptjs knows $2a/$2b, so swap the prefix. */
export async function verifyPassword(plain: string, hash: string) {
  const normalized = hash.startsWith("$2y$") ? `$2b$${hash.slice(4)}` : hash;
  return bcrypt.compare(plain, normalized);
}

export async function hashPassword(plain: string) {
  return bcrypt.hash(plain, 10);
}

export async function requireAdmin() {
  const user = await getSessionUser();
  if (!user || !["admin", "superadmin"].includes(user.role)) return null;
  return user;
}

export type AdminPermissions = {
  canManageAuditLogs: boolean;
  canManageAccounts: boolean;
  canDeleteElection: boolean;
  canExportCsv: boolean;
  canEditInfo: boolean;
  canManageVote: boolean;
  canManageSessions: boolean;
  canModifyOwnPasswordOnly: boolean;
};

/** The old system read these flags fresh from the users table on every page,
    so a permission change took effect without a new login. */
export async function adminPermissions(userId: number): Promise<AdminPermissions> {
  const empty: AdminPermissions = {
    canManageAuditLogs: false,
    canManageAccounts: false,
    canDeleteElection: false,
    canExportCsv: false,
    canEditInfo: false,
    canManageVote: false,
    canManageSessions: false,
    canModifyOwnPasswordOnly: false,
  };
  const u = await prisma.user
    .findUnique({ where: { id: userId } })
    .catch(() => null);
  if (!u) return empty;
  return {
    canManageAuditLogs: !!u.canManageAuditLogs,
    canManageAccounts: !!u.canManageAccounts,
    canDeleteElection: !!u.canDeleteElection,
    canExportCsv: !!u.canExportCsv,
    canEditInfo: !!u.canEditInfo,
    canManageVote: !!u.canManageVote,
    canManageSessions: !!u.canManageSessions,
    canModifyOwnPasswordOnly: !!u.canModifyOwnPasswordOnly,
  };
}

export async function requireVoter() {
  const user = await getSessionUser();
  if (!user || !["voter", "admin", "superadmin"].includes(user.role)) return null;
  return user;
}

export function clientIp(req: Request) {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown"
  );
}

export async function audit(
  req: Request,
  adminId: number,
  action: "CREATE" | "UPDATE" | "DELETE" | "CLEAR",
  entityType: string,
  entityId: string | number | null,
  description: string,
  oldValues?: unknown,
  newValues?: unknown
) {
  try {
    await prisma.auditLog.create({
      data: {
        adminId,
        action,
        entityType,
        entityId: entityId === null ? null : String(entityId),
        description,
        ipAddress: clientIp(req).slice(0, 45),
        oldValues: oldValues ? JSON.stringify(oldValues) : null,
        newValues: newValues ? JSON.stringify(newValues) : null,
      },
    });
  } catch {
    // Audit failure must never break the admin action itself.
  }
}

export async function securityEvent(
  req: Request,
  adminId: number,
  eventType: string,
  description: string
) {
  try {
    await prisma.securityEvent.create({
      data: {
        adminId,
        eventType,
        description: description.slice(0, 255),
        ipAddress: clientIp(req).slice(0, 45),
      },
    });
  } catch {}
}
