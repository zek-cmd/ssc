import { NextResponse } from "next/server";
import { getSwitch } from "@/lib/settings";

/* Tiny public endpoint the middleware asks before serving a public page. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const s = await getSwitch();
    return NextResponse.json({
      enabled: Number(s.enable_site) === 1,
      guest: Number(s.enable_guest) === 1,
      login: Number(s.enable_login) === 1,
    });
  } catch {
    return NextResponse.json({ enabled: true });
  }
}
