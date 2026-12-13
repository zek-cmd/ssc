import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, audit, hashPassword } from "@/lib/auth";
import { getSwitch, updateSwitch } from "@/lib/settings";

const ENTITIES = ["positions", "candidates", "partylists", "sections", "users"] as const;
type Entity = (typeof ENTITIES)[number];

// Only these fields may be written from the client, per entity.
const FIELDS: Record<Entity, string[]> = {
  positions: ["name", "description", "sortOrder"],
  partylists: ["name", "description", "badgeColor", "badgeTextColor", "sortOrder"],
  candidates: ["name", "platform", "positionId", "partylistId", "imagePath", "isDefaultWinner"],
  sections: ["name", "sortOrder"],
  users: ["username", "name", "role", "enabled", "canManageAuditLogs", "canManageAccounts", "canDeleteElection", "canExportCsv", "canEditInfo", "canManageVote", "canManageSessions", "canModifyOwnPasswordOnly"],
};

function delegate(entity: Entity): any {
  switch (entity) {
    case "positions": return prisma.position;
    case "candidates": return prisma.candidate;
    case "partylists": return prisma.partylist;
    case "sections": return prisma.section;
    case "users": return prisma.user;
  }
}

function clean(entity: Entity, body: any, isUpdate: boolean) {
  const data: any = {};
  for (const k of FIELDS[entity]) {
    if (body[k] !== undefined) data[k] = body[k];
  }
  if (entity === "candidates") {
    if (data.positionId !== undefined) data.positionId = Number(data.positionId);
    if (data.partylistId !== undefined) data.partylistId = data.partylistId ? Number(data.partylistId) : null;
    if (data.isDefaultWinner !== undefined) data.isDefaultWinner = !!data.isDefaultWinner;
  }
  if ((entity === "positions" || entity === "partylists" || entity === "sections") && data.sortOrder !== undefined)
    data.sortOrder = Number(data.sortOrder);
  if (entity === "users" && body.password) data._password = String(body.password);
  if (entity === "users" && !isUpdate) data._password = String(body.password || "");
  return data;
}

async function listEntity(entity: Entity) {
  const d = delegate(entity);
  if (entity === "candidates")
    return d.findMany({
      include: { position: { select: { id: true, name: true } }, partylist: { select: { id: true, name: true } } },
      orderBy: [{ positionId: "asc" }, { name: "asc" }],
    });
  if (entity === "users") {
    const rows = await d.findMany({ orderBy: { createdAt: "desc" } });
    return rows.map(({ password, ...rest }: any) => rest);
  }
  return d.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
}

async function handleStats() {
  const [positions, candidates, partylists, sections, users, votes, auditLogs, securityEvents] = await Promise.all([
    prisma.position.count(), prisma.candidate.count(), prisma.partylist.count(),
    prisma.section.count(), prisma.user.count(), prisma.vote.count(),
    prisma.auditLog.count(), prisma.securityEvent.count(),
  ]);
  return NextResponse.json({
    success: true,
    data: { positions, candidates, partylists, sections, users, votes, auditLogs, securityEvents, settings: await getSwitch() },
  });
}

async function handleResults() {
  const counts = await prisma.voteCount.findMany({
    include: { position: true, candidate: { include: { partylist: true } } },
    orderBy: [{ positionId: "asc" }],
  });
  const results: Record<string, any> = {};
  for (const c of counts) {
    const p = c.position.name;
    results[p] = results[p] || { position: p, candidates: [] };
    results[p].candidates.push({ candidateId: c.candidateId, name: c.candidate.name, partylist: c.candidate.partylist?.name || "", votes: c.voteCount ?? 0 });
  }
  for (const r of Object.values(results)) r.candidates.sort((a: any, b: any) => b.votes - a.votes);
  // Positions with no votes yet still appear with zero counts.
  const all = await prisma.position.findMany({ orderBy: [{ sortOrder: "asc" }] });
  for (const p of all) if (!results[p.name]) results[p.name] = { position: p.name, candidates: [] };
  return NextResponse.json({ success: true, data: Object.values(results), totalVotes: await prisma.vote.count() });
}

async function handleLogs() {
  const [auditLogs, securityEvents] = await Promise.all([
    prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 200, include: { admin: { select: { username: true, name: true } } } }),
    prisma.securityEvent.findMany({ orderBy: { createdAt: "desc" }, take: 200, include: { admin: { select: { username: true, name: true } } } }),
  ]);
  return NextResponse.json({
    success: true,
    data: {
      auditLogs: auditLogs.map((r) => ({ ...r, id: r.id.toString() })),
      securityEvents: securityEvents.map((r) => ({ ...r, id: r.id.toString() })),
    },
  });
}

