import { NextResponse, type NextRequest } from "next/server";

/* Same rule as the original index.php: when enable_site is 0 the public pages
   answer 503. Admin pages stay reachable, so maintenance can be turned off. */
const PUBLIC_ALLOW = ["/admin", "/admin-login", "/admin/maintenance", "/offline"];

async function siteEnabled() {
  try {
    /* Ask this very server, through the address the browser used. A hardcoded
       localhost address would miss when the app is opened as http://192.168.x.x,
       and an unreachable check means "site is down" in some setups. */
    const base = process.env.NEXT_PUBLIC_APP_URL || "http://127.0.0.1:3004";
    const res = await fetch(`${base}/api/site-status`, { cache: "no-store" });
    const json = await res.json();
    return json?.enabled !== false;
  } catch {
    return true; // never lock everyone out because a check failed
  }
}

export async function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;

  if (!PUBLIC_ALLOW.some((p) => path === p || path.startsWith(`${p}/`)) && !path.startsWith("/api/")) {
    if (!(await siteEnabled())) {
      const url = req.nextUrl.clone();
      url.pathname = "/offline";
      return NextResponse.rewrite(url, { status: 503 });
    }
  }

  /* Opening /vote while the countdown is still running restarts it at a full
     60 seconds. Once the wait is over, /vote loads normally. */
  if (path === "/vote") {
    const until = Number(req.cookies.get("ssc_vote_cooldown")?.value || 0);
    if (until > Math.floor(Date.now() / 1000)) {
      const fresh = String(Math.floor(Date.now() / 1000) + 60);
      /* Also update the request cookie so this very render already reads 60s. */
      req.cookies.set("ssc_vote_cooldown", fresh);
      const res = NextResponse.next({ request: { headers: req.headers } });
      res.cookies.set("ssc_vote_cooldown", fresh, {
        path: "/",
        maxAge: 60,
        sameSite: "lax",
      });
      return res;
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/home", "/vote"],
};
