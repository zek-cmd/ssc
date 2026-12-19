import { randomBytes } from "crypto";
import type { NextResponse } from "next/server";
import { applySessionCookie, setSessionCookie, getSessionUser, type SessionUser } from "./auth";
import { getSwitch } from "./settings";
import { touchSession } from "./session-touch";

/* Old AuthController::createGuestSession — a guest identifier instead of a
   user id, so no login screen is needed while Guest Mode is on. */
export function guestUser(): SessionUser {
  return {
    userId: 0,
    username: `guest_${randomBytes(5).toString("hex")}`,
    role: "voter",
    name: "Guest",
  };
}

export function isGuest(user: SessionUser | null) {
  return !!user && user.userId === 0;
}

/** Returns the visitor's session, creating a guest one when Guest Mode is on.
    Only safe to call where a cookie may be written: route handlers and server
    actions. A page render cannot set cookies, so pages must ask
    POST /api/guest instead and reload. */
export async function ensureVoterSession(user: SessionUser | null) {
  if (user) return user;
  const sw = await getSwitch();
  if (!sw.enable_guest) return null;
  const guest = guestUser();
  await setSessionCookie(guest);
  await touchSession(guest);
  return guest;
}

/** Guest session written onto a response instead of the cookie jar. */
export async function guestOnResponse(
  res: NextResponse,
  meta: { ip?: string | null; userAgent?: string | null } = {}
) {
  const guest = guestUser();
  applySessionCookie(res, guest);
  await touchSession(guest, meta);
  return guest;
}