async function handleSessions() {
  const rows = await prisma.sessionRow.findMany({ orderBy: { lastActivity: "desc" }, take: 200 });
  return NextResponse.json({
    success: true,
    data: rows.map((r) => ({ id: r.id, userType: r.userType, userId: r.userId, ip: r.ip, userAgent: r.userAgent, lastActivity: new Date(r.lastActivity * 1000).toISOString() })),
  });
}

export async function GET(req: Request, ctx: { params: Promise<{ parts: string[] }> }) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ success: false, error: "Admin login required" }, { status: 401 });
  const seg = (await ctx.params).parts[0];
  try {
    if (seg === "stats") return await handleStats();
    if (seg === "results") return await handleResults();
    if (seg === "logs") return await handleLogs();
    if (seg === "sessions") return await handleSessions();
    if (seg === "settings") return NextResponse.json({ success: true, data: await getSwitch() });
    if ((ENTITIES as readonly string[]).includes(seg))
      return NextResponse.json({ success: true, data: await listEntity(seg as Entity) });
    return NextResponse.json({ success: false, error: "Unknown admin endpoint" }, { status: 404 });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e?.message || "Request failed" }, { status: 500 });
  }
}

export async function POST(req: Request, ctx: { params: Promise<{ parts: string[] }> }) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ success: false, error: "Admin login required" }, { status: 401 });
  const seg = (await ctx.params).parts[0];
  const body = await req.json().catch(() => ({}));
  try {
    if (seg === "settings") {
      const patch: any = {};
      for (const k of ["enable_vote", "enable_login", "enable_guest", "enable_site", "enable_test_vote"])
        if (body[k] !== undefined) patch[k] = body[k] ? 1 : 0;
      const next = await updateSwitch(patch);
      await audit(req, admin.userId, "UPDATE", "votingswitch", 1, `Updated election switches ${JSON.stringify(patch)}`);
      return NextResponse.json({ success: true, data: next });
    }
    if (seg === "sessions" && body.action === "revoke" && body.id) {
      await prisma.sessionRow.delete({ where: { id: String(body.id) } }).catch(() => {});
      await audit(req, admin.userId, "DELETE", "sessions", String(body.id), "Revoked a session");
      return NextResponse.json({ success: true });
    }
    if (seg === "results" && body.action === "delete-all") {
      if (admin.role !== "superadmin")
        return NextResponse.json({ success: false, error: "Only superadmin can delete election data" }, { status: 403 });
      await prisma.vote.deleteMany({});
      await audit(req, admin.userId, "CLEAR", "votes", null, "Deleted all election votes");
      return NextResponse.json({ success: true });
    }
    if (seg === "logs" && body.action === "clear") {
      await prisma.auditLog.deleteMany({});
      return NextResponse.json({ success: true });
    }
    if (!(ENTITIES as readonly string[]).includes(seg))
      return NextResponse.json({ success: false, error: "Unknown admin endpoint" }, { status: 404 });

    const entity = seg as Entity;
    const d = delegate(entity);
    if (body.action === "delete") {
      await d.delete({ where: { id: Number(body.id) } });
      await audit(req, admin.userId, "DELETE", entity, body.id, `Deleted ${entity} ${body.id}`);
      return NextResponse.json({ success: true });
    }
    if (body.action === "bulk-delete") {
      const ids = (body.ids || []).map(Number).filter(Boolean);
      await d.deleteMany({ where: { id: { in: ids } } });
      await audit(req, admin.userId, "DELETE", entity, ids.join(","), `Deleted ${entity} ${ids.join(", ")}`);
      return NextResponse.json({ success: true });
    }
    const id = body.id ? Number(body.id) : undefined;
    const data = clean(entity, body, !!id);
    const pw = data._password;
    delete data._password;
    if (pw) data.password = await hashPassword(pw);
    const row = id ? await d.update({ where: { id }, data }) : await d.create({ data });
    await audit(req, admin.userId, id ? "UPDATE" : "CREATE", entity, row.id, `${id ? "Updated" : "Created"} ${entity} ${row.name ?? row.username ?? row.id}`);
    const { password, ...safe } = row as any;
    return NextResponse.json({ success: true, data: safe });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e?.message || "Save failed" }, { status: 422 });
  }
}
