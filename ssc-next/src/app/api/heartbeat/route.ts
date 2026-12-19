import { NextResponse } from "next/server";
import { getSessionUser, setSessionCookie, clientIp } from "@/lib/auth";
import { touchSession, SESSION_LIFETIME_SEC } from "@/lib/session-touch";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/* Same contract as the old /heartbeat and /admin/heartbeat endpoints: answer
   with the remaining lifetime, or 401 once the session is gone. */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user)
    return NextResponse.json(
      { success: false, error: "Not authenticated" },
      { status: 401 }
    );

  await touchSession(user, {
    ip: clientIp(req),
    userAgent: req.headers.get("user-agent"),
  });

  // Sliding session: every beat extends the cookie, like the old last_activity.
  const remaining = Math.round((user.exp - Date.now()) / 1000);
  if (remaining <= 0) {
    await setSessionCookie(user);
  }

  return NextResponse.json({
    success: true,
    timestamp: Math.floor(Date.now() / 1000),
    session_expires: SESSION_LIFETIME_SEC,
    session_lifetime: SESSION_LIFETIME_SEC,
  });
}
