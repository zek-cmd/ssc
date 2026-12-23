import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

/* Feeds the Security Events screen. Same rows the original view listed. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ success: false, error: "Admin login required" }, { status: 401 });
  try {
    const rows = await prisma.securityEvent.findMany({
      orderBy: { createdAt: "desc" },
      take: 500,
      include: { admin: { select: { username: true, name: true } } },
    });
    return NextResponse.json({
      success: true,
      data: rows.map((r) => ({ ...r, id: r.id.toString() })),
    });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e?.message || "Failed" }, { status: 500 });
  }
}
