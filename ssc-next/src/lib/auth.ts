import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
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

export async function setSessionCookie(user: SessionUser) {
  const jar = await cookies();
  jar.set(COOKIE, createToken(user), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 30 * 60,
    secure: process.env.NODE_ENV === "production",
  });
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
