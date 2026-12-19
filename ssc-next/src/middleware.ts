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
  if (PUBLIC_ALLOW.some((p) => path === p || path.startsWith(`${p}/`))) return NextResponse.next();
  if (path.startsWith("/api/")) return NextResponse.next();

  if (await siteEnabled()) return NextResponse.next();

  const url = req.nextUrl.clone();
  url.pathname = "/offline";
  return NextResponse.rewrite(url, { status: 503 });
}

export const config = {
  matcher: ["/", "/home", "/vote"],
};
