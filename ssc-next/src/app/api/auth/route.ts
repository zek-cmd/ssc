import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  adminPermissions,
  verifyPassword,
  setSessionCookie,
  clearSessionCookie,
  getSessionUser,
  securityEvent,
} from "@/lib/auth";
import { getSwitch } from "@/lib/settings";
import { touchSession } from "@/lib/session-touch";
import { clientIp } from "@/lib/auth";

async function findUser(username: string) {
  return prisma.user.findUnique({ where: { username } });
}

async function turnstileOk(token: string | undefined) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true; // not configured locally
  if (!token) return false;
  try {
    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        body: new URLSearchParams({ secret, response: token }),
      }
    );
    const data = await res.json();
    return !!data.success;
  } catch {
    return false;
  }
}

/** POST /api/auth/login  { username, password, turnstileToken?, admin? } */
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const username = String(body.username || "").trim();
    const password = String(body.password || "");
    const adminOnly = !!body.admin;
    if (!username || !password)
      return NextResponse.json(
        { success: false, error: "Username and password are required" },
        { status: 422 }
      );

    const sw = await getSwitch();
    if (adminOnly ? !sw.enable_site : !sw.enable_login)
      return NextResponse.json(
        { success: false, error: "Login is currently disabled" },
        { status: 503 }
      );

    if (!(await turnstileOk(body.turnstileToken)))
      return NextResponse.json(
        { success: false, error: "Bot check failed. Please try again." },
        { status: 403 }
      );

    const user = await findUser(username);
    const bad = () =>
      NextResponse.json(
        { success: false, error: "Invalid username or password" },
        { status: 401 }
      );
    if (!user || !user.enabled) return bad();
    if (adminOnly && !["admin", "superadmin"].includes(user.role)) return bad();
    if (!adminOnly && !["voter", "admin", "superadmin"].includes(user.role))
      return bad();
    if (!(await verifyPassword(password, user.password))) return bad();

    if (adminOnly)
      await securityEvent(req, user.id, "ADMIN_LOGIN", "Admin signed in");

    await setSessionCookie({
      userId: user.id,
      username: user.username,
      role: user.role,
      name: user.name,
    });
    await touchSession(
      { userId: user.id, username: user.username, role: user.role, name: user.name },
      { ip: clientIp(req), userAgent: req.headers.get("user-agent") }
    );
    return NextResponse.json({ success: true, role: user.role });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { success: false, error: "Authentication service unavailable" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  await clearSessionCookie();
  return NextResponse.json({ success: true });
}

export async function GET() {
  const user = await getSessionUser();
  if (!user)
    return NextResponse.json({ success: false, user: null }, { status: 401 });
  /* The old system read the permission flags from the users table on every
     page, so the screens could hide what an account may not do. Send them with
     the session — a superadmin is never restricted by a flag. */
  const perms = user.role === "voter" ? null : await adminPermissions(user.userId);
  const canEditInfo = user.role === "superadmin" || !!perms?.canEditInfo;
  const canManageVote = user.role === "superadmin" || !!perms?.canManageVote;
  return NextResponse.json({
    success: true,
    user: { ...user, canEditInfo, canManageVote, permissions: perms },
  });
}
