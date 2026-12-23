import { prisma } from "./prisma";
import type { SessionUser } from "./auth";

/* The old system kept a row per visitor in the `sessions` table and refreshed
   its last_activity on every heartbeat. The same row backs the Sessions
   screen, so guests and admins both appear there. */

export const SESSION_LIFETIME_SEC = 30 * 60;

/** Stable id per visitor, so one person never piles up rows. */
export function sessionRowId(user: SessionUser) {
  const who = user.userId ? `u${user.userId}` : user.username;
  const kind = ["admin", "superadmin"].includes(user.role) ? "admin" : "voter";
  return `${kind}:${who}`.slice(0, 128);
}

export async function touchSession(
  user: SessionUser,
  meta: { ip?: string | null; userAgent?: string | null } = {}
) {
  const now = Math.floor(Date.now() / 1000);
  const id = sessionRowId(user);
  const payload = JSON.stringify({
    username: user.username,
    name: user.name,
    role: user.role,
    guest: user.userId === 0,
  });
  const ip = (meta.ip || "unknown").slice(0, 45);
  const userAgent = meta.userAgent ? meta.userAgent.slice(0, 255) : null;
  await prisma.sessionRow
    .upsert({
      where: { id },
      create: {
        id,
        payload,
        userType: user.userId === 0 ? "guest" : user.role === "voter" ? "voter" : "admin",
        userId: user.userId || null,
        ip,
        userAgent,
        lastActivity: now,
      },
      update: { payload, ip, userAgent, lastActivity: now },
    })
    .catch(() => {});
  return { id, lastActivity: now };
}
