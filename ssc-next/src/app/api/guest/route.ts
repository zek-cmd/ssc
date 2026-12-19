import { NextResponse } from "next/server";
import { getSessionUser, clientIp } from "@/lib/auth";
import { guestOnResponse } from "@/lib/guest";
import { getSwitch } from "@/lib/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/* POST /api/guest — the old AuthController::createGuestSession.
   A page render cannot write a cookie, so the pages that need a guest session
   (the voter login and the home page) ask for one here first. */
export async function POST(req: Request) {
  try {
    const existing = await getSessionUser();
    if (existing) return NextResponse.json({ success: true, guest: existing.userId === 0 });

    const sw = await getSwitch();
    if (!sw.enable_guest)
      return NextResponse.json(
        { success: false, error: "Guest mode is off" },
        { status: 403 }
      );

    const res = NextResponse.json({ success: true, guest: true });
    await guestOnResponse(res, {
      ip: clientIp(req),
      userAgent: req.headers.get("user-agent"),
    });
    return res;
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { success: false, error: "Could not start a guest session" },
      { status: 500 }
    );
  }
}
